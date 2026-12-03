import type { ReasoningBudget, ReasoningEffort } from './protocol'

export type Locale = 'en' | 'zh'

export const DEFAULT_LOCALE: Locale = 'en'

export function normalizeLocale(value: unknown): Locale {
  if (typeof value !== 'string') return DEFAULT_LOCALE
  const lower = value.trim().toLowerCase()
  if (lower === 'zh' || lower.startsWith('zh-') || lower.startsWith('zh_')) {
    return 'zh'
  }
  return 'en'
}

export interface Messages {
  locale: {
    switchLabel: string
    switchTooltip: string
  }
  budgets: Record<
    ReasoningBudget,
    {
      tabLabel: string
      summary: string
    }
  >
  singleRoles: {
    feature_refactoring: string
    bug_fix: string
    perf_issue: string
    hillclimb: string
    judgment_and_prose: string
    verification: string
    swarm: string
  }
  poolRoles: {
    arena_candidates: string
    arena_judge_pool: string
    reviewers: string
  }
  select: {
    defaultModel: string
    customModel: string
    inheritParent: string
    autoSelect: string
    currentValue: (agent: string) => string
    configuredEffort: (effort: string) => string
    followBudget: (effort: ReasoningEffort) => string
  }
  panel: {
    notInstalled: string
    backToConfig: string
    runsButton: string
    refreshStatus: string
    closeNotice: string
    loadingRoles: string
    showHelp: string
    notices: {
      loadFailed: string
      rolesSavedTitle: (budget: ReasoningBudget) => string
      rolesSavedText: string
      rolesSaveFailed: string
      projectSavedTitle: string
      projectSavedText: string
      projectSaveFailed: string
      resumeCopiedTitle: string
      resumeCopiedText: string
      resumeCopyFailed: string
    }
    fields: {
      agent: string
      model: string
      effort: string
      aliasNotFound: string
      routedByAgent: string
      enterModelId: string
      modelFieldLabel: (roleLabel: string) => string
      modelIdLabel: (roleLabel: string) => string
      agentFieldLabel: (roleLabel: string) => string
      effortFieldLabel: (roleLabel: string) => string
      tierDeep: string
      tierRoutine: string
    }
    pool: {
      memberCount: (count: number) => string
      empty: string
      effortBadge: (effort: string) => string
      defaultEffortBadge: (effort: ReasoningEffort) => string
      removeMember: (agent: string) => string
      addLabel: (poolLabel: string) => string
      addButton: (poolLabel: string) => string
    }
    budget: {
      activeBadge: string
      saveToActivateBadge: string
      tabHelpTip: string
      resetDefault: string
      discardChanges: string
      saving: string
      saveProfile: (budget: ReasoningBudget) => string
      singleRolesHeading: string
      singleRolesHelpTip: string
      poolsHeading: string
      poolsHelpTip: string
      previewTitle: string
      previewLabel: string
    }
    config: {
      title: string
      helpTip: string
      unsaved: string
      synced: string
      noAgentsFound: string
      budgetTabsLabel: string
      projectRulesTitle: (configured: boolean) => string
      projectRulesNote: string
      projectInfoLabel: string
      gitWorktree: string
      notDetected: string
      commandLabel: string
      commandPlaceholder: string
      passConditionLabel: string
      passConditionPlaceholder: string
      saveProjectRules: string
    }
    runs: {
      columns: {
        runId: string
        route: string
        phase: string
        progress: string
        updatedAt: string
      }
      releaseTitle: string
      releaseHelpTip: string
      installed: string
      notInstalled: string
      releaseStatusLabel: string
      currentCommit: string
      previousVersion: string
      playbookRoutes: string
      playbookRoutesValue: (local: number, deferred: number) => string
      standaloneSkills: string
      standaloneSkillsValue: (count: number) => string
      installErrorTitle: string
      checkpointsTitle: (count: number) => string
      checkpointsHelpTip: string
      passedCount: (count: number) => string
      filterLabel: string
      filterPlaceholder: string
      emptyCheckpoints: string
      noMatchingRuns: string
      clearFilter: string
      checkpointsTableLabel: string
      detailTitle: (runId: string) => string
      subtaskProgress: (consumed: number, total: number) => string
      metadataLabel: string
      repository: string
      baseCommit: string
      dispatchedCompleted: string
      passCondition: string
      resumeCommandLabel: string
      copyResumeCommand: string
    }
  }
  worker: {
    statusBarInstalled: (shortCommit: string, runCount: number) => string
    statusBarUninstalled: string
    statusBarTooltipInstalled: (shortCommit: string, localCount: number, runCount: number) => string
    statusBarTooltipUninstalled: (error: string | null) => string
    invalidRunId: string
    clipboardError: string
    noActiveWorkspace: string
    noFocusedWorkspace: string
    launchedBody: (workspaceName: string, agent: string) => string
    installCheckTitle: string
    installCheckInstalled: (shortCommit: string, localCount: number, deferredCount: number) => string
    installCheckUninstalled: (error: string | null) => string
    agentCatalogError: string
  }
}

