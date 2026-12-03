import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import type {
  InstallationInfo,
  ProjectConfigInfo,
  PstackRoles,
  RunCheckpointSummary,
  VerifiedModelEntry
} from './protocol'

export interface StorePaths {
  configDir: string
  stateDir: string
  shareDir: string
}

export const DEFERRED_PLAYBOOKS = new Set([
  'opening-a-pr',
  'babysit',
  'shipping',
  'autopilot-stack',
  'autopilot-full',
  'autonomous-run'
])

export const DEFAULT_LOCAL_PLAYBOOKS = [
  'investigation',
  'bug-fix',
  'perf-issue',
  'hillclimb',
  'runtime-forensics',
  'trace-forensics',
  'feature',
  'refactoring',
  'prototype',
  'visual-parity',
  'authoring-a-skill',
  'eval',
  'session-pickup',
  'pause-safely',
  'multi-phase-plan',
  'worktree-cleanup'
]

export const DEFAULT_ROLES: PstackRoles = {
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

export function defaultStorePaths(homeDir = os.homedir()): StorePaths {
  return {
    configDir: path.join(homeDir, '.config', 'orca-pstack'),
    stateDir: path.join(homeDir, '.local', 'state', 'orca-pstack'),
    shareDir: path.join(homeDir, '.local', 'share', 'orca-pstack')
  }
}

function readJsonFile<T>(filePath: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T
  } catch {
    return null
  }
}

function writeJsonAtomic(filePath: string, value: unknown): void {
  const dir = path.dirname(filePath)
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  const tmpPath = path.join(dir, `.${path.basename(filePath)}.${process.pid}.${Date.now()}.tmp`)
  const data = `${JSON.stringify(value, null, 2)}\n`
  try {
    fs.writeFileSync(tmpPath, data, { encoding: 'utf8', mode: 0o600 })
    fs.renameSync(tmpPath, filePath)
  } finally {
    if (fs.existsSync(tmpPath)) {
      fs.rmSync(tmpPath, { force: true })
    }
  }
}

export const DEFAULT_LEAF_SKILLS = [
  'arena',
  'swarm',
  'interrogate',
  'architect',
  'how',
  'why',
  'tdd',
  'blast-radius',
  'figure-it-out',
  'unslop'
]

const HIDDEN_SKILLS = new Set(['poteto-mode', 'setup-pstack'])

function readLeafSkills(release: string): string[] {
  const skillsDir = path.join(release, 'pstack', 'skills')
  if (!fs.existsSync(skillsDir)) return [...DEFAULT_LEAF_SKILLS]
  const found: string[] = []
  for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    if (entry.name.startsWith('principle-') || HIDDEN_SKILLS.has(entry.name)) continue
    if (fs.existsSync(path.join(skillsDir, entry.name, 'SKILL.md'))) {
      found.push(entry.name)
    }
  }
  found.sort()
  return found.length > 0 ? found : [...DEFAULT_LEAF_SKILLS]
}

export function readInstallation(paths: StorePaths): InstallationInfo {
  const versionsPath = path.join(paths.shareDir, 'versions.json')
  const versions = readJsonFile<{ current?: string; previous?: string | null }>(versionsPath)
  if (!versions?.current) {
    return {
      installed: false,
      commit: null,
      previous: null,
      release: null,
      skills: [...DEFAULT_LEAF_SKILLS],
      local: [...DEFAULT_LOCAL_PLAYBOOKS],
      deferred: [...DEFERRED_PLAYBOOKS].sort(),
      error: 'versions.json not found'
    }
  }
  const release = path.join(paths.shareDir, 'releases', versions.current)
  const routerPath = path.join(release, 'pstack', 'skills', 'poteto-mode', 'SKILL.md')
  try {
    const text = fs.readFileSync(routerPath, 'utf8')
    const afterHeading = text.split('## Playbooks')[1] ?? ''
    const lastLine = afterHeading.trim().split(/\r?\n/).pop() ?? ''
    const names = lastLine
      .split(',')
      .map((item) => item.trim().replace(/\.$/, '').toLowerCase().replace(/\s+/g, '-'))
      .filter(Boolean)
    const local = names.filter((n) => !DEFERRED_PLAYBOOKS.has(n))
    const deferred = [...DEFERRED_PLAYBOOKS].sort()
    const skills = readLeafSkills(release)
    return {
      installed: true,
      commit: versions.current,
      previous: versions.previous ?? null,
      release,
      skills,
      local: local.length > 0 ? local : [...DEFAULT_LOCAL_PLAYBOOKS],
      deferred,
      error: null
    }
  } catch (err) {
    return {
      installed: false,
      commit: versions.current,
      previous: versions.previous ?? null,
      release,
      skills: [...DEFAULT_LEAF_SKILLS],
      local: [...DEFAULT_LOCAL_PLAYBOOKS],
      deferred: [...DEFERRED_PLAYBOOKS].sort(),
      error: err instanceof Error ? err.message : String(err)
    }
  }
}

