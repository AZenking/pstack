import {
  atom,
  Badge,
  Box,
  Button,
  Callout,
  Card,
  Code,
  CodeView,
  Collapsible,
  EmptyState,
  Heading,
  IconButton,
  Input,
  KeyValue,
  plugin,
  Progress,
  read,
  RelativeTime,
  Row,
  Select,
  Separator,
  set,
  Skeleton,
  Stack,
  Tab,
  Table,
  Tabs,
  Text,
  update,
  type PanelContext,
  type TableColumn,
  type TableRow,
  type TableSort
} from 'orca'
import {
  buildAgentSelectOptions,
  buildEffortSelectOptions,
  buildModelSelectOptions,
  computeRunProgress,
  defaultRolesForBudget,
  draftToRoleTarget,
  getBudgetList,
  getBudgetMeta,
  getDefaultEffortForRole,
  getPhaseTone,
  getPoolRoleFields,
  getSingleRoleFields,
  repoBasename,
  roleTargetToDraft,
  type EffortSelection,
  type PoolRoleKey,
  type RoleDraft,
  type SingleRoleKey
} from './panel-meta'
import { DEFAULT_LOCALE, getMessages, normalizeLocale, type Locale } from './i18n'
import { buildResumeCommand } from './protocol'
import type {
  AgentCatalogEntry,
  CliModel,
  PstackOverview,
  PstackRoles,
  ReasoningBudget,
  RunCheckpointSummary,
  VerifiedModelEntry
} from './protocol'

interface RolesFormDraft {
  budget: ReasoningBudget
  single: Record<SingleRoleKey, RoleDraft>
  pools: Record<PoolRoleKey, RoleDraft[]>
}

type BudgetProfileMap = Partial<Record<ReasoningBudget, PstackRoles>>

function rolesToFormDraft(roles: PstackRoles): RolesFormDraft {
  return {
    budget: roles.budget,
    single: {
      feature_refactoring: roleTargetToDraft(roles.feature_refactoring),
      bug_fix: roleTargetToDraft(roles.bug_fix),
      perf_issue: roleTargetToDraft(roles.perf_issue),
      hillclimb: roleTargetToDraft(roles.hillclimb),
      judgment_and_prose: roleTargetToDraft(roles.judgment_and_prose),
      verification: roleTargetToDraft(roles.verification),
      swarm: roleTargetToDraft(roles.swarm)
    },
    pools: {
      arena_candidates: roles.arena_candidates.map(roleTargetToDraft),
      arena_judge_pool: roles.arena_judge_pool.map(roleTargetToDraft),
      reviewers: roles.reviewers.map(roleTargetToDraft)
    }
  }
}

function formDraftToRoles(draft: RolesFormDraft): PstackRoles {
  return {
    budget: draft.budget,
    feature_refactoring: draftToRoleTarget(draft.single.feature_refactoring),
    bug_fix: draftToRoleTarget(draft.single.bug_fix),
    perf_issue: draftToRoleTarget(draft.single.perf_issue),
    hillclimb: draftToRoleTarget(draft.single.hillclimb),
    judgment_and_prose: draftToRoleTarget(draft.single.judgment_and_prose),
    verification: draftToRoleTarget(draft.single.verification),
    swarm: draftToRoleTarget(draft.single.swarm),
    arena_candidates: draft.pools.arena_candidates.map(draftToRoleTarget),
    arena_judge_pool: draft.pools.arena_judge_pool.map(draftToRoleTarget),
    reviewers: draft.pools.reviewers.map(draftToRoleTarget)
  }
}

const overviewAtom = atom<PstackOverview | null>(null)
const loadingAtom = atom(true)
const showingRunsAtom = atom(false)
const localeAtom = atom<Locale>('pstack-locale', DEFAULT_LOCALE, { persist: 'plugin' })
const noticeAtom = atom<{
  tone: 'success' | 'danger' | 'neutral' | 'warning'
  title: string
  text: string
} | null>(null)

function currentLocale(): Locale {
  return normalizeLocale(read(localeAtom))
}

function toggleLocale(): void {
  const next: Locale = currentLocale() === 'en' ? 'zh' : 'en'
  set(localeAtom, next)
  void plugin.request('pstack.locale.set', { locale: next }).catch(() => {})
}

// Roles & per-budget tab profiles
const rolesDraftAtom = atom<RolesFormDraft>(rolesToFormDraft(defaultRolesForBudget('large')))
const budgetProfilesAtom = atom<BudgetProfileMap>('pstack-budget-profiles', {}, { persist: 'plugin' })
const savingRolesAtom = atom(false)

