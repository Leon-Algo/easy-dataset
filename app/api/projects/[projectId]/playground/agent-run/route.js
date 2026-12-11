import { NextResponse } from 'next/server';
import { getModelConfigById } from '@/lib/db/model-config';
import { runHarnessGateway } from '@/lib/services/evaluation/index';

// Playground 执行环境单条执行：消息经 lab harness 网关跑一次（与评测任务同一网关与鉴权口径）。
// 仅支持文本输入；直连聊天走原 /playground/chat，不经此路由。
const HARNESS_OPTIONS = ['agentscope', 'opencode', 'pi'];

export async function POST(request, { params }) {
  try {
    const { projectId } = params;
    if (!projectId) {
      return NextResponse.json({ error: 'The project ID cannot be empty' }, { status: 400 });
    }

    const { model, message, harness } = await request.json();
    if (!HARNESS_OPTIONS.includes(harness)) {
      return NextResponse.json({ error: `Unsupported harness: ${harness}` }, { status: 400 });
    }
    if (typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ error: 'The message cannot be empty (text only)' }, { status: 400 });
    }

    // 与 /playground/chat 相同口径：按 id 取库内最新模型配置（endpoint/apiKey 以库为准，key=占位符）
    const modelId = model?.id;
    let resolved = model || null;
    if (modelId) {
      const latest = await getModelConfigById(modelId);
      if (latest && String(latest.projectId) === String(projectId)) {
        resolved = { ...model, ...latest };
      }
    }
    if (!resolved?.endpoint || !resolved?.apiKey) {
      return NextResponse.json({ error: 'The model parameters cannot be empty' }, { status: 400 });
    }

    try {
      const receipt = await runHarnessGateway(harness, message.trim(), {
        endpoint: resolved.endpoint,
        modelId: resolved.modelId,
        apiKey: resolved.apiKey
      });
      return NextResponse.json({
        response: String(receipt.answer ?? ''),
        harness,
        duration_ms: receipt.duration_ms ?? null,
        exit_reason: receipt.exit_reason ?? null,
        transcript_ref: receipt.transcript_ref ?? null
      });
    } catch (error) {
      console.error('Failed to run harness gateway for playground:', String(error));
      return NextResponse.json({ error: error.message }, { status: 502 });
    }
  } catch (error) {
    console.error('Failed to process playground agent-run:', String(error));
    return NextResponse.json({ error: `Failed to process agent-run: ${error.message}` }, { status: 500 });
  }
}
