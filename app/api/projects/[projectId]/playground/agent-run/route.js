import { NextResponse } from 'next/server';
import { getModelConfigById } from '@/lib/db/model-config';

// Playground 执行环境单条执行：消息经 lab harness 网关跑一次（与评测任务同一网关与鉴权口径）。
// 仅支持文本输入；直连聊天走原 /playground/chat，不经此路由。
// 失败明细（failure_kinds + 模型原始答案头）在路由层直读网关回执拼进错误信息，
// 使 502 明细直达 Playground 页面；共享评测模块保持原始单行 throw 不动。
const HARNESS_OPTIONS = ['agentscope', 'opencode', 'pi'];
const HARNESS_GATEWAY_URL = process.env.HARNESS_GATEWAY_URL || 'http://127.0.0.1:17862';
const HARNESS_PLACEHOLDER_KEY = 'local-inject';

async function runHarnessGatewayForPlayground(harness, prompt, modelConfig) {
  const resp = await fetch(`${HARNESS_GATEWAY_URL}/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${HARNESS_PLACEHOLDER_KEY}` },
    body: JSON.stringify({
      harness,
      question: prompt,
      timeout_s: 300,
      model: {
        endpoint: modelConfig.endpoint,
        modelId: modelConfig.modelId,
        apiKey: modelConfig.apiKey
      }
    }),
    signal: AbortSignal.timeout(320000)
  });
  const body = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const kinds = Array.isArray(body.failure_kinds) && body.failure_kinds.length
      ? body.failure_kinds.join(',')
      : null;
    const attempts = Array.isArray(body.attempts) ? body.attempts : [];
    const lastErr = attempts.length ? String(attempts[attempts.length - 1].error || '') : '';
    const detail = [
      kinds ? `failure_kinds=${kinds}` : null,
      lastErr ? `last_attempt=${lastErr.slice(0, 200)}` : null
    ]
      .filter(Boolean)
      .join(' ');
    const err = new Error(
      `harness gateway ${resp.status}: ${body.error || 'unknown error'}${detail ? ` | ${detail}` : ''}`
    );
    err.failureKinds = Array.isArray(body.failure_kinds) ? body.failure_kinds : undefined;
    throw err;
  }
  return body;
}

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
      const receipt = await runHarnessGatewayForPlayground(harness, message.trim(), {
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
      return NextResponse.json({ error: error.message, failure_kinds: error.failureKinds }, { status: 502 });
    }
  } catch (error) {
    console.error('Failed to process playground agent-run:', String(error));
    return NextResponse.json({ error: `Failed to process agent-run: ${error.message}` }, { status: 500 });
  }
}