// Pool "add member" inline drafts
const poolAddDraftsAtom = atom<Record<PoolRoleKey, RoleDraft>>({
  arena_candidates: { agent: 'codex', model: '', effort: 'default' },
  arena_judge_pool: { agent: 'antigravity', model: '', effort: 'default' },
  reviewers: { agent: 'antigravity', model: '', effort: 'default' }
})

// Project verification form drafts
const projectCmdAtom = atom('')
const projectPassAtom = atom('')
const savingProjectAtom = atom(false)

// Runs filter & selection state
const runQueryAtom = atom('')
const selectedRunIdAtom = atom<string | null>(null)
const runSortAtom = atom<TableSort>({ column: 'updatedAt', direction: 'desc' })

function HelpIcon({ tip }: { tip: string }) {
  const m = getMessages(currentLocale()).panel
  return (
    <IconButton
      icon="info"
      label={m.showHelp}
      tooltip={tip}
      variant="ghost"
      tone="neutral"
      size="xs"
    />
  )
}

function SectionHeader({
  title,
  tip,
  right
}: {
  title: string
  tip: string
  right?: ReturnType<typeof Badge> | null
}) {
  return (
    <Row justify="between" align="center" gap="sm">
      <Row gap="xs" align="center">
        <Heading level={3}>{title}</Heading>
        <HelpIcon tip={tip} />
      </Row>
      {right ?? null}
    </Row>
  )
}

function updateSingleRoleDraft(key: SingleRoleKey, patch: Partial<RoleDraft>): void {
  update(rolesDraftAtom, (prev) => {
    const nextRole: RoleDraft = { ...prev.single[key], ...patch }
    if (patch.agent !== undefined && patch.agent !== prev.single[key].agent) {
      nextRole.model = ''
      nextRole.customModel = false
      nextRole.effort = 'default'
    }
    return {
      ...prev,
      single: { ...prev.single, [key]: nextRole }
    }
  })
}

function removePoolMember(key: PoolRoleKey, index: number): void {
  update(rolesDraftAtom, (prev) => ({
    ...prev,
    pools: {
      ...prev.pools,
      [key]: prev.pools[key].filter((_, idx) => idx !== index)
    }
  }))
}

function addPoolMember(key: PoolRoleKey): void {
  const member = read(poolAddDraftsAtom)[key]
  if (!member.agent.trim()) return
  update(rolesDraftAtom, (prev) => ({
    ...prev,
    pools: {
      ...prev.pools,
      [key]: [...prev.pools[key], { ...member }]
    }
  }))
  update(poolAddDraftsAtom, (prev) => ({
    ...prev,
    [key]: { ...prev[key], model: '', effort: 'default', customModel: false }
  }))
}

function updatePoolAddDraft(key: PoolRoleKey, patch: Partial<RoleDraft>): void {
  update(poolAddDraftsAtom, (prev) => {
    const next: RoleDraft = { ...prev[key], ...patch }
    if (patch.agent !== undefined && patch.agent !== prev[key].agent) {
      next.model = ''
      next.customModel = false
      next.effort = 'default'
    }
    return { ...prev, [key]: next }
  })
}

function handleSwitchBudgetTab(nextBudget: ReasoningBudget): void {
  const currentDraft = read(rolesDraftAtom)
  if (currentDraft.budget === nextBudget) return
  const currentRoles = formDraftToRoles(currentDraft)
  const storedProfiles: BudgetProfileMap = {
    ...read(budgetProfilesAtom),
    [currentDraft.budget]: currentRoles
  }
  set(budgetProfilesAtom, storedProfiles)
  const nextProfile = storedProfiles[nextBudget] ?? defaultRolesForBudget(nextBudget)
  set(rolesDraftAtom, rolesToFormDraft({ ...nextProfile, budget: nextBudget }))
}

function isRolesDirty(saved: PstackRoles): boolean {
  const draft = formDraftToRoles(read(rolesDraftAtom))
  return JSON.stringify(draft) !== JSON.stringify(formDraftToRoles(rolesToFormDraft(saved)))
}

