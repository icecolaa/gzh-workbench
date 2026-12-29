---
name: gzh-workbench
description: 打开并操作「公众号工作台」交互式 MCP App 面板（12 阶段技能包总览、7 路每日热榜、选题库、创作库草稿预览/体检/定稿推送与后台数据复盘）。当用户想查看公众号技能包、刷今日热点、挑选题、预览/体检/定稿推送草稿、或拉取公众号后台复盘数据时触发。
---

# 公众号工作台 (`gzh-workbench`)

调用 MCP 工具 `open_workbench`（来自 `gzh-workbench_workbench`）在侧边栏或全页打开交互式公众号创作工作台，并根据用户意图直达对应标签页与初始筛选词。

## 参数路由

- `tab`（可选）：
  - `skills`（默认）：查看 12 阶段创作流水线技能包与扩展技能
  - `hotlist`：查看 AI·热点 / AI·资讯与全网 5 大平台今日热榜
  - `topics`：浏览与筛选选题库候选方案
  - `drafts`：查看创作库草稿、正文/封面预览、打开本地目录、运行可读性/封面体检或定稿推送
  - `publishes`：查看发布记录、原地更新参数与后台实证画像（支持一键拉取最近 30 篇复盘）
- `query`（可选）：预填搜索框关键词（适用于全部 5 个标签页）。

## 使用建议

- 用户说「看看今天的公众号热点 / AI 热点」→ `open_workbench({ tab: "hotlist" })`
- 用户说「打开选题库 / 看看待写选题」→ `open_workbench({ tab: "topics" })`
- 用户说「看看我的草稿 / 草稿体检 / 准备发布」→ `open_workbench({ tab: "drafts" })`
- 用户说「复盘公众号数据 / 看看完读率和发布记录」→ `open_workbench({ tab: "publishes" })`
- 用户说「看看公众号工作台 / 12 阶段技能包」→ `open_workbench({ tab: "skills" })`
