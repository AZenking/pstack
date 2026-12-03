# Pstack for Orca

[English](./README.md) | [简体中文](./README.zh-CN.md)

Companion Orca `trusted-worker` & sidebar panel plugin for [`orca-pstack`](~/.agents/skills/orca-pstack/SKILL.md). Manage role routing, reasoning budget tiers, per-repository verification rules, upstream release status, and local run checkpoints directly inside Orca.

## Features

- **Role & Reasoning Budget Manager**: Configure single-role routing (`feature_refactoring`, `bug_fix`, `perf_issue`, `hillclimb`, `judgment_and_prose`, `verification`, `swarm`) and multi-agent pools (`arena_candidates`, `arena_judge_pool`, `reviewers`) across `large` (Deep), `medium` (Balanced), and `small` (Light) budget tiers.
- **Local Agent & Model Discovery**: Automatically reads installed local agents and supported models/reasoning efforts from Orca and local CLIs (`codex`, `claude`, `opencode`, `opencode2`, `antigravity`, `pi`), with support for `@alias` bindings and custom model IDs.
- **Per-Repository Verification Rules**: Configure and save repository-scoped `command` and `pass_condition` rules under `~/.config/orca-pstack/projects/`.
- **Runs & Release Board**: Inspect pinned upstream release versions (`~/.local/share/orca-pstack/versions.json`), browse and filter local run checkpoints (`~/.local/state/orca-pstack/runs/`), and copy `$orca-pstack resume <run_id>` commands with one click.
- **Status Bar & Command Palette**: Live status bar indicator (`pstack · <sha> · <n> runs`) plus `Pstack: Refresh Status` and `Pstack: Check Installation` commands.
- **Internationalization (i18n)**: Defaults to **English**, with built-in one-click switching between English (`EN`) and Simplified Chinese (`中文`) persisted in plugin storage.

## Prerequisites

- **Orca** `>= 1.4.248`
- **orca-pstack** installed on the Orca host (provides `~/.local/share/orca-pstack/versions.json` and local playbooks/skills)

## Installation

### From Orca Plugin Directory / Catalog

1. Open **Orca → Settings → Plugins**.
2. Search for **Pstack** (or add the plugin catalog URL / Git repository URL).
3. Review the requested permissions and click **Install**.

### From a Git Repository (CLI)

```sh
orca plugin install https://github.com/AZenking/pstack.git
```

### Local Development

```sh
orca plugin dev load .
# or watch for live reloads:
orca plugin dev watch .
```

## Permissions & Capabilities

This plugin uses the `trusted-worker` execution profile to read and write local `orca-pstack` configuration files and query installed local agent CLIs. It does not send telemetry or collect user data.

| Capability | Purpose |
| --- | --- |
| `workspace:read` | Detect the active Git workspace/worktree to load and save per-repository verification rules. |
| `agent:launch` | Launch Pstack playbooks/skills into the focused Orca workspace. |
| `notifications:show` | Display installation check results and launch confirmations. |
| `storage:own` | Persist per-budget draft profiles and UI language preference (`en` / `zh`). |

## Managed Local Files

| Path | Purpose |
| --- | --- |
| `~/.config/orca-pstack/roles.json` | Active budget tier, single-role routes, and multi-agent pools. |
| `~/.config/orca-pstack/verified-models.json` | Verified `@alias` model mappings. |
| `~/.config/orca-pstack/projects/` | Per-repository verification command and pass condition rules. |
| `~/.local/share/orca-pstack/versions.json` | Pinned upstream release commit and installed playbooks/skills. |
| `~/.local/state/orca-pstack/runs/` | Local run checkpoints and recovery metadata. |

## Development & Publishing

Run the full Orca validation suite before publishing or cutting a release:

```sh
orca plugin validate . --json
orca plugin test . --json
orca plugin check . --json
```

To generate the catalog entry for `orca-catalog.json` from a committed Git `HEAD`:

```sh
orca plugin release-entry . --json
```

## License

[MIT](./LICENSE)
