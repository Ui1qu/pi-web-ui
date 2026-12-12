# PRD: 界面本地化（中文默认 + 英文可切换）

## Problem Statement

Pi Web UI 的界面文案此前全部硬编码为英文（`AGENTS.md` 里也写死了「All UI text is English」）。对以中文为主的用户来说：

1. 右侧面板、文件树、Git Diff、设置、报错等高频界面都需要在英文里做二次理解。
2. 文案散落在各组件里，改一处说辞要全局搜索，无法一次替换。
3. 没有语言开关，无法在同一台设备上兼顾中文阅读与英文对照（也影响 README 截图、E2E 断言）。

## Solution

引入轻量 i18n：

- 文案集中到 `src/web/src/core/i18n/dictionary.ts`，`en` 为唯一事实来源，`zh` 必须满足同一类型（缺键 / 多键都会 `tsc` 报错）。
- **默认中文**；Settings → Language 提供 `跟随系统 / English / 中文`，写入 `localStorage:pi-web-ui-language`，随时可切回系统或英文。
- React 组件用 `useStrings()` 取文案，语言切换后立即重渲染；非 React 工具函数（`core/tool-summary.ts`、`core/format.ts`、store slices）用 `i18n/language.ts` 的 `strings()`（该模块不 import store，避免循环依赖）。
- 需要插值的地方写成字典函数（`t.files.download(name)`），不做字符串拼接，保证中英语序各自自然。
- 单页可用 `?lang=en` / `?lang=zh` 临时固定语言，不影响已保存的偏好（E2E 与截图统一带 `?lang=en`，保证既有英文断言与 README 图稳定）。

## Implementation Decisions

### 1. 目录与契约

```text
src/web/src/core/i18n/
  dictionary.ts   # en（source of truth）、zh、Strings 类型、resolveLanguage
  language.ts     # 当前语言 + localStorage + ?lang= 覆盖（不 import store）
  index.ts        # useStrings()（订阅 store.language）
  *.test.ts       # 键集一致性 / 值类型 / 非空 / 语言解析
```

- `Strings = typeof en`，`zh: Strings` 由类型系统强制对齐。
- `dictionary.test.ts` 递归比对各层 key 与值类型（string vs 函数），并断言中文首次运行即默认语言。

### 2. 默认与切换

- 首次运行（无 `localStorage` 值）：`zh`。
- `跟随系统`：`navigator.language` 以 `zh` 开头取中文，否则英文。
- 切换语言时同步 `document.documentElement.lang`，方便字体/排版与无障碍工具识别。
- 语言按钮的 `System / English / 中文` 使用各自语言的原生写法，`System` 一项随界面语言显示（`跟随系统` / `System`）。

### 3. 不做的事

- 扩展侧（`extensions/`）文案保持英文：服务端错误原样透出，只本地化浏览器自身的界面。
- 不引入 i18next 等运行时依赖，也不做复数规则引擎（中英当前文案不涉及复杂复数）。

## Out of Scope

- 第三种语言（字典结构已能无痛扩展）
- 模型输出、会话内容、文件内容翻译
- 日期/数字的 locale 化格式（仍沿用现有 `toLocaleString`）

## Acceptance Criteria

1. 全新浏览器打开 Pi Web UI，Header、右侧 Files / Changes、设置、报错均为中文。
2. Settings → Language 切换为 English 后，界面即时变为英文且刷新后保持；切回 `跟随系统` 按浏览器语言决定。
3. 缺少任一 `zh` 键或值类型不一致时 `npx tsc --noEmit` 失败。
4. `npm run test:dil` 中的 i18n 用例通过（键集、非空、语言解析、默认中文）。
5. E2E 走 `?lang=en`，原有英文断言的场景不受默认语言影响。
