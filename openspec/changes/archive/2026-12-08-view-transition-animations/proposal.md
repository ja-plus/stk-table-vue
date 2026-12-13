# Proposal: view-transition-animations

## Why

表格的拖拽换列、拖拽换行、树形/展开行开合、主题切换目前是"硬跳变"：DOM 状态瞬间切换，视觉上没有过渡，用户在位置大幅变化（如把第 1 列拖到第 10 列）时容易"跟丢"。浏览器原生 View Transitions API（`document.startViewTransition`）能以零第三方依赖的方式为这些离散状态切换提供平滑过渡动画，符合本库"零运行时依赖"的约束。

## What Changes

- 新增公共 prop `viewTransition`（默认关闭，opt-in），类型为 `boolean | ViewTransitionConfig`，`ViewTransitionConfig` 细粒度开关（并含 `duration` / `easing`）：
  - `colOrderChange`：表头拖拽交换列顺序动画
  - `rowOrderChange`：拖拽交换行动画
  - `rowExpand`：行展开 / 收起、树形节点开合动画
  - `theme`：主题（light/dark）切换动画
- 新增组合式逻辑 `src/StkTable/useViewTransition.ts`：特性检测与降级（不支持 `startViewTransition` 时直接同步执行更新）、prefers-reduced-motion 检测、`withVT(configKey, updateFn)` 封装、drop 前给受影响 `th`/`tr` 临时打 `view-transition-name` 的 morph 辅助、主题 watcher。
- 接入点：`useThDrag.ts`（列顺序变更）、`useTrDrag.ts`（行顺序变更）、`useRowExpand.ts` + `useTree.ts`（展开/收起）、`StkTable.vue`（theme 受控应用）。
- 动画形态：列/行交换与展开收起采用 **FLIP 真实位移**（新 hook `useFlip.ts`，变更前测位、变更后 WAAPI transform 反转补间，零依赖）；主题切换采用 View Transition 容器交叉淡化。table-internal box 无法用 `view-transition-name` 逐元素 morph 的限制记录于 design.md D3。
- 主题切换改为受控应用（`appliedTheme`）以捕获切换前旧画面；`prefers-reduced-motion` 与不支持环境静默降级；FLIP 带虚拟窗口/滚动变化守卫。
- 样式：`style.less` 增加 `::view-transition-*` 伪元素规则（时长、reduced-motion 双保险）。

文档同步范围（公共 API 变更）：
- `docs-src/main/api/table-props.md`（新增 `viewTransition` prop）
- `docs-src/main/api/` 相关类型说明与 `AI-API-REFERENCE.md`
- 新示例页（拖拽换列 / 换行 / 展开 / 主题动画演示）
- en / ja / ko 镜像文档
- `CHANGELOG.md`

## Capabilities

### New Capabilities

- `view-transition`: 表格离散交互（列交换、行交换、展开收起、主题切换）的原生 View Transition 动画能力，含 opt-in 配置、细粒度开关、降级与可访问性要求。

### Modified Capabilities

- `row-drag`: 行拖拽交换在 `viewTransition.rowOrderChange` 开启时增加过渡动画要求（行为仅在 opt-in 后变化）。
- `tree-table`: 树形/展开行开合在 `viewTransition.rowExpand` 开启时增加过渡动画要求（同上）。
- `column-management`: 表头拖拽换列在 `viewTransition.colOrderChange` 开启时增加过渡动画要求（同上）。

## Impact

- 代码：`src/StkTable/`（types、新 hook、3 个既有 hook 接入点、StkTable.vue、style.less）。
- 默认关闭，未开启用户的渲染路径与现状完全一致（零行为变化、零性能开销）。
- 浏览器兼容：View Transitions 为 Chromium/Safari 较新能力；不支持时静默降级为现状硬切换。
- 测试：`test/` 增加降级路径与 prop 归一化单测。
