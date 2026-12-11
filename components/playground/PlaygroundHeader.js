'use client';

import React from 'react';
import { Grid, Button, Divider, FormControl, InputLabel, Select, MenuItem } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import { useTheme } from '@mui/material/styles';
import ModelSelector from './ModelSelector';
import { playgroundStyles } from '@/styles/playground';
import { useTranslation } from 'react-i18next';

const PlaygroundHeader = ({
  availableModels,
  selectedModels,
  handleModelSelection,
  handleClearConversations,
  conversations,
  outputMode,
  handleOutputModeChange,
  harness,
  handleHarnessChange
}) => {
  const theme = useTheme();
  const styles = playgroundStyles(theme);
  const { t } = useTranslation();

  // 与评测任务弹窗一致的执行环境选项（缺省 agentscope 在 hook 中）
  const HARNESS_OPTIONS = [
    { value: 'direct', label: '直连（ED 默认单轮）' },
    { value: 'agentscope', label: 'AgentScope ReAct（PMS 工具链）' },
    { value: 'opencode', label: 'OpenCode（沙箱 coding agent）' },
    { value: 'pi', label: 'pi coding agent（沙箱）' }
  ];

  const isClearDisabled = selectedModels.length === 0 || Object.values(conversations).every(conv => conv.length === 0);

  return (
    <>
      <Grid container spacing={2} sx={styles.controlsContainer}>
        <Grid item xs={12} md={5}>
          <ModelSelector models={availableModels} selectedModels={selectedModels} onChange={handleModelSelection} />
        </Grid>
        <Grid item xs={12} md={3}>
          <FormControl fullWidth>
            <InputLabel id="pg-harness-label">{t('evalTasks.selectHarness', { defaultValue: '执行环境' })}</InputLabel>
            <Select
              labelId="pg-harness-label"
              id="pg-harness-select"
              value={harness}
              label={t('evalTasks.selectHarness', { defaultValue: '执行环境' })}
              onChange={handleHarnessChange}
            >
              {HARNESS_OPTIONS.map(opt => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} md={2}>
          <FormControl fullWidth>
            <InputLabel id="output-mode-label">{t('playground.outputMode')}</InputLabel>
            <Select
              labelId="output-mode-label"
              id="output-mode-select"
              value={outputMode}
              label={t('playground.outputMode')}
              onChange={handleOutputModeChange}
            >
              <MenuItem value="normal">{t('playground.normalOutput')}</MenuItem>
              <MenuItem value="streaming">{t('playground.streamingOutput')}</MenuItem>
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} md={2}>
          <Button
            variant="outlined"
            color="error"
            startIcon={<DeleteIcon />}
            onClick={handleClearConversations}
            disabled={isClearDisabled}
            sx={styles.clearButton}
            fullWidth
          >
            {t('playground.clearConversation')}
          </Button>
        </Grid>
      </Grid>

      <Divider sx={styles.divider} />
    </>
  );
};

export default PlaygroundHeader;