function applyOverview(data: PstackOverview, preserveRoleDraft = false): void {
  const previous = read(overviewAtom)
  const rolesChanged = JSON.stringify(previous?.roles) !== JSON.stringify(data.roles)
  set(overviewAtom, preserveRoleDraft ? { ...data, agentCatalog: previous?.agentCatalog } : data)
  set(loadingAtom, false)
  if (!preserveRoleDraft || rolesChanged) {
    update(budgetProfilesAtom, (prev) => ({
      ...prev,
      [data.roles.budget]: data.roles
    }))
    set(rolesDraftAtom, rolesToFormDraft(data.roles))
  }
  set(projectCmdAtom, data.projectConfig?.command ?? '')
  set(projectPassAtom, data.projectConfig?.pass_condition ?? '')
  const currentSelectedRun = read(selectedRunIdAtom)
  if (!currentSelectedRun || !data.runs.some((r) => r.runId === currentSelectedRun)) {
    set(selectedRunIdAtom, data.runs[0]?.runId ?? null)
  }
}

async function refresh(): Promise<void> {
  set(loadingAtom, true)
  try {
    const data = await plugin.request('pstack.overview')
    applyOverview(data)
  } catch (err) {
    const n = getMessages(currentLocale()).panel.notices
    set(loadingAtom, false)
    set(noticeAtom, {
      tone: 'danger',
      title: n.loadFailed,
      text: err instanceof Error ? err.message : String(err)
    })
  }
}

async function handleSaveRoles(): Promise<void> {
  set(savingRolesAtom, true)
  set(noticeAtom, null)
  const n = getMessages(currentLocale()).panel.notices
  try {
    const roles = formDraftToRoles(read(rolesDraftAtom))
    await plugin.request('pstack.roles.save', { roles })
    update(budgetProfilesAtom, (prev) => ({
      ...prev,
      [roles.budget]: roles
    }))
    set(noticeAtom, {
      tone: 'success',
      title: n.rolesSavedTitle(roles.budget),
      text: n.rolesSavedText
    })
  } catch (err) {
    set(noticeAtom, {
      tone: 'danger',
      title: n.rolesSaveFailed,
      text: err instanceof Error ? err.message : String(err)
    })
  } finally {
    set(savingRolesAtom, false)
  }
}

async function handleSaveProject(): Promise<void> {
  set(savingProjectAtom, true)
  set(noticeAtom, null)
  const n = getMessages(currentLocale()).panel.notices
  try {
    await plugin.request('pstack.project.save', {
      command: read(projectCmdAtom),
      pass_condition: read(projectPassAtom)
    })
    set(noticeAtom, {
      tone: 'success',
      title: n.projectSavedTitle,
      text: n.projectSavedText
    })
  } catch (err) {
    set(noticeAtom, {
      tone: 'danger',
      title: n.projectSaveFailed,
      text: err instanceof Error ? err.message : String(err)
    })
  } finally {
    set(savingProjectAtom, false)
  }
}

async function handleCopyResumeCommand(runId: string): Promise<void> {
  const n = getMessages(currentLocale()).panel.notices
  try {
    await plugin.request('pstack.runs.copyResume', { runId })
    set(noticeAtom, {
      tone: 'success',
      title: n.resumeCopiedTitle,
      text: n.resumeCopiedText
    })
  } catch (err) {
    set(noticeAtom, {
      tone: 'danger',
      title: n.resumeCopyFailed,
      text: err instanceof Error ? err.message : String(err)
    })
  }
}

export function setup(ctx: PanelContext): void {
  ctx.subscriptions.push(plugin.on('pstack.updated', (data) => applyOverview(data, true)))
  void refresh()
}

function resolveAliasModel(
  agent: string,
  verifiedModels: Record<string, VerifiedModelEntry>
): string | null {
  if (!agent.startsWith('@')) return null
  const alias = agent.slice(1)
  return verifiedModels[alias]?.model ?? null
}

function RoleModelField({
  roleLabel,
  draft,
  models,
  verifiedModels,
  locale,
  onChange
}: {
  roleLabel: string
  draft: RoleDraft
  models: CliModel[]
  verifiedModels: Record<string, VerifiedModelEntry>
  locale: Locale
  onChange: (patch: Partial<RoleDraft>) => void
}) {
  const f = getMessages(locale).panel.fields
  const options = buildModelSelectOptions(models, locale)
  const modelValue = draft.model ? `model:${draft.model}` : 'default'
  const custom = draft.customModel ?? !options.some((option) => option.value === modelValue)
  const isAlias = draft.agent.startsWith('@')
  const isSpecial = draft.agent === 'inherit-parent' || draft.agent === 'auto'
  const fieldLabel = f.modelFieldLabel(roleLabel)

  return (
    <Box width={180} grow gap="xs">
      <Text size="xs" muted>{f.model}</Text>
      {isAlias || isSpecial ? (
        <Input
          label={fieldLabel}
          labelHidden
          value={isAlias ? (resolveAliasModel(draft.agent, verifiedModels) ?? f.aliasNotFound) : f.routedByAgent}
          disabled
        />
      ) : (
        <Select
          label={fieldLabel}
          labelHidden
          value={custom ? 'custom' : modelValue}
          options={options}
          onChange={(value) => onChange({
            customModel: value === 'custom',
            model: value.startsWith('model:') ? value.slice('model:'.length) : ''
          })}
        />
      )}
      {custom && !isAlias && !isSpecial ? (
        <Input
          label={f.modelIdLabel(roleLabel)}
          labelHidden
          value={draft.model}
          placeholder={f.enterModelId}
          onChange={(model) => onChange({ model, customModel: true })}
        />
      ) : null}
    </Box>
  )
}

