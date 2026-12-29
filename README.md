# 公众号工作台 (`gzh-workbench`)

基于 **MCP App (`@modelcontextprotocol/ext-apps`)** 构建的 **Google Antigravity** 交互式插件，用于在 Antigravity 左侧边栏或辅助面板中一站式管理微信公众号全流程创作工作台。

## 核心能力

- **12 阶段技能包总览**：按热点发现、素材采集、选题、定角度、写正文、打磨去 AI 味、审稿合规、配图封面、排版、发布更新、后台数据复盘、总控资产 12 个阶段自动扫描并分类展示本地技能包。
- **每日多平台热榜**：读取本地热榜快照（AI 热点/资讯、知乎、头条、百度、抖音、微博），支持检索与一键带入对话。
- **选题库 / 创作库 / 后台复盘**：全 5 个标签页均支持实时搜索与赛道/状态筛选；草稿库支持面板内预览正文与封面、资源管理器打开目录、一键体检及防误触二次确认定稿推送；发布页支持一键拉取最近 30 篇后台数据并更新实证画像。
- **内置 `SKILL.md` 意图路由**：通过 `skills/gzh-workbench/SKILL.md` 自动按自然语言意图直达对应标签页与检索词。

## 安装与构建

将仓库克隆到 Antigravity 全局插件目录并安装依赖：

```bash
git clone https://github.com/icecolaa/gzh-workbench.git ~/.gemini/config/plugins/gzh-workbench
cd ~/.gemini/config/plugins/gzh-workbench
npm install
npm run build
```

> **Windows PowerShell**：插件路径为 `%USERPROFILE%\.gemini\config\plugins\gzh-workbench`。

## 配置工作区路径

在 `mcp_config.json` 中通过 `GZH_WORKBENCH_DIR` 指定你的公众号工作台数据目录：

```json
{
  "mcpServers": {
    "workbench": {
      "command": "node",
      "args": ["${PLUGIN_ROOT}/src/server.mjs"],
      "env": {
        "GZH_WORKBENCH_DIR": "e:\\1-github-project\\公众号工作台"
      }
    }
  }
}
```

## 目录结构

```text
gzh-workbench/
├── assets/logo.svg        # 插件图标
├── dist/app.html          # esbuild 打包生成的单文件 MCP App 前端
├── mcp_config.json        # Antigravity MCP Server 启动配置
├── plugin.json            # Antigravity 插件清单
├── package.json
└── src/
    ├── app.css            # 工作台样式
    ├── app.js             # 工作台交互逻辑
    ├── build-app.mjs      # 单文件 HTML 构建脚本
    └── server.mjs         # MCP Server 入口（open_workbench / app_get_state / app_run_action）
```
