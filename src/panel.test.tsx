import { assert, mockHost, mount, test } from 'orca/testing'
import * as panel from './panel'
import type { PstackOverview } from './protocol'

const SAMPLE_OVERVIEW: PstackOverview = {
  installation: {
    installed: true,
    commit: '4d5593ed7f5d978ab643800443aad3d8c131d289',
    previous: null,
    release: '/Users/demo/.local/share/orca-pstack/releases/4d5593ed',
    skills: ['arena', 'interrogate', 'swarm'],
    local: ['bug-fix', 'feature', 'eval'],
    deferred: ['opening-a-pr', 'shipping'],
    error: null
  },
  roles: {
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
  },
  agentCatalog: [
    { id: 'codex', name: 'Codex', models: [] },
    { id: 'claude', name: 'Claude', models: [{ id: 'claude-sonnet-4-6', efforts: ['high', 'xhigh'] }] },
    { id: 'opencode', name: 'OpenCode', models: [{ id: 'zai-coding-plan/glm-5.4' }] },
    { id: 'antigravity', name: 'Antigravity', models: [] }
  ],
  verifiedModels: {
    glm: { agent: 'opencode', model: 'zai-coding-plan/glm-5.4' }
  },
  activeWorkspace: {
    workspaceId: 'ws_1',
    displayName: 'redRoad',
    branch: 'master',
    path: '/tmp/redRoad'
  },
  projectConfig: {
    configured: true,
    repository: '/tmp/redRoad/.git',
    worktree: '/tmp/redRoad',
    command: 'pnpm test',
    pass_condition: 'exit 0'
  },
  runs: [
    {
      runId: 'run_demo123',
      revision: 2,
      route: 'eval',
      phase: 'blind_review',
      repository: '/tmp/redRoad',
      base: 'bb0e28d',
      passPredicate: 'all checks pass',
      dispatchCount: 2,
      consumedCount: 2,
      updatedAt: 1795954000000
    }
  ]
}

test('opens Config in English by default', async () => {
  const host = mockHost({ requests: { 'pstack.overview': () => SAMPLE_OVERVIEW } })
  const view = await mount(panel, { host })

  assert.ok(view.find({ text: '4d5593ed' }))
  assert.ok(view.find({ text: 'Role Configuration' }))
  assert.ok(view.find({ label: 'Runs & Release' }))
  assert.ok(view.find({ text: '中文' }))
  assert.equal(view.find({ text: '角色配置' }), null)

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.refusals, [])
  await view.unmount()
})

test('switches between English and Chinese dynamically', async () => {
  let syncedLocale: string | undefined
  const host = mockHost({
    requests: {
      'pstack.overview': () => SAMPLE_OVERVIEW,
      'pstack.locale.set': ({ locale }) => {
        syncedLocale = locale
        return { locale }
      }
    }
  })
  const view = await mount(panel, { host })

  assert.ok(view.find({ text: 'Role Configuration' }))
  await view.press({ text: '中文' })

  assert.equal(syncedLocale, 'zh')
  assert.ok(view.find({ text: '角色配置' }))
  assert.ok(view.find({ label: '运行记录' }))
  assert.ok(view.find({ text: 'EN' }))

  await view.press({ text: 'EN' })
  assert.equal(syncedLocale, 'en')
  assert.ok(view.find({ text: 'Role Configuration' }))

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.refusals, [])
  await view.unmount()
})