function RoleRouteFields({
  label,
  draft,
  catalog,
  verifiedModels,
  allowSpecial,
  defaultEffort,
  locale,
  onChange
}: {
  label: string
  draft: RoleDraft
  catalog: AgentCatalogEntry[]
  verifiedModels: Record<string, VerifiedModelEntry>
  allowSpecial: boolean
  defaultEffort: ReturnType<typeof getDefaultEffortForRole>
  locale: Locale
  onChange: (patch: Partial<RoleDraft>) => void
}) {
  const f = getMessages(locale).panel.fields
  const alias = draft.agent.startsWith('@') ? verifiedModels[draft.agent.slice(1)] : undefined
  const models = catalog.find((agent) => agent.id === (alias?.agent ?? draft.agent))?.models ?? []
  const efforts = models.find(({ id }) => id === (alias?.model ?? draft.model))?.efforts ?? []
  const effortOptions = buildEffortSelectOptions(defaultEffort, efforts, draft.effort, locale)
  return (
    <Box direction="row" gap="sm" wrap>
      <Box width={140} grow gap="xs">
        <Text size="xs" muted>{f.agent}</Text>
        <Select
          label={f.agentFieldLabel(label)}
          labelHidden
          value={draft.agent}
          options={buildAgentSelectOptions(catalog, verifiedModels, draft.agent, allowSpecial, locale)}
          onChange={(agent) => onChange({ agent })}
        />
      </Box>
      <RoleModelField
        roleLabel={label}
        draft={draft}
        models={models}
        verifiedModels={verifiedModels}
        locale={locale}
        onChange={(patch) => onChange({
          ...patch,
          effort: patch.model === draft.model ||
            models.find(({ id }) => id === patch.model)?.efforts?.includes(draft.effort)
            ? draft.effort : 'default'
        })}
      />
      <Box width={140} grow gap="xs">
        <Text size="xs" muted>{f.effort}</Text>
        <Select
          label={f.effortFieldLabel(label)}
          labelHidden
          value={draft.effort}
          options={effortOptions}
          disabled={effortOptions.length === 1}
          onChange={(effort) => onChange({ effort: effort as EffortSelection })}
        />
      </Box>
    </Box>
  )
}

function SingleRoleEditor({
  fieldKey,
  label,
  hint,
  tier,
  budget,
  draft,
  catalog,
  verifiedModels,
  locale
}: {
  fieldKey: SingleRoleKey
  label: string
  hint: string
  tier: 'deep' | 'routine'
  budget: ReasoningBudget
  draft: RoleDraft
  catalog: AgentCatalogEntry[]
  verifiedModels: Record<string, VerifiedModelEntry>
  locale: Locale
}) {
  const f = getMessages(locale).panel.fields
  return (
    <Box border radius="sm" padding="sm" gap="sm">
      <Row justify="between" align="center" gap="xs" wrap>
        <Row gap="xs" align="center" wrap>
          <Text size="sm" weight="semibold">{label}</Text>
          <Code>{hint}</Code>
        </Row>
        <Text size="xs" muted>{tier === 'deep' ? f.tierDeep : f.tierRoutine}</Text>
      </Row>
      <RoleRouteFields
        label={label}
        draft={draft}
        catalog={catalog}
        verifiedModels={verifiedModels}
        allowSpecial
        defaultEffort={getDefaultEffortForRole(budget, tier)}
        locale={locale}
        onChange={(patch) => updateSingleRoleDraft(fieldKey, patch)}
      />
    </Box>
  )
}

