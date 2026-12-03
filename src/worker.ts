import { execFileSync } from 'node:child_process'
import { buildResumeCommand } from './protocol'
import { readAgentCatalog } from './agent-catalog'
import { DEFAULT_LOCALE, getMessages, normalizeLocale, type Locale } from './i18n'
import type { OrcaWorkerApi } from 'orca/worker'
import type { ActiveWorkspaceInfo, PstackOverview } from './protocol'
import {
  buildSkillPrompt,
  defaultStorePaths,
  deleteVerifiedModel,
  listRunCheckpoints,
  readInstallation,
  readProjectConfig,
  readRoles,
  readVerifiedModels,
  upsertVerifiedModel,
  writeProjectConfig,
  writeRoles,
  type StorePaths
} from './pstack-store'

async function resolveActiveWorkspace(orca: OrcaWorkerApi): Promise<ActiveWorkspaceInfo | null> {
  const ctx = await orca.host.call('workspace.readContext', undefined)
  if (!ctx) return null
  let wsPath: string | null = null
  if (ctx.workspaceId) {
    try {
      const list = await orca.host.call('workspace.list', {})
      const found = list.workspaces.find((w) => w.id === ctx.workspaceId)
      wsPath = found?.path ?? null
    } catch {
      wsPath = null
    }
  }
  return {
    workspaceId: ctx.workspaceId ?? null,
    displayName: ctx.displayName,
    branch: ctx.branch,
    path: wsPath
  }
}

async function buildOverview(orca: OrcaWorkerApi, paths: StorePaths): Promise<PstackOverview> {
  const installation = readInstallation(paths)
  const roles = readRoles(paths)
  const verifiedModels = readVerifiedModels(paths)
  const activeWorkspace = await resolveActiveWorkspace(orca)
  const projectConfig = readProjectConfig(paths, activeWorkspace?.path ?? null)
  const runs = listRunCheckpoints(paths)
  return {
    installation,
    roles,
    verifiedModels,
    activeWorkspace,
    projectConfig,
    runs
  }
}

async function syncStatusBar(
  orca: OrcaWorkerApi,
  overview: PstackOverview,
  locale: Locale
): Promise<void> {
  const { installation, runs } = overview
  const w = getMessages(locale).worker
  const shortCommit = installation.commit ? installation.commit.slice(0, 8) : 'uninstalled'
  const text = installation.installed
    ? w.statusBarInstalled(shortCommit, runs.length)
    : w.statusBarUninstalled
  const tone = installation.installed ? 'neutral' : 'warning'
  const tooltip = installation.installed
    ? w.statusBarTooltipInstalled(shortCommit, installation.local.length, runs.length)
    : w.statusBarTooltipUninstalled(installation.error)
  try {
    await orca.host.call('statusBar.update', {
      id: 'pstack-status',
      text,
      tone,
      tooltip,
      visible: true
    })
  } catch {
    // Status bar update is desktop-only; ignore when unavailable.
  }
}

function copyResumeCommand(runId: string, locale: Locale): void {
  const w = getMessages(locale).worker
  if (!/^[a-zA-Z0-9_-]+$/.test(runId)) throw new Error(w.invalidRunId)
  const input = buildResumeCommand(runId)
  const [command, ...args] = process.platform === 'darwin'
    ? ['/usr/bin/pbcopy']
    : process.platform === 'win32'
      ? ['clip.exe']
      : process.env.WAYLAND_DISPLAY ? ['wl-copy'] : ['xclip', '-selection', 'clipboard']

  try {
    execFileSync(command, args, { input, stdio: ['pipe', 'ignore', 'ignore'], timeout: 3000, windowsHide: true })
  } catch {
    throw new Error(w.clipboardError)
  }
}

const LOCALE_STORAGE_KEY = 'pstack-locale'

