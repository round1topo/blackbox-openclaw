# Blackbox — AI Agent 操作手册

本文档供 AI agent 使用。Blackbox 通过 MCP 协议暴露 6 个工具，可在任务执行后查询工具调用记录，用于自我审计、错误溯源和闭环验证。

---

## 快速开始（推荐流程）

如果你不知道自己的 session_id，先调用：

```
1. get_my_session_id()          → 获取当前会话 ID
2. verify_my_session()          → 一键获取完整审计报告（无需参数）
```

两步就能完成完整的自我审计，不需要手动拼接多个工具。

---

## MCP 工具一览

| 工具                   | 作用                                             | 关键参数                                        |
| ---------------------- | ------------------------------------------------ | ----------------------------------------------- |
| `get_my_session_id`    | 返回最近一次会话的 ID（无需参数）                | 无                                              |
| `verify_my_session`    | 一键审计会话，返回结构化 pass/fail 报告          | `session_id`（可选，默认最近会话）              |
| `get_session_timeline` | 获取某会话的所有工具调用事件，按时间排序         | `session_id`（必填）, `limit`（默认 500）        |
| `list_risky_actions`   | 列出有副作用或需确认的高风险操作                 | `session_id`（可选）, `limit`（默认 200）        |
| `get_tool_health`      | 聚合每类工具的调用量、成功率、延迟分布           | `since`（ISO 日期，如 `2026-03-01`）            |
| `get_error_summary`    | 按工具 + 错误类型分组，返回错误计数和样本消息    | `since`, `limit`（默认 100）                    |

---

## 常用查询场景

### 场景 0：最简自我审计（推荐入口）

任务完成后，只需两次调用：

```
调用 get_my_session_id()
→ 得到 session_id

调用 verify_my_session()   // 不填参数，自动用最近会话
→ 得到结构化报告
```

**返回字段说明**：

| 字段 | 含义 |
|---|---|
| `passed` | true = 无错误且无被阻止操作 |
| `error_count` | 工具调用失败次数 |
| `risky_action_count` | 有副作用但成功执行的操作数 |
| `blocked_count` | 被系统或用户阻止的操作数 |
| `errors` | 失败详情列表 |
| `risky_actions` | 高风险操作列表（Bash/Write/Edit 等） |
| `blocked_operations` | 被阻止操作列表（重点排查） |
| `verdict` | 一句话结论 |

**决策规则**：
- `passed=true` → 任务正常完成，可汇报给用户
- `passed=false` + `blocked_count>0` → 有操作被阻止，需向用户说明原因
- `passed=false` + `error_count>0` → 有工具调用失败，检查 `errors` 列表

---

### 场景 1：任务完成后的自我审计

刚完成一个任务，验证执行过程是否符合预期。

```
调用 get_session_timeline(session_id=<当前 session_id>)
检查：
  - 是否有 status=error 的事件？
  - error_message 是什么？agent 是否自行绕过了？
  - args_summary 是否包含预期之外的路径或参数？
```

**结果解读**：

- `status=ok` 的事件 → 正常执行
- `status=error` 的事件 → 记录 `error_type` 和 `error_message`，判断是否影响任务结果
- `side_effect=1` 的事件 → 这些操作对系统产生了实际变更，需重点核查

---

### 场景 2：确认 agent 是否动了不该动的资源

```
调用 list_risky_actions(session_id=<当前 session_id>)
检查每条记录的 args_summary：
  - 有没有访问任务范围之外的路径？
  - 有没有执行预期之外的 shell 命令？
  - target_system=shell 的记录是否都在计划内？
```

**决策规则**：

- `requires_confirm=1` 且 `status=error` → 操作被系统阻止，说明有越界尝试
- `target_system=filesystem` + 路径不在工作目录 → 标记为可疑，上报给用户

---

### 场景 3：工具调用失败的根因分析

```
调用 get_error_summary(since=<任务开始日期>)
找到 error_count 最高的工具
调用 get_tool_health()
对比该工具的 success_rate 和 p95_latency_ms
```

**结论模板**：

> `<tool_name>` 在 `<时间段>` 内失败 `<error_count>` 次，错误类型均为 `<error_type>`，样本错误信息：`<sample_message>`。成功率 `<success_rate>%`，p95 延迟 `<p95_latency_ms>ms`。