export function readRoles(paths: StorePaths): PstackRoles {
  const stored = readJsonFile<Partial<PstackRoles>>(path.join(paths.configDir, 'roles.json'))
  if (!stored) return { ...DEFAULT_ROLES }
  const budget =
    stored.budget === 'large' || stored.budget === 'medium' || stored.budget === 'small'
      ? stored.budget
      : DEFAULT_ROLES.budget
  return {
    budget,
    feature_refactoring: stored.feature_refactoring ?? DEFAULT_ROLES.feature_refactoring,
    bug_fix: stored.bug_fix ?? DEFAULT_ROLES.bug_fix,
    perf_issue: stored.perf_issue ?? DEFAULT_ROLES.perf_issue,
    hillclimb: stored.hillclimb ?? DEFAULT_ROLES.hillclimb,
    judgment_and_prose: stored.judgment_and_prose ?? DEFAULT_ROLES.judgment_and_prose,
    verification: stored.verification ?? DEFAULT_ROLES.verification,
    swarm: stored.swarm ?? DEFAULT_ROLES.swarm,
    arena_candidates: Array.isArray(stored.arena_candidates)
      ? stored.arena_candidates
      : [...DEFAULT_ROLES.arena_candidates],
    arena_judge_pool: Array.isArray(stored.arena_judge_pool)
      ? stored.arena_judge_pool
      : [...DEFAULT_ROLES.arena_judge_pool],
    reviewers: Array.isArray(stored.reviewers) ? stored.reviewers : [...DEFAULT_ROLES.reviewers]
  }
}

export function writeRoles(paths: StorePaths, roles: PstackRoles): PstackRoles {
  writeJsonAtomic(path.join(paths.configDir, 'roles.json'), roles)
  return roles
}

export function readVerifiedModels(paths: StorePaths): Record<string, VerifiedModelEntry> {
  const stored = readJsonFile<Record<string, VerifiedModelEntry>>(
    path.join(paths.configDir, 'verified-models.json')
  )
  return stored && typeof stored === 'object' ? stored : {}
}

export function upsertVerifiedModel(
  paths: StorePaths,
  alias: string,
  agent: string,
  model: string
): Record<string, VerifiedModelEntry> {
  const cleanAlias = alias.trim()
  if (!cleanAlias) throw new Error('Alias is required')
  const current = readVerifiedModels(paths)
  const existing = current[cleanAlias]
  current[cleanAlias] = {
    ...(existing ?? {}),
    agent: agent.trim(),
    model: model.trim()
  }
  writeJsonAtomic(path.join(paths.configDir, 'verified-models.json'), current)
  return current
}

export function deleteVerifiedModel(
  paths: StorePaths,
  alias: string
): Record<string, VerifiedModelEntry> {
  const current = readVerifiedModels(paths)
  delete current[alias]
  writeJsonAtomic(path.join(paths.configDir, 'verified-models.json'), current)
  return current
}

