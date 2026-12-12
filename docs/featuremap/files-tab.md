# PRD: Files Tab（工作区文件浏览）

## Problem Statement

核对模型改动时，用户常常先看 Git Diff，再需要打开某个真实文件确认上下文（例如 diff 里被删掉的调用方、实现所在的模块）。当前 Pi Web UI 只能从对话里的文件引用（Lens）打开文件，用户在对话里没有引用过某个文件时就没有入口：

1. 无法按目录浏览当前会话的工作区，只能等模型提到文件。
2. 不清楚文件在项目中的位置和相邻文件，缺少「我在哪里」的空间感。

## Solution

在 Right Panel 增加 singleton 的 `Files` tab：

- 顶部 Header 增加文件按钮（`FolderTreeIcon`），命令面板增加 `Files` 动作，点击打开或聚焦 `Files` tab。
- 右侧面板**默认就是 `Files`**：Header 的面板显隐按钮在没有任何打开中的 tab 时直接打开文件浏览（`Changes` 仍由 git 状态按钮显式打开）。
- 目录按需展开（懒加载），一次只读取一层，避免大仓库卡顿；`node_modules` / `dist` / `.git` 等目录不下发。
- 两种视图，工具栏右侧一键切换（选择记在 tab 状态里）：
  - **列表**：树形展开，适合在一个深目录里连续翻文件和对照路径。
  - **图标**：一次只看一层目录，三/四列图标网格；目录用面包屑导航，图片文件直接显示缩略图（`/api/file`）。
- 点击文件复用现有 Lens 能力，在当前 Right Panel 打开只读文件视图（与对话中的文件引用共享同一套 tab）。
- 图片文件（`png/jpg/jpeg/gif/webp/bmp/avif/ico`）不走 Lens，直接在面板内预览，并显示文件大小。
- 每个文件行/图标格在 hover 或聚焦时提供下载按钮（`GET /api/file?download=1`）；触屏设备（无 hover）始终显示下载按钮。图片预览头部也有下载入口。
- 过滤框走服务端 `search_files`，在整个工作区内做模糊匹配（不需要先展开到目标目录）。

## 为什么不做成左侧栏

`docs/featuremap/columns-layout.md` 已明确取消 Left Sidebar（单会话不需要三栏，且会挤压主对话宽度）。文件浏览是「按需核对」的辅助视图，天然适合放在 Right Panel 与其他核查视图（Changes、Lens 文件）并列，因此本 PRD 不改变单栏默认布局。

## Implementation Decisions

### 1. 布局与入口

- `Files` 是 singleton tab（`id: "files"`），与 `git-diff`、`lens:*` 并列，共用现有的宽度拖拽、显隐与移动端全屏 Sheet 行为。
- Header 按钮只负责打开/聚焦，不改变 Right Panel 的显隐状态机。

### 2. 数据来源

| 用途 | RPC | 说明 |
| --- | --- | --- |
| 列目录 | `get_files`（`path`、`showHidden`） | 不传 `path` 时列当前会话 cwd；返回绝对路径与 `name/size/mtime` |
| 过滤搜索 | `search_files` | 全工作区模糊匹配，返回相对 cwd 的路径 |
| 图片预览 / 下载 | `GET /api/file?path=…&download=1` | HTTP 流式返回文件内容，仅限会话 cwd 子树 |

- 目录列表缓存在 tab 状态里（`dirs` 以绝对路径为 key），切换 tab 不丢失展开状态。
- 展示隐藏文件（`.github`、`.env` 等），但 `.git` 始终隐藏；`node_modules` 等噪音目录由服务端忽略。

### 3. 文件内容与下载的访问边界

`/api/file` 由扩展的 HTTP server 提供（与前端静态资源同一个 server）：

- 先对会话 cwd 与目标路径做 `realpath`，目标必须位于 cwd 子树内，否则 403；符号链接无法逃逸。
- 只允许普通文件（目录、设备文件返回 404），`Content-Type` 按扩展名推断，缺失时回退 `application/octet-stream`。
- `Cache-Control: no-store`，图片预览用 `?v=<version>` 在刷新时重新拉取。
- `download=1` 时返回 `Content-Disposition: attachment`（ASCII 文件名 + `filename*` 携带原文名）。

### 4. 刷新与会话切换

- Right Panel 的 Refresh 按钮重新读取工作区根目录与所有已展开目录。
- 重新读取根目录时若解析出的 cwd 变化（切换会话），丢弃旧目录缓存与展开状态，避免显示上一个项目的文件。

## Out of Scope

- 不做文件内容编辑、重命名、删除
- 不做 SVG 内联预览（改为 Lens 文本查看，避免同源脚本执行）
- 不做目录内的「在终端打开」等宿主操作
- 不做多根工作区（workspace folders）
