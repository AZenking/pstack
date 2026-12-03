import type { IconName, Tone } from 'orca'
import { DEFAULT_LOCALE, getMessages, type Locale } from './i18n'
import type {
  AgentCatalogEntry,
  CliModel,
  PstackRoles,
  ReasoningBudget,
  ReasoningEffort,
  RoleTarget,
  VerifiedModelEntry
} from './protocol'

export interface BudgetMeta {
  value: ReasoningBudget
  tabLabel: string
  icon: IconName
  deepEffort: ReasoningEffort
  routineEffort: ReasoningEffort
  summary: string
}

export function getBudgetList(locale: Locale = DEFAULT_LOCALE): BudgetMeta[] {
  const m = getMessages(locale).budgets
  return [
    {
      value: 'large',
      tabLabel: m.large.tabLabel,
      icon: 'zap',
      deepEffort: 'xhigh',
      routineEffort: 'high',
      summary: m.large.summary
    },
    {
      value: 'medium',
      tabLabel: m.medium.tabLabel,
      icon: 'gauge',
      deepEffort: 'high',
      routineEffort: 'medium',
      summary: m.medium.summary
    },
    {
      value: 'small',
      tabLabel: m.small.tabLabel,
      icon: 'rocket',
      deepEffort: 'medium',
      routineEffort: 'low',
      summary: m.small.summary
    }
  ]
}

export const BUDGET_LIST: readonly BudgetMeta[] = getBudgetList(DEFAULT_LOCALE)

export function getBudgetMeta(budget: ReasoningBudget, locale: Locale = DEFAULT_LOCALE): BudgetMeta {
  const list = getBudgetList(locale)
  return list.find((b) => b.value === budget) ?? list[0]
}

export type RoleTier = 'deep' | 'routine'

export type SingleRoleKey = keyof Pick<
  PstackRoles,
  | 'feature_refactoring'
  | 'bug_fix'
  | 'perf_issue'
  | 'hillclimb'
  | 'judgment_and_prose'
  | 'verification'
  | 'swarm'
>

export type PoolRoleKey = keyof Pick<
  PstackRoles,
  'arena_candidates' | 'arena_judge_pool' | 'reviewers'
>

export interface SingleRoleFieldMeta {
  key: SingleRoleKey
  label: string
  hint: string
  tier: RoleTier
}

export function getSingleRoleFields(locale: Locale = DEFAULT_LOCALE): SingleRoleFieldMeta[] {
  const m = getMessages(locale).singleRoles
  return [
    { key: 'feature_refactoring', label: m.feature_refactoring, hint: 'feature_refactoring', tier: 'deep' },
    { key: 'bug_fix', label: m.bug_fix, hint: 'bug_fix', tier: 'deep' },
    { key: 'perf_issue', label: m.perf_issue, hint: 'perf_issue', tier: 'deep' },
    { key: 'hillclimb', label: m.hillclimb, hint: 'hillclimb', tier: 'deep' },
    { key: 'judgment_and_prose', label: m.judgment_and_prose, hint: 'judgment_and_prose', tier: 'deep' },
    { key: 'verification', label: m.verification, hint: 'verification', tier: 'routine' },
    { key: 'swarm', label: m.swarm, hint: 'swarm', tier: 'routine' }
  ]
}

export const SINGLE_ROLE_FIELDS: readonly SingleRoleFieldMeta[] = getSingleRoleFields(DEFAULT_LOCALE)

export interface PoolRoleFieldMeta {
  key: PoolRoleKey
  label: string
  hint: string
  allowSpecial: boolean
}

export function getPoolRoleFields(locale: Locale = DEFAULT_LOCALE): PoolRoleFieldMeta[] {
  const m = getMessages(locale).poolRoles
  return [
    { key: 'arena_candidates', label: m.arena_candidates, hint: 'arena_candidates', allowSpecial: true },
    { key: 'arena_judge_pool', label: m.arena_judge_pool, hint: 'arena_judge_pool', allowSpecial: false },
    { key: 'reviewers', label: m.reviewers, hint: 'reviewers', allowSpecial: true }
  ]
}

export const POOL_ROLE_FIELDS: readonly PoolRoleFieldMeta[] = getPoolRoleFields(DEFAULT_LOCALE)

export function defaultRolesForBudget(budget: ReasoningBudget): PstackRoles {
  if (budget === 'medium') {
    return {
      budget: 'medium',
      feature_refactoring: 'codex',
      bug_fix: 'codex',
      perf_issue: 'codex',
      hillclimb: 'codex',
      judgment_and_prose: 'antigravity',
      verification: 'codex',
      swarm: 'codex',
      arena_candidates: ['codex', 'antigravity', '@qwen'],
      arena_judge_pool: ['antigravity', 'codex', '@qwen'],
      reviewers: ['antigravity', 'codex', '@qwen']
    }
  }
  if (budget === 'small') {
    return {
      budget: 'small',
      feature_refactoring: 'codex',
      bug_fix: 'codex',
      perf_issue: 'codex',
      hillclimb: 'codex',
      judgment_and_prose: 'antigravity',
      verification: 'antigravity',
      swarm: 'antigravity',
      arena_candidates: ['codex', 'antigravity'],
      arena_judge_pool: ['antigravity', 'codex'],
      reviewers: ['antigravity', 'codex']
    }
  }
  return {
    budget: 'large',
    feature_refactoring: 'codex',
    bug_fix: 'codex',
    perf_issue: 'codex',
    hillclimb: 'codex',
    judgment_and_prose: 'codex',
    verification: 'codex',
    swarm: 'codex',
    arena_candidates: ['codex', 'antigravity', '@qwen'],
    arena_judge_pool: ['antigravity', 'codex', '@qwen'],
    reviewers: ['antigravity', 'codex', '@qwen']
  }
}

