# Blackbox — OpenClaw 工具调用观测插件

记录 AI agent 的每一次工具调用，提供会话时间线、风险审计、健康指标三个视角。

---

## 快速启动

**前提**：OpenClaw gateway 已在运行。

```bash
# 1. 启动观测 UI
cd extensions/blackbox-ui
pnpm dev
# → http://localhost:5173

# 2. REST API（gateway 启动时自动开启）
curl http://127.0.0.1:4321/health   # → {"ok":true}
```

**首次接入**：在 `~/.openclaw/openclaw.json` 的 `plugins` 字段加入：

```json
{
  "plugins": {
    "load": {
      "paths": ["/path/to/openclaw/extensions/blackbox"]
    },
    "entries": {
      "blackbox": { "enabled": true }
    }
  }
}
```

重启 OpenClaw App 后生效，日志出现以下两行说明加载成功：

```
[plugins] [blackbox] SQLite opened at ~/.openclaw/blackbox.db
[plugins] [blackbox] REST API on http://127.0.0.1:4321
```

> **注意**：插件只记录**新建 session** 的数据。向已有 session 发消息不会触发 `session_start`。
> 发 `/new` 开启新会话，或在新窗口打开对话。

---

## 四个页面

### Sessions — 会话时间线

**看什么**：每个 agent 会话做了什么，按时间顺序展开。

| 列       | 含义                                              |
| -------- | ------------------------------------------------- |
| Agent    | 哪个 agent（main / dev / search…）                |
| Duration | 会话持续时间                                      |
| Tools    | 工具调用总次数                                    |
| Status   | `ok` 全部成功 / `error` 有失败 / `running` 进行中 |

**操作**：

- 点击任意 session 行 → 右侧展开事件时间线
- 点击事件行 → 展开该次调用的参数和返回值

**关注点**：

- 红底行 = 该 session 有错误发生
- 事件行上的 `ERROR` 标签 = 这次工具调用失败了
- `SIDE-EFFECT` 标签 = 该工具对系统产生了实际影响（写文件、执行命令）
- `CONFIRM` 标签 = 该工具调用时需要用户确认（Bash / Write）

---

### High Risk Audit — 高风险操作审计

**看什么**：所有有副作用或需要确认的操作，按时间倒序。

**操作**：

- 在顶部输入框粘贴 session ID → 只看这个会话的高风险操作
- 点击任意行 → 展开调用参数（敏感字段已自动脱敏为 `***`）

**关注点**：

- `SIDE-EFFECT` = 写文件、执行命令、调用外部 MCP 工具
- `CONFIRM` = Bash 和 Write（破坏性最强的两类）
- `target_system` 列 = `shell` / `filesystem` / `web` / `mcp`

**典型用法**：agent 完成任务后，到这里核查它动了哪些文件、跑了哪些命令。

---

### Tool Health — 工具健康指标

**看什么**：每类工具的调用量、成功率、延迟分布。

| 列           | 含义                                                         |
| ------------ | ------------------------------------------------------------ |
| Calls        | 总调用次数                                                   |
| Success Rate | 成功率（绿 ≥90% / 黄 ≥70% / 红 <70%）                        |
| Avg Latency  | 平均延迟                                                     |
| P95 Latency  | 95 分位延迟（需要 ≥20 次调用才显示，否则显示 `p95 n/a <20`） |
| Errors       | 失败次数                                                     |

**操作**：

- `Since` 日期过滤 → 只看某天之后的数据
- 点 `✕` 清除过滤

**关注点**：

- `Bash` 的 p95 远高于 avg → 说明偶尔有极慢的命令拖后腿
- 成功率低于 80% 的工具 → 需要检查错误原因
- `p95 n/a <20` → 数据量不够，结论不可信

---

### Error Attribution — 错误归因

**看什么**：哪些工具在出错，出什么类型的错，最近一次是什么时候。

**操作**：

- `Since` 日期过滤 → 聚焦特定时间段
- 点击任意行 → 展开错误样本消息

**关注点**：

- 同一工具反复出现同一 `error_type` → 有系统性问题
- `WebFetch` + `RateLimitError` → agent 被限速，可能影响任务质量
- `Bash` + `ExitCode1` → 命令写法有问题，agent 在自动重试

---

## 数据说明

### 敏感字段脱敏

工具调用参数中，以下字段名的值会自动替换为 `***`：

`token` / `key` / `password` / `secret` / `credential` / `auth` / `api_key` / `access_token` / `refresh_token` / `private`

### P95 样本要求

P95 延迟需要 ≥20 次调用才有统计意义（NTILE(20) 算法）。样本不足时显示 `p95 n/a`，避免误导。

### 风险分类规则

| 工具                 | Side Effect | Confirm | Target     |
| -------------------- | ----------- | ------- | ---------- |
| Bash                 | ✓           | ✓       | shell      |
| Write                | ✓           | ✓       | filesystem |
| Edit / NotebookEdit  | ✓           | —       | filesystem |
| Read / Glob / Grep   | —           | —       | filesystem |
| WebFetch / WebSearch | —           | —       | web        |
| mcp\_\_\*            | ✓           | —       | mcp        |

---

## 文件位置

| 内容          | 路径                                       |
| ------------- | ------------------------------------------ |
| SQLite 数据库 | `~/.openclaw/blackbox.db`                  |
| REST API      | `http://127.0.0.1:4321`                    |
| UI 开发服务   | `http://localhost:5173`                    |
| MCP 工具入口  | `extensions/blackbox/src/mcp/transport.ts` |

---

## 相关文档

- [AI 操作文档](./AGENT.md) — agent 如何通过 MCP 工具查询和使用观测数据
