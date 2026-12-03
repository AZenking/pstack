import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { AgentCatalogEntry, CliModel } from './protocol'
import { DEFAULT_LOCALE, getMessages, type Locale } from './i18n'

function cli(binary: string, args: string[], includeStderr = false): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(binary, args, { cwd: homedir(), timeout: 6000, maxBuffer: 2 * 1024 * 1024 },
      (error, stdout, stderr) => error ? reject(error) : resolve(includeStderr ? stdout + stderr : stdout))
  })
}

function lines(output: string): string[] {
  return output.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
}

async function codexModels(): Promise<CliModel[]> {
  const file = join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'models_cache.json')
  const cache = JSON.parse(await readFile(file, 'utf8')) as {
    models: Array<{
      slug: string
      visibility: string
      supported_reasoning_levels?: Array<{ effort: string }>
    }>
  }
  return cache.models.filter((model) => model.visibility === 'list' && typeof model.slug === 'string')
    .map((model) => ({
      id: model.slug,
      efforts: model.supported_reasoning_levels?.map(({ effort }) => effort) ?? []
    }))
}

async function openCodeModels(binary: 'opencode' | 'opencode2'): Promise<CliModel[]> {
  return lines(await cli(binary, ['models']))
    .filter((id) => /^[\w.-]+\/\S+$/.test(id))
    .map((id) => ({ id }))
}

async function antigravityModels(): Promise<CliModel[]> {
  const [output, help] = await Promise.all([
    cli('agy', ['models']),
    cli('agy', ['--help'], true).catch(() => '')
  ])
  const efforts = help.match(/--effort\s+[^\n]*\(([a-z|]+)\)/)?.[1].split('|') ?? []
  return lines(output).flatMap((line) => {
    const [id, label] = line.split('\t')
    return /^[\w.-]+$/.test(id) && label ? [{ id, label, efforts }] : []
  })
}

async function piModels(): Promise<CliModel[]> {
  const [output, help] = await Promise.all([
    cli('pi', ['--list-models']),
    cli('pi', ['--help']).catch(() => '')
  ])
  const efforts = help.match(/--thinking\s+[^\n]*level:\s*([a-z, ]+)/)?.[1]
    .split(',').map((effort) => effort.trim()) ?? []
  return lines(output).flatMap((line) => {
    const [provider, model, , , thinking] = line.split(/\s+/)
    return thinking === 'yes' || thinking === 'no'
      ? [{ id: `${provider}/${model}`, efforts: thinking === 'yes' ? efforts : [] }]
      : []
  })
}

const modelReaders = new Map([
  ['codex', codexModels],
  ['opencode', () => openCodeModels('opencode')],
  ['opencode2', () => openCodeModels('opencode2')],
  ['antigravity', antigravityModels],
  ['pi', piModels]
])

export async function readAgentCatalog(locale: Locale = DEFAULT_LOCALE): Promise<AgentCatalogEntry[]> {
  const reply = JSON.parse(await cli('orca', ['agent', 'installed', '--environment', 'local', '--json'])) as {
    ok: boolean
    result?: { agents: Array<{ id: string; name: string }> }
  }
  if (!reply.ok || !reply.result) throw new Error(getMessages(locale).worker.agentCatalogError)
  return Promise.all(reply.result.agents.map(async ({ id, name }) => {
    const readModels = modelReaders.get(id)
    const models = readModels ? await readModels().catch(() => []) : []
    return { id, name, models }
  }))
}
