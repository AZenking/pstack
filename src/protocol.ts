import type { Locale } from './i18n'

export type ReasoningEffort = 'xhigh' | 'high' | 'medium' | 'low'
export type ReasoningBudget = 'large' | 'medium' | 'small'

export type RoleTarget =
  | string
  | {
      agent: string
      model?: string
      effort?: ReasoningEffort
    }

export interface PstackRoles {
  budget: ReasoningBudget
  feature_refactoring: RoleTarget
  bug_fix: RoleTarget
  perf_issue: RoleTarget
  hillclimb: RoleTarget
  judgment_and_prose: RoleTarget
  verification: RoleTarget
  swarm: RoleTarget
  arena_candidates: RoleTarget[]
  arena_judge_pool: RoleTarget[]
  reviewers: RoleTarget[]
}

export interface VerifiedModelEntry {
  agent: string
  model: string
  run_id?: string
  dispatch_id?: string
  completion_id?: string
}

export interface InstallationInfo {
  installed: boolean
  commit: string | null
  previous: string | null
  release: string | null
  skills: string[]
  local: string[]
  deferred: string[]
  error: string | null
}

export interface ActiveWorkspaceInfo {
  workspaceId: string | null
  displayName: string
  branch: string
  path: string | null
}

export interface ProjectConfigInfo {
  configured: boolean
  repository: string | null
  worktree: string | null
  command: string
  pass_condition: string
}

export interface RunCheckpointSummary {
  runId: string
  revision: number
  route: string
  phase: string
  repository: string
  base: string
  passPredicate: string
  dispatchCount: number
  consumedCount: number
  updatedAt: number
}

export interface CliModel {
  id: string
  label?: string
  efforts?: string[]
}

export interface AgentCatalogEntry {
  id: string
  name: string
  models: CliModel[]
}

export interface PstackOverview {
  installation: InstallationInfo
  roles: PstackRoles
  agentCatalog?: AgentCatalogEntry[]
  verifiedModels: Record<string, VerifiedModelEntry>
  activeWorkspace: ActiveWorkspaceInfo | null
  projectConfig: ProjectConfigInfo | null
  runs: RunCheckpointSummary[]
}

export interface LaunchInput {
  skill: string
  agent: string
  objective: string
}

export interface LaunchResult {
  terminalId: string
  workspaceId: string
  skill: string
  agent: string
}

export function buildResumeCommand(runId: string): string {
  return `$orca-pstack resume ${runId}`
}

declare module 'orca' {
  interface PluginRequests {
    'pstack.overview': { output: PstackOverview }
    'pstack.runs.copyResume': { input: { runId: string }; output: { copied: true } }
    'pstack.roles.save': { input: { roles: PstackRoles }; output: { roles: PstackRoles } }
    'pstack.models.upsert': {
      input: { alias: string; agent: string; model: string }
      output: { verifiedModels: Record<string, VerifiedModelEntry> }
    }
    'pstack.models.delete': {
      input: { alias: string }
      output: { verifiedModels: Record<string, VerifiedModelEntry> }
    }
    'pstack.project.save': {
      input: { command: string; pass_condition: string }
      output: { projectConfig: ProjectConfigInfo }
    }
    'pstack.launch': { input: LaunchInput; output: LaunchResult }
    'pstack.locale.set': { input: { locale: Locale }; output: { locale: Locale } }
  }
  interface PluginPanelEvents {
    'pstack.updated': PstackOverview
  }
}