export function createActivate(paths: StorePaths = defaultStorePaths(), loadAgents = readAgentCatalog) {
  return function activate(orca: OrcaWorkerApi): void {
    let currentLocale: Locale = DEFAULT_LOCALE

    const loadLocale = async (): Promise<Locale> => {
      try {
        const stored = await orca.storage.get(LOCALE_STORAGE_KEY)
        currentLocale = normalizeLocale(stored)
      } catch {
        currentLocale = DEFAULT_LOCALE
      }
      return currentLocale
    }

    const refreshAndBroadcast = async (): Promise<PstackOverview> => {
      const overview = await buildOverview(orca, paths)
      await syncStatusBar(orca, overview, currentLocale)
      orca.panels.post('pstack.updated', overview)
      return overview
    }

    orca.panels.handle('pstack.overview', async () => {
      await loadLocale()
      const [overview, agentCatalog] = await Promise.all([
        buildOverview(orca, paths),
        loadAgents(currentLocale).catch(() => undefined)
      ])
      await syncStatusBar(orca, overview, currentLocale)
      return { ...overview, agentCatalog: agentCatalog ?? [] }
    })

    orca.panels.handle('pstack.locale.set', async ({ locale }) => {
      currentLocale = normalizeLocale(locale)
      try {
        await orca.storage.set(LOCALE_STORAGE_KEY, currentLocale)
      } catch {
        // Ignore storage write failure in restricted test hosts.
      }
      const overview = await buildOverview(orca, paths)
      await syncStatusBar(orca, overview, currentLocale)
      return { locale: currentLocale }
    })

    orca.panels.handle('pstack.runs.copyResume', async ({ runId }) => {
      copyResumeCommand(runId, currentLocale)
      return { copied: true }
    })

    orca.panels.handle('pstack.roles.save', async ({ roles }) => {
      const saved = writeRoles(paths, roles)
      void refreshAndBroadcast()
      return { roles: saved }
    })

    orca.panels.handle('pstack.models.upsert', async ({ alias, agent, model }) => {
      const verifiedModels = upsertVerifiedModel(paths, alias, agent, model)
      void refreshAndBroadcast()
      return { verifiedModels }
    })

    orca.panels.handle('pstack.models.delete', async ({ alias }) => {
      const verifiedModels = deleteVerifiedModel(paths, alias)
      void refreshAndBroadcast()
      return { verifiedModels }
    })

    orca.panels.handle('pstack.project.save', async ({ command, pass_condition }) => {
      const active = await resolveActiveWorkspace(orca)
      if (!active?.path) {
        throw new Error(getMessages(currentLocale).worker.noActiveWorkspace)
      }
      const projectConfig = writeProjectConfig(paths, active.path, command, pass_condition)
      void refreshAndBroadcast()
      return { projectConfig }
    })

    orca.panels.handle('pstack.launch', async ({ skill, agent, objective }) => {
      const w = getMessages(currentLocale).worker
      const active = await resolveActiveWorkspace(orca)
      if (!active?.workspaceId) {
        throw new Error(w.noFocusedWorkspace)
      }
      const prompt = buildSkillPrompt(skill, objective)
      const launched = await orca.host.call('agent.launch', {
        workspaceId: active.workspaceId,
        agent,
        prompt
      })
      void orca.host.call('notifications.show', {
        title: `Pstack · /${skill}`,
        body: w.launchedBody(active.displayName, agent)
      })
      return {
        terminalId: launched.terminalId,
        workspaceId: active.workspaceId,
        skill,
        agent
      }
    })

    orca.commands.register('pstack.refresh', async () => {
      const overview = await refreshAndBroadcast()
      return {
        installed: overview.installation.installed,
        commit: overview.installation.commit,
        runs: overview.runs.length
      }
    })

    orca.commands.register('pstack.check', async () => {
      const w = getMessages(currentLocale).worker
      const info = readInstallation(paths)
      await orca.host.call('notifications.show', {
        title: w.installCheckTitle,
        body: info.installed
          ? w.installCheckInstalled(
              info.commit?.slice(0, 8) ?? '',
              info.local.length,
              info.deferred.length
            )
          : w.installCheckUninstalled(info.error)
      })
      return info
    })

    orca.events.on('workspace.changed', async () => {
      await refreshAndBroadcast()
    })

    void loadLocale().then(() => refreshAndBroadcast())
  }
}

export default createActivate()