const EN_MESSAGES: Messages = {
  locale: {
    switchLabel: '中文',
    switchTooltip: 'Switch language to Chinese (中文)'
  },
  budgets: {
    large: {
      tabLabel: 'Deep',
      summary: 'Deep roles default to xhigh · Routine & pools default to high'
    },
    medium: {
      tabLabel: 'Balanced',
      summary: 'Deep roles default to high · Routine & pools default to medium'
    },
    small: {
      tabLabel: 'Light',
      summary: 'Deep roles default to medium · Routine & pools default to low'
    }
  },
  singleRoles: {
    feature_refactoring: 'Feature & Refactoring',
    bug_fix: 'Bug Fix',
    perf_issue: 'Performance',
    hillclimb: 'Hillclimb',
    judgment_and_prose: 'Review & Docs',
    verification: 'Verification',
    swarm: 'Swarm'
  },
  poolRoles: {
    arena_candidates: 'Arena Candidates',
    arena_judge_pool: 'Arena Judge Pool',
    reviewers: 'Reviewers'
  },
  select: {
    defaultModel: 'Default model',
    customModel: 'Enter model ID manually',
    inheritParent: 'Inherit parent (inherit-parent)',
    autoSelect: 'Auto select (auto)',
    currentValue: (agent) => `${agent} (current)`,
    configuredEffort: (effort) => `${effort} (configured)`,
    followBudget: (effort) => `Follow budget (${effort})`
  },
  panel: {
    notInstalled: 'Not installed',
    backToConfig: 'Back to Role Config',
    runsButton: 'Runs & Release',
    refreshStatus: 'Refresh Pstack Status',
    closeNotice: 'Dismiss notice',
    loadingRoles: 'Loading role configuration',
    showHelp: 'Info',
    notices: {
      loadFailed: 'Failed to load status',
      rolesSavedTitle: (budget) => `Role config saved (${budget})`,
      rolesSavedText: 'Updated ~/.config/orca-pstack/roles.json',
      rolesSaveFailed: 'Failed to save role config',
      projectSavedTitle: 'Project verification rules saved',
      projectSavedText: 'Subsequent pstack verification runs will use this command and pass condition.',
      projectSaveFailed: 'Failed to save project rules',
      resumeCopiedTitle: 'Resume command copied',
      resumeCopiedText: 'Paste it into the workspace agent chat to resume.',
      resumeCopyFailed: 'Failed to copy resume command'
    },
    fields: {
      agent: 'Agent',
      model: 'Model',
      effort: 'Reasoning effort',
      aliasNotFound: 'Alias mapping not found',
      routedByAgent: 'Determined by agent router',
      enterModelId: 'Enter model ID',
      modelFieldLabel: (roleLabel) => `${roleLabel} Model`,
      modelIdLabel: (roleLabel) => `${roleLabel} Model ID`,
      agentFieldLabel: (roleLabel) => `${roleLabel} Agent`,
      effortFieldLabel: (roleLabel) => `${roleLabel} Reasoning Effort`,
      tierDeep: 'Deep role',
      tierRoutine: 'Routine role'
    },
    pool: {
      memberCount: (count) => `${count} ${count === 1 ? 'member' : 'members'}`,
      empty: 'No members yet. Add one below.',
      effortBadge: (effort) => `effort: ${effort}`,
      defaultEffortBadge: (effort) => `default ${effort}`,
      removeMember: (agent) => `Remove ${agent}`,
      addLabel: (poolLabel) => `Add ${poolLabel}`,
      addButton: (poolLabel) => `Add to ${poolLabel}`
    },
    budget: {
      activeBadge: 'Active profile',
      saveToActivateBadge: 'Save to activate',
      tabHelpTip:
        'Each budget tab keeps an independent set of roles, models, and reasoning efforts. Click Save below to write the active tab to ~/.config/orca-pstack/roles.json.',
      resetDefault: 'Reset defaults',
      discardChanges: 'Discard changes',
      saving: 'Saving...',
      saveProfile: (budget) => `Save ${budget} config`,
      singleRolesHeading: 'Single-Role Routing',
      singleRolesHelpTip:
        'Models are discovered from local CLIs. After picking a model, you can select reasoning efforts supported by both the CLI and Pstack. You can also enter a custom model ID or select an @alias.',
      poolsHeading: 'Multi-Agent Review & Arena Pools',
      poolsHelpTip:
        'Add or remove members for each pool with specific Agent/@alias, model, and effort settings. Arena Judge Pool does not support inherit-parent or auto.',
      previewTitle: 'Preview roles.json',
      previewLabel: 'roles.json preview'
    },
    config: {
      title: 'Role Configuration',
      helpTip:
        'Manage roles, provider models, and reasoning efforts by budget tier. Saving writes the current tab to roles.json.',
      unsaved: 'Unsaved',
      synced: 'Synced',
      noAgentsFound: 'No local agents detected. Refresh Pstack status to retry.',
      budgetTabsLabel: 'Reasoning budget tiers',
      projectRulesTitle: (configured) =>
        `Project Verification Rules · ${configured ? 'Configured' : 'Not configured'}`,
      projectRulesNote:
        'Saved per Git repository. Verification command is optional (the agent can choose one); pass condition is required.',
      projectInfoLabel: 'Project info',
      gitWorktree: 'Git Worktree',
      notDetected: 'Not detected',
      commandLabel: 'Verification command (command)',
      commandPlaceholder: 'e.g. pnpm test (optional)',
      passConditionLabel: 'Pass condition (pass_condition)',
      passConditionPlaceholder: 'e.g. all unit tests pass with exit 0 (required)',
      saveProjectRules: 'Save project rules'
    },
    runs: {
      columns: {
        runId: 'Run ID',
        route: 'Route',
        phase: 'Phase',
        progress: 'Progress',
        updatedAt: 'Updated'
      },
      releaseTitle: 'Upstream Release & Runtime',
      releaseHelpTip:
        'Shows the pinned upstream release in ~/.local/share/orca-pstack/versions.json and installed route counts.',
      installed: 'Installed',
      notInstalled: 'Not installed',
      releaseStatusLabel: 'Release status',
      currentCommit: 'Current Commit',
      previousVersion: 'Previous Version',
      playbookRoutes: 'Playbook Routes',
      playbookRoutesValue: (local, deferred) => `${local} local / ${deferred} deferred`,
      standaloneSkills: 'Standalone Skills',
      standaloneSkillsValue: (count) => `${count}`,
      installErrorTitle: 'Installation issue',
      checkpointsTitle: (count) => `Run Checkpoints (${count})`,
      checkpointsHelpTip:
        'Reads local checkpoints under ~/.local/state/orca-pstack/runs/. Select a row to inspect details and copy its resume command.',
      passedCount: (count) => `${count} passed`,
      filterLabel: 'Filter runs',
      filterPlaceholder: 'Search by Run ID, route, phase, or repository...',
      emptyCheckpoints: 'No local checkpoints yet',
      noMatchingRuns: 'No matching runs',
      clearFilter: 'Clear filter',
      checkpointsTableLabel: 'Run Checkpoints list',
      detailTitle: (runId) => `Checkpoint Details · ${runId}`,
      subtaskProgress: (consumed, total) => `Subtask progress (${consumed}/${total})`,
      metadataLabel: 'Checkpoint metadata',
      repository: 'Repository',
      baseCommit: 'Base Commit',
      dispatchedCompleted: 'Completed / Dispatched',
      passCondition: 'Pass Condition',
      resumeCommandLabel: 'Resume command',
      copyResumeCommand: 'Copy resume command'
    }
  },
  worker: {
    statusBarInstalled: (shortCommit, runCount) =>
      `pstack · ${shortCommit} · ${runCount} ${runCount === 1 ? 'run' : 'runs'}`,
    statusBarUninstalled: 'pstack · not installed',
    statusBarTooltipInstalled: (shortCommit, localCount, runCount) =>
      `orca-pstack ${shortCommit} (${localCount} local playbooks, ${runCount} saved runs)`,
    statusBarTooltipUninstalled: (error) =>
      `orca-pstack not installed: ${error ?? 'missing release'}`,
    invalidRunId: 'Invalid Run ID',
    clipboardError: 'Unable to access clipboard. Please copy the command manually from Checkpoint Details.',
    noActiveWorkspace: 'No active Git workspace found',
    noFocusedWorkspace: 'No focused Orca workspace to launch into',
    launchedBody: (workspaceName, agent) => `Launched ${agent} in ${workspaceName}`,
    installCheckTitle: 'Pstack Installation Check',
    installCheckInstalled: (shortCommit, localCount, deferredCount) =>
      `Commit ${shortCommit} · ${localCount} local / ${deferredCount} deferred`,
    installCheckUninstalled: (error) => `Not installed: ${error ?? 'unknown error'}`,
    agentCatalogError: 'Orca did not return local agent list'
  }
}