function PoolRoleEditor({
  poolKey,
  label,
  hint,
  allowSpecial,
  budget,
  members,
  addDraft,
  catalog,
  verifiedModels,
  locale
}: {
  poolKey: PoolRoleKey
  label: string
  hint: string
  allowSpecial: boolean
  budget: ReasoningBudget
  members: RoleDraft[]
  addDraft: RoleDraft
  catalog: AgentCatalogEntry[]
  verifiedModels: Record<string, VerifiedModelEntry>
  locale: Locale
}) {
  const p = getMessages(locale).panel.pool
  const defaultEffort = getDefaultEffortForRole(budget, 'routine')
  return (
    <Box background="muted" radius="md" padding="sm" gap="sm">
      <Row justify="between" align="center" gap="xs">
        <Row gap="xs" align="center">
          <Text size="sm" weight="medium">
            {label}
          </Text>
          <Code>{hint}</Code>
        </Row>
        <Badge tone="neutral">{p.memberCount(members.length)}</Badge>
      </Row>

      {members.length === 0 ? (
        <Text size="xs" muted>
          {p.empty}
        </Text>
      ) : (
        <Stack gap="xs">
          {members.map((member, idx) => {
            const boundModel = resolveAliasModel(member.agent, verifiedModels)
            const displayModel = member.model || boundModel
            return (
              <Box
                key={`${poolKey}-${idx}-${member.agent}-${member.model}-${member.effort}`}
                background="card"
                border
                radius="sm"
                paddingX="sm"
                paddingY="xs"
                direction="row"
                justify="between"
                align="center"
                gap="sm"
              >
                <Row gap="xs" align="center" wrap>
                  <Badge tone={member.agent.startsWith('@') ? 'accent' : 'neutral'}>
                    {member.agent}
                  </Badge>
                  {displayModel ? <Code>{displayModel}</Code> : null}
                  <Badge tone="neutral">
                    {member.effort !== 'default'
                      ? p.effortBadge(member.effort)
                      : p.defaultEffortBadge(defaultEffort)}
                  </Badge>
                </Row>
                <IconButton
                  icon="delete"
                  label={p.removeMember(member.agent)}
                  variant="ghost"
                  tone="danger"
                  size="xs"
                  onPress={() => removePoolMember(poolKey, idx)}
                />
              </Box>
            )
          })}
        </Stack>
      )}

      <Separator />

      <RoleRouteFields
        label={p.addLabel(label)}
        draft={addDraft}
        catalog={catalog}
        verifiedModels={verifiedModels}
        allowSpecial={allowSpecial}
        defaultEffort={defaultEffort}
        locale={locale}
        onChange={(patch) => updatePoolAddDraft(poolKey, patch)}
      />
      <Row justify="end">
        <Button
          variant="outline"
          size="xs"
          icon="add"
          onPress={() => addPoolMember(poolKey)}
        >
          {p.addButton(label)}
        </Button>
      </Row>
    </Box>
  )
}

function BudgetProfileContent({
  budget,
  data,
  locale
}: {
  budget: ReasoningBudget
  data: PstackOverview
  locale: Locale
}) {
  const b = getMessages(locale).panel.budget
  const draft = read(rolesDraftAtom)
  const poolAddDrafts = read(poolAddDraftsAtom)
  const budgetMeta = getBudgetMeta(budget, locale)
  const isSavedActiveBudget = data.roles.budget === budget
  const dirty = isRolesDirty(data.roles)
  const draftRoles = formDraftToRoles(draft)
  const singleRoleFields = getSingleRoleFields(locale)
  const poolRoleFields = getPoolRoleFields(locale)

  return (
    <Stack gap="md">
      <Box
        background="muted"
        border
        radius="sm"
        paddingX="sm"
        paddingY="xs"
        direction="row"
        justify="between"
        align="center"
        gap="sm"
        wrap
      >
        <Row gap="xs" align="center" wrap>
          <Badge tone={isSavedActiveBudget ? 'success' : 'neutral'}>
            {isSavedActiveBudget ? b.activeBadge : b.saveToActivateBadge}
          </Badge>
          <Text size="xs" muted>
            {budgetMeta.summary}
          </Text>
        </Row>
        <HelpIcon tip={b.tabHelpTip} />
      </Box>

      <Row justify="between" align="center" gap="xs" wrap>
        <Row gap="xs" wrap>
          <Button
            variant="ghost"
            size="sm"
            onPress={() => set(rolesDraftAtom, rolesToFormDraft(defaultRolesForBudget(budget)))}
          >
            {b.resetDefault}
          </Button>
          {dirty ? (
            <Button
              variant="outline"
              size="sm"
              onPress={() => set(rolesDraftAtom, rolesToFormDraft(data.roles))}
            >
              {b.discardChanges}
            </Button>
          ) : null}
        </Row>
        <Button
          tone="accent"
          size="sm"
          icon="check"
          disabled={!dirty || read(savingRolesAtom)}
          onPress={handleSaveRoles}
        >
          {read(savingRolesAtom) ? b.saving : b.saveProfile(budget)}
        </Button>
      </Row>

      <Row gap="xs" align="center">
        <Text size="xs" weight="semibold" muted>
          {b.singleRolesHeading}
        </Text>
        <HelpIcon tip={b.singleRolesHelpTip} />
      </Row>

      <Stack gap="sm">
        {singleRoleFields.map((field) => (
          <SingleRoleEditor
            key={field.key}
            fieldKey={field.key}
            label={field.label}
            hint={field.hint}
            tier={field.tier}
            budget={budget}
            draft={draft.single[field.key]}
            catalog={data.agentCatalog ?? []}
            verifiedModels={data.verifiedModels}
            locale={locale}
          />
        ))}
      </Stack>

      <Separator />

      <Row gap="xs" align="center">
        <Text size="xs" weight="semibold" muted>
          {b.poolsHeading}
        </Text>
        <HelpIcon tip={b.poolsHelpTip} />
      </Row>

      <Stack gap="sm">
        {poolRoleFields.map((field) => (
          <PoolRoleEditor
            key={field.key}
            poolKey={field.key}
            label={field.label}
            hint={field.hint}
            allowSpecial={field.allowSpecial}
            budget={budget}
            members={draft.pools[field.key]}
            addDraft={poolAddDrafts[field.key]}
            catalog={data.agentCatalog ?? []}
            verifiedModels={data.verifiedModels}
            locale={locale}
          />
        ))}
      </Stack>

      <Collapsible title={b.previewTitle}>
        <CodeView
          code={JSON.stringify(draftRoles, null, 2)}
          language="json"
          label={b.previewLabel}
          maxHeight="sm"
        />
      </Collapsible>
    </Stack>
  )
}