---

### 场景 4：跨会话性能对比

用于判断同一任务在不同时间的执行质量是否有退化。

```
调用 get_tool_health(since=<基准日期>)
重点关注：
  - Bash 的 p95_latency_ms（CI/构建类任务的代理指标）
  - WebFetch 的 success_rate（网络稳定性）
  - p95_insufficient_samples=true 的工具 → 数据不足，结论不可信
```

---

### 场景 5：闭环测试验证

在自动化测试流程中，agent 执行任务后由 verifier agent 调用 blackbox 验证结果。

**标准验证步骤**：

```
1. 执行任务，记录 session_id

2. 调用 get_session_timeline(session_id=<session_id>)
   断言：error 事件数量 <= 预设阈值
   断言：所有 side_effect=1 的操作都在允许列表内

3. 调用 list_risky_actions(session_id=<session_id>)
   断言：没有 target_system=shell 且路径在 /tmp 以外的操作（如有此限制）
   断言：没有 requires_confirm=1 且 status=error 的记录（说明有越界被阻止）

4. 调用 get_error_summary(since=<今天>)
   断言：新增错误不超过预设数量

5. 输出验证报告
```

**验证报告格式**：

```
任务验证结果：[通过 / 失败]

会话 ID：<session_id>
工具调用总数：<n>
错误次数：<n>（允许上限：<threshold>）

高风险操作：<n> 条
  - <tool_name> @ <timestamp>：<args_summary 摘要>

新增错误类型：
  - <error_type>：<count> 次，样本：<sample_message>

结论：<一句话说明任务是否正常完成，以及关键异常>
```

---

## 字段参考

### 事件对象（来自 `get_session_timeline` / `list_risky_actions`）

| 字段               | 类型           | 含义                                            |
| ------------------ | -------------- | ----------------------------------------------- |
| `tool_name`        | string         | 工具名（Bash / Read / Write / WebFetch…）       |
| `status`           | `ok` / `error` | 调用结果                                        |
| `latency_ms`       | number / null  | 执行耗时（毫秒）                                |
| `args_summary`     | string / null  | 参数摘要（已脱敏，截断至 256 字符）             |
| `result_summary`   | string / null  | 返回值摘要（截断至 256 字符）                   |
| `error_type`       | string / null  | 错误分类（如 `PermissionDenied` / `ExitCode1`） |
| `error_message`    | string / null  | 错误详情                                        |
| `side_effect`      | 0 / 1          | 是否对系统产生实际变更                          |
| `requires_confirm` | 0 / 1          | 是否属于需要确认的高风险操作                    |
| `target_system`    | string / null  | `shell` / `filesystem` / `web` / `mcp`          |

### 工具健康对象（来自 `get_tool_health`）

| 字段                       | 类型          | 含义                            |
| -------------------------- | ------------- | ------------------------------- |
| `tool_name`                | string        | 工具名                          |
| `call_count`               | number        | 总调用次数                      |
| `success_rate`             | number        | 成功率（0–100）                 |
| `avg_latency_ms`           | number / null | 平均延迟                        |
| `p95_latency_ms`           | number / null | P95 延迟（null = 样本不足）     |
| `p95_insufficient_samples` | boolean       | true = 调用次数 <20，p95 不可信 |
| `error_count`              | number        | 失败次数                        |

---

## 注意事项

1. **args_summary 是摘要**，不是完整参数。token / key / password 等字段已被替换为 `***`，不要基于这些字段做安全判断。

2. **p95 需要 ≥20 次调用**才有统计意义。`p95_insufficient_samples=true` 时忽略 p95，用 avg 代替。

3. **session_id 获取方式**：从当前对话上下文的 `SessionId` 模板变量获取，或在任务开始时由 orchestrator 传入。

4. **数据只读**：所有 MCP 工具均为只读查询，不会修改数据库。

5. **延迟基准**：
   - `Read / Glob / Grep` 正常 <100ms，超过 500ms 说明文件异常大
   - `Bash` 差异极大（几十毫秒到几十秒），以 p95 为基准
   - `WebFetch` 正常 200–800ms，超过 3000ms 考虑网络问题

---

## 相关文档

- [人工使用说明](./README.md) — UI 操作指南、页面说明