function resolveGitRepoInfo(repoPath: string): { repository: string; worktree: string } | null {
  try {
    const worktree = execFileSync('git', ['-C', repoPath, 'rev-parse', '--show-toplevel'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    }).trim()
    const commonDir = execFileSync(
      'git',
      ['-C', repoPath, 'rev-parse', '--path-format=absolute', '--git-common-dir'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    ).trim()
    const repository = fs.realpathSync(commonDir)
    return { repository, worktree }
  } catch {
    return null
  }
}

function projectConfigPath(paths: StorePaths, repository: string): string {
  const hash = createHash('sha256').update(Buffer.from(repository, 'utf8')).digest('hex')
  return path.join(paths.configDir, 'projects', `${hash}.json`)
}

export function readProjectConfig(paths: StorePaths, repoPath: string | null): ProjectConfigInfo | null {
  if (!repoPath) return null
  const gitInfo = resolveGitRepoInfo(repoPath)
  if (!gitInfo) {
    return {
      configured: false,
      repository: null,
      worktree: repoPath,
      command: '',
      pass_condition: ''
    }
  }
  const stored = readJsonFile<{ command?: string; pass_condition?: string }>(
    projectConfigPath(paths, gitInfo.repository)
  )
  return {
    configured: Boolean(stored?.pass_condition),
    repository: gitInfo.repository,
    worktree: gitInfo.worktree,
    command: stored?.command ?? '',
    pass_condition: stored?.pass_condition ?? ''
  }
}

export function writeProjectConfig(
  paths: StorePaths,
  repoPath: string,
  command: string,
  passCondition: string
): ProjectConfigInfo {
  const trimmedPass = passCondition.trim()
  if (!trimmedPass) {
    throw new Error('pass_condition is required')
  }
  const gitInfo = resolveGitRepoInfo(repoPath)
  if (!gitInfo) {
    throw new Error(`Not a Git repository: ${repoPath}`)
  }
  const payload = {
    command: command.trim(),
    pass_condition: trimmedPass,
    repository: gitInfo.repository
  }
  writeJsonAtomic(projectConfigPath(paths, gitInfo.repository), payload)
  return {
    configured: true,
    repository: gitInfo.repository,
    worktree: gitInfo.worktree,
    command: payload.command,
    pass_condition: payload.pass_condition
  }
}

export function listRunCheckpoints(paths: StorePaths): RunCheckpointSummary[] {
  const runsDir = path.join(paths.stateDir, 'runs')
  if (!fs.existsSync(runsDir)) return []
  const entries = fs.readdirSync(runsDir, { withFileTypes: true })
  const runs: RunCheckpointSummary[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const filePath = path.join(runsDir, entry.name, 'run.json')
    if (!fs.existsSync(filePath)) continue
    const data = readJsonFile<Record<string, unknown>>(filePath)
    if (!data) continue
    const stat = fs.statSync(filePath)
    const dispatches = Array.isArray(data.dispatches) ? data.dispatches.length : 0
    const consumed = Array.isArray(data.consumed_completions)
      ? data.consumed_completions.length
      : 0
    runs.push({
      runId: typeof data.run_id === 'string' ? data.run_id : entry.name,
      revision: typeof data.revision === 'number' ? data.revision : 0,
      route: typeof data.route === 'string' ? data.route : 'unknown',
      phase: typeof data.phase === 'string' ? data.phase : 'unknown',
      repository: typeof data.repository === 'string' ? data.repository : '',
      base: typeof data.base === 'string' ? data.base : '',
      passPredicate: typeof data.pass_predicate === 'string' ? data.pass_predicate : '',
      dispatchCount: dispatches,
      consumedCount: consumed,
      updatedAt: stat.mtimeMs
    })
  }
  runs.sort((a, b) => b.updatedAt - a.updatedAt)
  return runs
}

export function buildSkillPrompt(skill: string, objective: string): string {
  const cleanSkill = skill.trim() || 'poteto-mode'
  const cleanObjective = objective.trim()
  const base =
    cleanSkill === 'poteto-mode'
      ? 'Use the orca-pstack skill (poteto-mode) to automatically select the matching playbook and execute the task.'
      : `Use the orca-pstack skill and invoke the upstream "${cleanSkill}" skill directly.`
  return cleanObjective ? `${base}\n\nGoal: ${cleanObjective}` : base
}
