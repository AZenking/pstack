import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { assert, mockHost, mountWorker, test } from 'orca/testing'
import { createActivate } from './worker'
import type { StorePaths } from './pstack-store'

function makeFixture(): { root: string; paths: StorePaths; repoDir: string } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pstack-plugin-test-'))
  const paths: StorePaths = {
    configDir: path.join(root, 'config'),
    stateDir: path.join(root, 'state'),
    shareDir: path.join(root, 'share')
  }
  const sha = '4d5593ed7f5d978ab643800443aad3d8c131d289'
  const skillsRoot = path.join(paths.shareDir, 'releases', sha, 'pstack', 'skills')
  const routerDir = path.join(skillsRoot, 'poteto-mode')
  fs.mkdirSync(routerDir, { recursive: true })
  fs.mkdirSync(path.join(skillsRoot, 'arena'), { recursive: true })
  fs.mkdirSync(path.join(skillsRoot, 'interrogate'), { recursive: true })
  fs.mkdirSync(path.join(skillsRoot, 'principle-laziness-protocol'), { recursive: true })
  fs.writeFileSync(path.join(skillsRoot, 'arena', 'SKILL.md'), '# Arena\n')
  fs.writeFileSync(path.join(skillsRoot, 'interrogate', 'SKILL.md'), '# Interrogate\n')
  fs.writeFileSync(
    path.join(skillsRoot, 'principle-laziness-protocol', 'SKILL.md'),
    '# Principle\n'
  )
  fs.writeFileSync(
    path.join(paths.shareDir, 'versions.json'),
    JSON.stringify({ current: sha, previous: null })
  )
  fs.writeFileSync(
    path.join(routerDir, 'SKILL.md'),
    '# Router\n\n## Playbooks\nBug fix, Feature, Eval, Opening a PR.\n'
  )

  const runDir = path.join(paths.stateDir, 'runs', 'run_demo123')
  fs.mkdirSync(runDir, { recursive: true })
  fs.writeFileSync(
    path.join(runDir, 'run.json'),
    JSON.stringify({
      run_id: 'run_demo123',
      revision: 2,
      route: 'bug-fix',
      phase: 'verified',
      repository: '/tmp/demo',
      base: 'abc1234',
      pass_predicate: 'tests pass',
      dispatches: ['ctx_1'],
      consumed_completions: ['ctx_1']
    })
  )

  const repoDir = path.join(root, 'repo')
  fs.mkdirSync(repoDir, { recursive: true })
  execFileSync('git', ['init', '-q', repoDir])
  return { root, paths, repoDir }
}

test('loads overview, saves roles/models/project, and launches playbook', async () => {
  const { root, paths, repoDir } = makeFixture()
  try {
    const host = mockHost({
      results: {
        'workspace.readContext': {
          workspaceId: 'ws_1',
          displayName: 'demo-repo',
          branch: 'main',
          terminals: []
        },
        'workspace.list': {
          workspaces: [
            {
              id: 'ws_1',
              kind: 'worktree',
              name: 'demo-repo',
              path: repoDir,
              branch: 'main',
              hostId: 'local'
            }
          ],
          truncated: false
        },
        'agent.launch': { terminalId: 'term_42' },
        'statusBar.update': { ok: true },
        'notifications.show': { delivered: true }
      }
    })

    const worker = await mountWorker({ default: createActivate(paths, async () => []) }, { host })

    const overview = await worker.request('pstack.overview')
    assert.equal(overview.installation.installed, true)
    assert.equal(overview.installation.commit, '4d5593ed7f5d978ab643800443aad3d8c131d289')
    assert.deepEqual(overview.installation.skills, ['arena', 'interrogate'])
    assert.deepEqual(overview.installation.local, ['bug-fix', 'feature', 'eval'])
    assert.equal(overview.runs.length, 1)
    assert.equal(overview.runs[0]?.runId, 'run_demo123')

    await worker.request('pstack.roles.save', {
      roles: {
        budget: 'medium',
        feature_refactoring: 'antigravity',
        bug_fix: { agent: 'codex', effort: 'xhigh' },
        perf_issue: 'codex',
        hillclimb: 'codex',
        judgment_and_prose: 'antigravity',
        verification: 'antigravity',
        swarm: 'opencode',
        arena_candidates: ['antigravity', 'codex', '@qwen'],
        arena_judge_pool: ['claude', 'antigravity', '@qwen'],
        reviewers: ['antigravity', 'codex', '@qwen']
      }
    })
    const afterRoles = await worker.request('pstack.overview')
    assert.equal(afterRoles.roles.budget, 'medium')
    assert.equal(afterRoles.roles.feature_refactoring, 'antigravity')
    assert.deepEqual(afterRoles.roles.bug_fix, { agent: 'codex', effort: 'xhigh' })
    assert.deepEqual(afterRoles.roles.arena_judge_pool, ['claude', 'antigravity', '@qwen'])

    const upserted = await worker.request('pstack.models.upsert', {
      alias: 'glm',
      agent: 'opencode',
      model: 'zai-coding-plan/glm-5.4'
    })
    assert.equal(upserted.verifiedModels.glm?.model, 'zai-coding-plan/glm-5.4')

    const deleted = await worker.request('pstack.models.delete', { alias: 'glm' })
    assert.equal(deleted.verifiedModels.glm, undefined)

    const savedProject = await worker.request('pstack.project.save', {
      command: 'pnpm test',
      pass_condition: 'exit 0'
    })
    assert.equal(savedProject.projectConfig.configured, true)
    assert.equal(savedProject.projectConfig.command, 'pnpm test')

    const launched = await worker.request('pstack.launch', {
      skill: 'poteto-mode',
      agent: 'antigravity',
      objective: 'Fix login redirect'
    })
    assert.equal(launched.terminalId, 'term_42')
    assert.equal(launched.workspaceId, 'ws_1')
    assert.equal(launched.skill, 'poteto-mode')

    const localeRes = await worker.request('pstack.locale.set', { locale: 'zh' })
    assert.equal(localeRes.locale, 'zh')

    assert.deepEqual(worker.refusals, [])
    await worker.deactivate()
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