function ConfigView({ data, locale }: { data: PstackOverview; locale: Locale }) {
  const c = getMessages(locale).panel.config
  const b = getMessages(locale).panel.budget
  const draft = read(rolesDraftAtom)
  const dirty = isRolesDirty(data.roles)
  const budgetList = getBudgetList(locale)

  return (
    <Stack gap="md">
      <Box background="card" border radius="md" padding="sm">
        <Stack gap="md">
          <SectionHeader
            title={c.title}
            tip={c.helpTip}
            right={
              <Badge tone={dirty ? 'warning' : 'success'}>
                {dirty ? c.unsaved : c.synced}
              </Badge>
            }
          />

          {!data.agentCatalog?.length ? (
            <Text size="xs" muted>{c.noAgentsFound}</Text>
          ) : null}

          <Tabs
            label={c.budgetTabsLabel}
            value={draft.budget}
            onChange={(v) => handleSwitchBudgetTab(v as ReasoningBudget)}
          >
            {budgetList.map((item) => (
              <Tab key={item.value} value={item.value} label={item.tabLabel} icon={item.icon}>
                <BudgetProfileContent budget={item.value} data={data} locale={locale} />
              </Tab>
            ))}
          </Tabs>
        </Stack>
      </Box>

      <Collapsible title={c.projectRulesTitle(Boolean(data.projectConfig?.configured))}>
        <Stack gap="md">
          <Text size="xs" muted>
            {c.projectRulesNote}
          </Text>
          <KeyValue
            label={c.projectInfoLabel}
            items={[
              {
                label: c.gitWorktree,
                value: data.projectConfig?.worktree ?? c.notDetected,
                code: true
              }
            ]}
          />

          <Input
            label={c.commandLabel}
            placeholder={c.commandPlaceholder}
            value={read(projectCmdAtom)}
            onChange={(v) => set(projectCmdAtom, v)}
          />
          <Input
            label={c.passConditionLabel}
            placeholder={c.passConditionPlaceholder}
            value={read(projectPassAtom)}
            onChange={(v) => set(projectPassAtom, v)}
            onSubmit={handleSaveProject}
          />
          <Row justify="end">
            <Button
              tone="accent"
              size="sm"
              icon="check"
              disabled={read(savingProjectAtom) || !data.activeWorkspace?.path}
              onPress={handleSaveProject}
            >
              {read(savingProjectAtom) ? b.saving : c.saveProjectRules}
            </Button>
          </Row>
        </Stack>
      </Collapsible>
    </Stack>
  )
}