const ZH_MESSAGES: Messages = {
  locale: {
    switchLabel: 'EN',
    switchTooltip: '切换语言为英文 (English)'
  },
  budgets: {
    large: {
      tabLabel: '深度',
      summary: '深度角色默认 xhigh · 常规与面板默认 high'
    },
    medium: {
      tabLabel: '均衡',
      summary: '深度角色默认 high · 常规与面板默认 medium'
    },
    small: {
      tabLabel: '轻量',
      summary: '深度角色默认 medium · 常规与面板默认 low'
    }
  },
  singleRoles: {
    feature_refactoring: '功能与重构',
    bug_fix: '缺陷修复',
    perf_issue: '性能调优',
    hillclimb: '指标爬坡',
    judgment_and_prose: '评审与文档',
    verification: '结果验证',
    swarm: '多代理协同'
  },
  poolRoles: {
    arena_candidates: '竞技候选池',
    arena_judge_pool: '竞技评审池',
    reviewers: '代码审查池'
  },
  select: {
    defaultModel: '默认模型',
    customModel: '手动输入模型 ID',
    inheritParent: '跟随父会话 (inherit-parent)',
    autoSelect: '自动选择 (auto)',
    currentValue: (agent) => `${agent} (当前值)`,
    configuredEffort: (effort) => `${effort}（已配置）`,
    followBudget: (effort) => `跟随预算 (${effort})`
  },
  panel: {
    notInstalled: '未安装',
    backToConfig: '返回角色配置',
    runsButton: '运行记录',
    refreshStatus: '刷新 Pstack 状态',
    closeNotice: '关闭提示',
    loadingRoles: '加载角色配置',
    showHelp: '说明',
    notices: {
      loadFailed: '读取状态失败',
      rolesSavedTitle: (budget) => `角色配置已保存 (${budget})`,
      rolesSavedText: '已更新 ~/.config/orca-pstack/roles.json',
      rolesSaveFailed: '保存角色配置失败',
      projectSavedTitle: '项目验证规则已保存',
      projectSavedText: '后续 pstack 验证阶段将使用该命令与通过条件',
      projectSaveFailed: '保存项目规则失败',
      resumeCopiedTitle: '已复制恢复命令',
      resumeCopiedText: '粘贴到对应工作区的 Agent 对话即可恢复。',
      resumeCopyFailed: '复制恢复命令失败'
    },
    fields: {
      agent: 'Agent',
      model: '模型',
      effort: '思考等级',
      aliasNotFound: '未找到别名映射',
      routedByAgent: '由 Agent 路由决定',
      enterModelId: '输入模型 ID',
      modelFieldLabel: (roleLabel) => `${roleLabel} 模型`,
      modelIdLabel: (roleLabel) => `${roleLabel} 模型 ID`,
      agentFieldLabel: (roleLabel) => `${roleLabel} Agent`,
      effortFieldLabel: (roleLabel) => `${roleLabel} 思考等级`,
      tierDeep: '深度角色',
      tierRoutine: '常规角色'
    },
    pool: {
      memberCount: (count) => `${count} 个成员`,
      empty: '暂无成员，请从下方添加',
      effortBadge: (effort) => `effort: ${effort}`,
      defaultEffortBadge: (effort) => `默认 ${effort}`,
      removeMember: (agent) => `移除 ${agent}`,
      addLabel: (poolLabel) => `添加 ${poolLabel}`,
      addButton: (poolLabel) => `添加到${poolLabel}`
    },
    budget: {
      activeBadge: '当前生效档位',
      saveToActivateBadge: '切换后点保存生效',
      tabHelpTip:
        '每个预算 Tab 独立保存一套角色、模型与思考等级方案；点击下方「保存」会将当前 Tab 写入 ~/.config/orca-pstack/roles.json 并生效。',
      resetDefault: '恢复该档位默认',
      discardChanges: '撤销更改',
      saving: '保存中...',
      saveProfile: (budget) => `保存 ${budget} 配置`,
      singleRolesHeading: '单角色路由',
      singleRolesHelpTip:
        '模型来自本机 CLI。选择具体模型后，可查看 CLI 和 Pstack 派发都支持的思考等级。也可手动输入模型 ID 或选择 @别名。',
      poolsHeading: '多代理评审与竞技池',
      poolsHelpTip:
        '可为每个面板池增删成员，并分别指定 Agent/@别名、具体模型与思考等级；竞技评审池不支持 inherit-parent/auto。',
      previewTitle: '预览 roles.json',
      previewLabel: 'roles.json 预览'
    },
    config: {
      title: '角色配置',
      helpTip:
        '按推理预算分 Tab 管理不同档位的角色、厂商模型与思考等级；保存时将当前 Tab 写入 roles.json。',
      unsaved: '未保存',
      synced: '已同步',
      noAgentsFound: '未读取到本机 Agent 列表，刷新 Pstack 状态可重试。',
      budgetTabsLabel: '推理预算档位',
      projectRulesTitle: (configured) => `项目验证规则 · ${configured ? '已配置' : '待配置'}`,
      projectRulesNote: '按 Git 仓库保存。验证命令可留空，由 Agent 选择。通过条件必填。',
      projectInfoLabel: '项目信息',
      gitWorktree: 'Git Worktree',
      notDetected: '未检测到',
      commandLabel: '验证命令 (command)',
      commandPlaceholder: '例如 pnpm test（可选）',
      passConditionLabel: '通过条件 (pass_condition)',
      passConditionPlaceholder: '例如 all unit tests pass with exit 0（必填）',
      saveProjectRules: '保存项目规则'
    },
    runs: {
      columns: {
        runId: 'Run ID',
        route: '路由',
        phase: '阶段',
        progress: '进度',
        updatedAt: '更新'
      },
      releaseTitle: '上游 Release 与运行环境',
      releaseHelpTip:
        '展示 ~/.local/share/orca-pstack/versions.json 当前锁定的上游版本与已安装的路由数量。',
      installed: '已安装',
      notInstalled: '未安装',
      releaseStatusLabel: 'Release 状态',
      currentCommit: '当前 Commit',
      previousVersion: '上一版本',
      playbookRoutes: 'Playbook 路由',
      playbookRoutesValue: (local, deferred) => `${local} 本地 / ${deferred} 延后`,
      standaloneSkills: '独立 Skills',
      standaloneSkillsValue: (count) => `${count} 个`,
      installErrorTitle: '安装异常',
      checkpointsTitle: (count) => `Run Checkpoints (${count})`,
      checkpointsHelpTip:
        '读取 ~/.local/state/orca-pstack/runs/ 下的本地 Checkpoint；点击行可在下方查看详情并一键恢复。',
      passedCount: (count) => `已通过 ${count}`,
      filterLabel: '筛选 Run',
      filterPlaceholder: '按 Run ID、路由、阶段或仓库搜索...',
      emptyCheckpoints: '暂无本地 Checkpoint',
      noMatchingRuns: '没有匹配的 Run',
      clearFilter: '清除筛选',
      checkpointsTableLabel: 'Run Checkpoints 列表',
      detailTitle: (runId) => `断点详情 · ${runId}`,
      subtaskProgress: (consumed, total) => `子任务进度 (${consumed}/${total})`,
      metadataLabel: 'Checkpoint 元数据',
      repository: '仓库',
      baseCommit: 'Base Commit',
      dispatchedCompleted: '派发 / 完成',
      passCondition: '通过条件',
      resumeCommandLabel: '恢复命令',
      copyResumeCommand: '复制恢复命令'
    }
  },
  worker: {
    statusBarInstalled: (shortCommit, runCount) => `pstack · ${shortCommit} · ${runCount} runs`,
    statusBarUninstalled: 'pstack · 未安装',
    statusBarTooltipInstalled: (shortCommit, localCount, runCount) =>
      `orca-pstack ${shortCommit}（${localCount} 个本地 Playbook，${runCount} 条运行断点）`,
    statusBarTooltipUninstalled: (error) => `orca-pstack 未安装：${error ?? '缺少 Release'}`,
    invalidRunId: 'Run ID 无效',
    clipboardError: '无法访问剪贴板，请手动复制断点详情中的命令。',
    noActiveWorkspace: '未检测到活动的 Git 工作区',
    noFocusedWorkspace: '没有聚焦的 Orca 工作区用于启动',
    launchedBody: (workspaceName, agent) => `已在 ${workspaceName} 启动 ${agent}`,
    installCheckTitle: 'Pstack 安装检查',
    installCheckInstalled: (shortCommit, localCount, deferredCount) =>
      `Commit ${shortCommit} · ${localCount} 本地 / ${deferredCount} 延后`,
    installCheckUninstalled: (error) => `未安装: ${error ?? '未知错误'}`,
    agentCatalogError: 'Orca 未返回本机 Agent 列表'
  }
}

export const MESSAGES: Record<Locale, Messages> = {
  en: EN_MESSAGES,
  zh: ZH_MESSAGES
}

export function getMessages(locale: Locale = DEFAULT_LOCALE): Messages {
  return MESSAGES[locale] ?? EN_MESSAGES
}