test('opens Config despite a saved Runs tab and copies a Run recovery command', async () => {
  let copiedRunId: string | undefined
  const host = mockHost({
    requests: {
      'pstack.overview': () => SAMPLE_OVERVIEW,
      'pstack.runs.copyResume': ({ runId }) => {
        copiedRunId = runId
        return { copied: true }
      }
    }
  })
  const view = await mount(panel, { host, persisted: { plugin: { 'pstack-tab': 'runs' } } })

  assert.ok(view.find({ text: 'Role Configuration' }))
  const projectRules = { label: 'Project Verification Rules · Configured' }
  assert.ok(view.find(projectRules))
  assert.equal(view.find({ label: 'Verification command (command)' }), null)
  await view.toggle(projectRules)
  assert.equal(view.valueOf({ label: 'Verification command (command)' }), 'pnpm test')
  assert.equal(view.valueOf({ label: 'Pass condition (pass_condition)' }), 'exit 0')
  await view.select({ label: 'Bug Fix Agent' }, '@glm')
  assert.equal(view.find({ label: 'Bug Fix Model' })?.props.value, 'zai-coding-plan/glm-5.4')

  await view.press({ label: 'Runs & Release' })
  assert.ok(view.find({ label: 'Checkpoint Details · run_demo123' }))
  const runFilter = { label: 'Filter runs' }
  await view.type(runFilter, 'no matching run')
  assert.equal(view.find({ label: 'Checkpoint Details · run_demo123' }), null)
  await view.type(runFilter, 'eval', { replace: true })
  assert.ok(view.find({ label: 'Checkpoint Details · run_demo123' }))

  assert.equal(view.find({ label: 'Resume command' })?.props.code, '$orca-pstack resume run_demo123')
  await view.press({ text: 'Copy resume command' })
  assert.equal(copiedRunId, 'run_demo123')
  assert.ok(view.find({ type: 'Callout', props: { title: 'Resume command copied' } }))

  await view.press({ label: 'Back to Role Config' })
  assert.ok(view.find({ text: 'Role Configuration' }))
  assert.equal(view.find({ label: 'Checkpoint Details · run_demo123' }), null)
  assert.equal(view.find({ label: 'Bug Fix Model' })?.props.value, 'zai-coding-plan/glm-5.4')

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.refusals, [])
  await view.unmount()
})

test('edits role agent/model/effort via dropdowns and switches budget tabs independently', async () => {
  let savedRoles: unknown = null
  const host = mockHost({
    requests: {
      'pstack.overview': () => SAMPLE_OVERVIEW,
      'pstack.roles.save': (input) => {
        savedRoles = input.roles
        return { roles: input.roles }
      }
    }
  })

  const view = await mount(panel, { host })

  // Switch to medium budget tab and customize bug_fix with specific model and effort
  await view.select({ label: 'Reasoning budget tiers' }, 'medium')
  await view.select({ label: 'Bug Fix Agent' }, 'opencode')
  await view.select({ label: 'Bug Fix Model' }, 'model:zai-coding-plan/glm-5.4')
  await view.select({ label: 'Bug Fix Agent' }, 'claude')
  assert.equal(view.valueOf({ label: 'Bug Fix Model' }), 'default')
  await view.select({ label: 'Bug Fix Model' }, 'model:claude-sonnet-4-6')
  await view.select({ label: 'Feature & Refactoring Model' }, 'custom')
  await view.type({ label: 'Feature & Refactoring Model ID' }, 'custom-model')
  await view.select({ label: 'Add Arena Candidates Agent' }, 'opencode')
  await view.select({ label: 'Add Arena Candidates Model' }, 'model:zai-coding-plan/glm-5.4')
  await view.press({ text: 'Add to Arena Candidates' })
  await view.select({ label: 'Bug Fix Reasoning Effort' }, 'xhigh')

  // Switch to small tab (independent profile) and back to medium tab (should retain edits)
  await view.select({ label: 'Reasoning budget tiers' }, 'small')
  assert.equal(view.valueOf({ label: 'Bug Fix Agent' }), 'codex')
  await view.select({ label: 'Reasoning budget tiers' }, 'medium')
  assert.equal(view.valueOf({ label: 'Bug Fix Agent' }), 'claude')
  assert.equal(view.valueOf({ label: 'Bug Fix Model' }), 'model:claude-sonnet-4-6')
  assert.equal(view.valueOf({ label: 'Bug Fix Reasoning Effort' }), 'xhigh')

  await view.press({ text: 'Save medium config' })
  assert.equal((savedRoles as { budget: string }).budget, 'medium')
  const roles = savedRoles as PstackOverview['roles']
  assert.deepEqual(roles.feature_refactoring, { agent: 'codex', model: 'custom-model' })
  assert.deepEqual(roles.arena_candidates.at(-1), {
    agent: 'opencode',
    model: 'zai-coding-plan/glm-5.4'
  })
  assert.deepEqual(roles.bug_fix, {
    agent: 'claude',
    model: 'claude-sonnet-4-6',
    effort: 'xhigh'
  })

  assert.deepEqual(view.errors, [])
  assert.deepEqual(view.refusals, [])
  await view.unmount()
})