export type EffortSelection = 'default' | ReasoningEffort

export interface RoleDraft {
  agent: string
  model: string
  effort: EffortSelection
  customModel?: boolean
}

const VALID_EFFORTS = new Set<ReasoningEffort>(['xhigh', 'high', 'medium', 'low'])

export function roleToString(value: RoleTarget): string {
  if (typeof value === 'string') return value
  const base = value.model ? `${value.agent}:${value.model}` : value.agent
  return value.effort ? `${base}#${value.effort}` : base
}

export function roleTargetToDraft(value: RoleTarget): RoleDraft {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    let target = trimmed
    let effort: EffortSelection = 'default'
    const hashIdx = trimmed.lastIndexOf('#')
    if (hashIdx > 0) {
      const candidate = trimmed.slice(hashIdx + 1).trim() as ReasoningEffort
      if (VALID_EFFORTS.has(candidate)) {
        effort = candidate
        target = trimmed.slice(0, hashIdx).trim()
      }
    }
    const colonIdx = target.indexOf(':')
    if (colonIdx > 0) {
      return {
        agent: target.slice(0, colonIdx).trim(),
        model: target.slice(colonIdx + 1).trim(),
        effort
      }
    }
    return { agent: target || 'codex', model: '', effort }
  }
  return {
    agent: value.agent.trim() || 'codex',
    model: value.model?.trim() ?? '',
    effort: value.effort && VALID_EFFORTS.has(value.effort) ? value.effort : 'default'
  }
}

export function draftToRoleTarget(draft: RoleDraft): RoleTarget {
  const agent = draft.agent.trim() || 'codex'
  const isAliasOrSpecial =
    agent.startsWith('@') || agent === 'inherit-parent' || agent === 'auto'
  const model = isAliasOrSpecial ? '' : draft.model.trim()
  const effort = draft.effort === 'default' ? undefined : draft.effort
  if (!model && !effort) return agent
  const obj: { agent: string; model?: string; effort?: ReasoningEffort } = { agent }
  if (model) obj.model = model
  if (effort) obj.effort = effort
  return obj
}

export function getDefaultEffortForRole(
  budget: ReasoningBudget,
  tier: RoleTier
): ReasoningEffort {
  const meta = getBudgetMeta(budget)
  return tier === 'deep' ? meta.deepEffort : meta.routineEffort
}

export function buildModelSelectOptions(models: CliModel[], locale: Locale = DEFAULT_LOCALE) {
  const m = getMessages(locale).select
  return [
    { value: 'default', label: m.defaultModel },
    ...models.map(({ id, label }) => ({ value: `model:${id}`, label: label ?? id })),
    { value: 'custom', label: m.customModel }
  ]
}

export function buildAgentSelectOptions(
  catalog: AgentCatalogEntry[],
  verifiedModels: Record<string, VerifiedModelEntry>,
  currentAgent?: string,
  allowSpecial = true,
  locale: Locale = DEFAULT_LOCALE
): Array<{ value: string; label: string }> {
  const m = getMessages(locale).select
  const options: Array<{ value: string; label: string }> = [
    ...catalog.map(({ id, name }) => ({ value: id, label: name })),
    ...Object.entries(verifiedModels).map(([alias, entry]) => ({
      value: `@${alias}`,
      label: `@${alias} (${entry.agent})`
    }))
  ]
  if (allowSpecial) {
    options.push(
      { value: 'inherit-parent', label: m.inheritParent },
      { value: 'auto', label: m.autoSelect }
    )
  }
  if (currentAgent && !options.some((opt) => opt.value === currentAgent)) {
    options.unshift({ value: currentAgent, label: m.currentValue(currentAgent) })
  }
  return options
}

export function buildEffortSelectOptions(
  defaultEffort: ReasoningEffort,
  available: string[],
  current: EffortSelection,
  locale: Locale = DEFAULT_LOCALE
) {
  const m = getMessages(locale).select
  const options = available.filter((effort) => VALID_EFFORTS.has(effort as ReasoningEffort))
    .map((effort) => ({ value: effort, label: effort }))
  if (current !== 'default' && !options.some(({ value }) => value === current)) {
    options.unshift({ value: current, label: m.configuredEffort(current) })
  }
  return [{ value: 'default', label: m.followBudget(defaultEffort) }, ...options]
}

export function getPhaseTone(phase: string): Tone {
  const lower = phase.toLowerCase()
  if (
    lower.includes('verif') ||
    lower.includes('done') ||
    lower.includes('complete') ||
    lower.includes('pass')
  ) {
    return 'success'
  }
  if (
    lower.includes('fail') ||
    lower.includes('error') ||
    lower.includes('block') ||
    lower.includes('abort')
  ) {
    return 'danger'
  }
  if (lower.includes('pause') || lower.includes('wait') || lower.includes('review')) {
    return 'warning'
  }
  return 'accent'
}

export function repoBasename(repoPath: string): string {
  if (!repoPath) return '-'
  const cleaned = repoPath.replace(/[\\/]+$/, '')
  const parts = cleaned.split(/[\\/]/)
  return parts[parts.length - 1] || cleaned
}

export function computeRunProgress(consumed: number, total: number): number | undefined {
  if (total <= 0) return undefined
  return Math.max(0, Math.min(100, Math.round((consumed / total) * 100)))
}