function getRunColumns(locale: Locale): TableColumn[] {
  const cols = getMessages(locale).panel.runs.columns
  return [
    { key: 'runId', label: cols.runId, width: 'auto', minWidth: 'sm', sortable: true },
    { key: 'route', label: cols.route, width: 'sm', sortable: true },
    { key: 'phase', label: cols.phase, width: 'sm', sortable: true },
    { key: 'progress', label: cols.progress, width: 'xs', align: 'end', hideBelow: 'sm' },
    { key: 'updatedAt', label: cols.updatedAt, width: 'sm', align: 'end', sortable: true }
  ]
}

function RunsView({ data, locale }: { data: PstackOverview; locale: Locale }) {
  const r = getMessages(locale).panel.runs
  const { installation, runs } = data
  const query = read(runQueryAtom).trim().toLowerCase()
  const sort = read(runSortAtom)
  const selectedRunId = read(selectedRunIdAtom)

  const filteredRuns = runs.filter((run) => {
    if (!query) return true
    return (
      run.runId.toLowerCase().includes(query) ||
      run.route.toLowerCase().includes(query) ||
      run.phase.toLowerCase().includes(query) ||
      run.repository.toLowerCase().includes(query) ||
      run.passPredicate.toLowerCase().includes(query)
    )
  })

  const sortedRuns = [...filteredRuns].sort((a, b) => {
    const dir = sort.direction === 'asc' ? 1 : -1
    switch (sort.column) {
      case 'runId':
        return a.runId.localeCompare(b.runId) * dir
      case 'route':
        return a.route.localeCompare(b.route) * dir
      case 'phase':
        return a.phase.localeCompare(b.phase) * dir
      case 'updatedAt':
      default:
        return (a.updatedAt - b.updatedAt) * dir
    }
  })

  const selectedRun =
    sortedRuns.find((run) => run.runId === selectedRunId) ?? sortedRuns[0] ?? null

  const tableRows: TableRow[] = sortedRuns.map((run) => ({
    key: run.runId,
    cells: {
      runId: run.runId,
      route: run.route,
      phase: run.phase,
      progress: `${run.consumedCount}/${run.dispatchCount}`,
      updatedAt: { type: 'relative', at: run.updatedAt, format: 'short' }
    }
  }))

  const completedCount = runs.filter((run) => getPhaseTone(run.phase) === 'success').length

  return (
    <Stack gap="md">
      <Card>
        <Stack gap="sm">
          <SectionHeader
            title={r.releaseTitle}
            tip={r.releaseHelpTip}
            right={
              <Badge tone={installation.installed ? 'success' : 'warning'}>
                {installation.installed ? r.installed : r.notInstalled}
              </Badge>
            }
          />
          <KeyValue
            label={r.releaseStatusLabel}
            items={[
              {
                label: r.currentCommit,
                value: installation.commit ? installation.commit.slice(0, 12) : '-',
                code: true
              },
              ...(installation.previous
                ? [
                    {
                      label: r.previousVersion,
                      value: installation.previous.slice(0, 12),
                      code: true
                    }
                  ]
                : []),
              {
                label: r.playbookRoutes,
                value: r.playbookRoutesValue(installation.local.length, installation.deferred.length)
              },
              {
                label: r.standaloneSkills,
                value: r.standaloneSkillsValue(installation.skills.length)
              }
            ]}
          />
          {installation.error ? (
            <Callout tone="danger" title={r.installErrorTitle} icon="error">
              {installation.error}
            </Callout>
          ) : null}
        </Stack>
      </Card>

      <Card>
        <Stack gap="sm">
          <SectionHeader
            title={r.checkpointsTitle(runs.length)}
            tip={r.checkpointsHelpTip}
            right={<Badge tone="success">{r.passedCount(completedCount)}</Badge>}
          />

          {runs.length > 0 ? (
            <Input
              label={r.filterLabel}
              labelHidden
              type="search"
              placeholder={r.filterPlaceholder}
              value={read(runQueryAtom)}
              onChange={(v) => set(runQueryAtom, v)}
            />
          ) : null}

          {runs.length === 0 ? (
            <EmptyState title={r.emptyCheckpoints} icon="activity" />
          ) : sortedRuns.length === 0 ? (
            <EmptyState title={r.noMatchingRuns} icon="search">
              <Button variant="outline" size="xs" onPress={() => set(runQueryAtom, '')}>
                {r.clearFilter}
              </Button>
            </EmptyState>
          ) : (
            <Table
              label={r.checkpointsTableLabel}
              columns={getRunColumns(locale)}
              rows={tableRows}
              sort={sort}
              selectionMode="single"
              selected={selectedRun ? [selectedRun.runId] : []}
              maxHeight="md"
              onSortChange={(nextSort) => set(runSortAtom, nextSort)}
              onSelectionChange={({ keys }) => set(selectedRunIdAtom, keys[0] ?? null)}
              onRowAction={({ key }) => set(selectedRunIdAtom, key)}
            />
          )}
        </Stack>
      </Card>

      {selectedRun ? (
        <Card title={r.detailTitle(selectedRun.runId)}>
          <Stack gap="sm">
            <Row justify="between" align="center" gap="xs" wrap>
              <Row gap="xs" align="center">
                <Badge tone="accent">{selectedRun.route}</Badge>
                <Badge tone={getPhaseTone(selectedRun.phase)}>{selectedRun.phase}</Badge>
                <Badge tone="neutral">{`rev ${selectedRun.revision}`}</Badge>
              </Row>
              <Text size="xs" muted>
                <RelativeTime at={selectedRun.updatedAt} />
              </Text>
            </Row>

            {selectedRun.dispatchCount > 0 ? (
              <Progress
                label={r.subtaskProgress(selectedRun.consumedCount, selectedRun.dispatchCount)}
                value={computeRunProgress(selectedRun.consumedCount, selectedRun.dispatchCount)}
              />
            ) : null}

            <KeyValue
              label={r.metadataLabel}
              items={[
                { label: r.repository, value: repoBasename(selectedRun.repository), code: true },
                { label: r.baseCommit, value: selectedRun.base || '-', code: true },
                {
                  label: r.dispatchedCompleted,
                  value: `${selectedRun.consumedCount} / ${selectedRun.dispatchCount}`
                },
                ...(selectedRun.passPredicate
                  ? [{ label: r.passCondition, value: selectedRun.passPredicate }]
                  : [])
              ]}
            />

            <Stack gap="xs">
              <CodeView
                label={r.resumeCommandLabel}
                code={buildResumeCommand(selectedRun.runId)}
                wrap
              />
              <Row justify="end">
                <Button
                  variant="outline"
                  size="sm"
                  icon="copy"
                  onPress={() => handleCopyResumeCommand(selectedRun.runId)}
                >
                  {r.copyResumeCommand}
                </Button>
              </Row>
            </Stack>
          </Stack>
        </Card>
      ) : null}
    </Stack>
  )
}

