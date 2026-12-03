# Pstack for Orca

[English](./README.md) | [简体中文](./README.zh-CN.md)

[`orca-pstack`](~/.agents/skills/orca-pstack/SKILL.md) 的 Orca 配套侧边栏插件（`trusted-worker` + 声明式组件面板）。支持在 Orca 中直接管理角色路由、推理预算档位、项目级验证规则、上游 Release 状态与本地运行断点。

## 核心功能

- **角色与推理预算配置**：按 `large`（深度）、`medium`（均衡）、`small`（轻量）三套独立预算档位，分别管理单角色路由（`feature_refactoring`、`bug_fix`、`perf_issue`、`hillclimb`、`judgment_and_prose`、`verification`、`swarm`）与多代理评审/竞技池（`arena_candidates`、`arena_judge_pool`、`reviewers`）。
- **本机 Agent 与模型自动发现**：自动读取 Orca 与本机 CLI（`codex`、`claude`、`opencode`、`opencode2`、`antigravity`、`pi`）的可用模型与思考等级，同时支持 `@别名` 绑定和手动输入模型 ID。
- **项目验证规则**：按 Git 仓库独立保存验证命令（`command`）与通过条件（`pass_condition`）到 `~/.config/orca-pstack/projects/`。
- **运行断点与 Release 面板**：查看 `~/.local/share/orca-pstack/versions.json` 锁定的上游版本，检索本地运行断点（`~/.local/state/orca-pstack/runs/`），并一键复制 `$orca-pstack resume <run_id>` 恢复命令。
- **状态栏与命令面板**：状态栏实时显示版本与断点数量，并提供 `Pstack: Refresh Status` 与 `Pstack: Check Installation` 命令。
- **内置国际化（i18n）**：默认英文界面，面板右上角支持一键切换中英文（`EN` / `中文`），语言偏好自动持久化并同步至状态栏与通知。

## 环境要求

- **Orca** `>= 1.4.248`
- 本机已安装 **orca-pstack**

## 安装方式

### 通过 Orca 插件库安装

1. 打开 **Orca → Settings → Plugins**。
2. 搜索 **Pstack**（或添加对应的插件目录 / Git 仓库地址）。
3. 确认插件权限后点击 **Install**。

### 通过 CLI 从 Git 仓库安装

```sh
orca plugin install https://github.com/AZenking/pstack.git
```

### 本地开发调试

```sh
orca plugin dev load .
# 或启用监听热重载：
orca plugin dev watch .
```

## 权限说明

本插件使用 `trusted-worker` 执行模式，仅用于读写本地 `orca-pstack` 配置文件与查询本机已安装的 Agent CLI，不包含任何遥测或数据上报。

| 权限 | 用途 |
| --- | --- |
| `workspace:read` | 读取当前聚焦的 Git 工作区路径，用于按仓库加载和保存项目验证规则。 |
| `agent:launch` | 在当前工作区启动 Pstack Playbook / Skill。 |
| `notifications:show` | 展示安装检查结果与启动确认通知。 |
| `storage:own` | 持久化各预算档位草稿与界面语言偏好（`en` / `zh`）。 |

## 开发与上架校验

发布前请运行以下校验命令，确保清单、单元测试与组件渲染检查全部通过：

```sh
orca plugin validate . --json
orca plugin test . --json
orca plugin check . --json
```

提交 Git 后，可生成上架 `orca-catalog.json` 所需的发布条目：

```sh
orca plugin release-entry . --json
```

## 许可证

[MIT](./LICENSE)