export default function Panel() {
  const locale = currentLocale()
  const m = getMessages(locale)
  const data = read(overviewAtom)
  const loading = read(loadingAtom)
  const notice = read(noticeAtom)
  const showingRuns = read(showingRunsAtom)

  return (
    <Stack gap="md">
      <Row justify="between" align="center" gap="xs">
        <Row gap="xs" align="center" wrap>
          <Heading level={2}>Pstack</Heading>
          <Badge tone={data?.installation.installed ? 'success' : 'warning'}>
            {data?.installation.commit ? data.installation.commit.slice(0, 8) : m.panel.notInstalled}
          </Badge>
          {data?.roles.budget ? <Badge tone="neutral">{data.roles.budget}</Badge> : null}
        </Row>
        <Row gap="xs" align="center">
          <Button
            variant="ghost"
            size="xs"
            icon="globe"
            onPress={toggleLocale}
          >
            {m.locale.switchLabel}
          </Button>
          <IconButton
            icon={showingRuns ? 'settings' : 'activity'}
            label={showingRuns ? m.panel.backToConfig : m.panel.runsButton}
            variant="ghost"
            size="sm"
            disabled={!data}
            onPress={() => set(showingRunsAtom, !showingRuns)}
          />
          <IconButton
            icon="refresh"
            label={m.panel.refreshStatus}
            variant="ghost"
            size="sm"
            disabled={loading}
            onPress={refresh}
          />
        </Row>
      </Row>

      {notice ? (
        <Callout
          tone={notice.tone}
          title={notice.title}
          icon={
            notice.tone === 'success'
              ? 'check'
              : notice.tone === 'danger'
                ? 'error'
                : notice.tone === 'warning'
                  ? 'warning'
                  : 'info'
          }
        >
          <Row justify="between" align="center" gap="xs">
            <Text size="xs">{notice.text}</Text>
            <IconButton
              icon="close"
              label={m.panel.closeNotice}
              variant="ghost"
              size="xs"
              onPress={() => set(noticeAtom, null)}
            />
          </Row>
        </Callout>
      ) : null}

      {data ? (
        showingRuns ? <RunsView data={data} locale={locale} /> : <ConfigView data={data} locale={locale} />
      ) : (
        <Skeleton shape="text" lines={3} label={m.panel.loadingRoles} />
      )}
    </Stack>
  )
}
