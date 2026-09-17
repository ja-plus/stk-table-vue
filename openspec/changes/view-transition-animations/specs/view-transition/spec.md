# view-transition Delta Spec

## Purpose

定义表格离散交互（列交换、行交换、展开收起、主题切换）使用浏览器原生 View Transitions API 呈现过渡动画的能力：opt-in 配置、细粒度开关、不支持环境的静默降级与可访问性要求。

## ADDED Requirements

### Requirement: viewTransition prop 为 opt-in 开关

组件 SHALL 提供 `viewTransition` prop，类型 `boolean | ViewTransitionConfig`，默认值为未配置（等价 `false`）。`ViewTransitionConfig` SHALL 支持独立开关 `colOrderChange`、`rowOrderChange`、`rowExpand`、`theme`，并 MAY 提供 `duration`（毫秒）控制过渡时长。`viewTransition: true` 时 SHALL 等价于四个开关全部开启。

#### Scenario: 默认关闭零影响

- **WHEN** 用户未配置 `viewTransition` 或配置为 `false`
- **THEN** 组件 MUST NOT 调用 `document.startViewTransition`、MUST NOT 给任何元素设置 `view-transition-name`，各交互行为与本能力引入前完全一致

#### Scenario: 细粒度独立开关

- **WHEN** 配置 `viewTransition: { rowOrderChange: true }` 且用户拖动表头交换列
- **THEN** 列交换不产生过渡动画（保持现状硬切换），而行交换产生过渡动画

### Requirement: 不支持环境静默降级

当运行环境不存在 `document.startViewTransition`（含 SSR 无 document 场景），或用户系统偏好为 `prefers-reduced-motion: reduce` 时，开启了对应开关的交互 MUST 跳过过渡动画，直接同步执行数据更新，功能结果与无动画时完全一致，MUST NOT 报错或改变数据流。

#### Scenario: 浏览器不支持

- **WHEN** 在不支持 View Transitions 的浏览器中开启 `rowExpand` 并展开树节点
- **THEN** 展开立即生效且无动画，无控制台错误

#### Scenario: 用户偏好减少动效

- **WHEN** 系统开启"减少动态效果"且 `viewTransition: true`
- **THEN** 所有交互动画均不播放，直接完成状态切换

### Requirement: 过渡更新时序与中断处理

执行过渡时，DOM 更新 MUST 在 `startViewTransition` 回调内完成并等待渲染帧落地后再结束快照捕获；过渡进行中再次触发新过渡时，新过渡 SHALL 取代进行中的旧过渡（原生跳过语义），旧过渡设置的临时动画命名 MUST 被清理。

#### Scenario: 快速连续拖拽换行

- **WHEN** 第一次行交换动画尚未结束，用户再次拖拽换行
- **THEN** 旧动画被跳过、命名被清理，新动画正常播放，最终行顺序与两次操作的结果一致

### Requirement: 临时动画命名唯一与自清理

过渡期间为组件根容器设置的临时 `view-transition-name` MUST 包含组件实例唯一标识（sanitize 为合法 custom-ident），保证同页多表格实例不产生重名冲突（重名将导致过渡 ready reject）；过渡完成（finished 或 aborted/cancelled）与组件卸载时 MUST 移除临时命名及临时写入的全局 CSS 自定义属性。

#### Scenario: 多实例命名隔离

- **WHEN** 页面存在两个开启列交换动画的 StkTable 实例，先后触发列拖拽
- **THEN** 两次过渡不出现因重名导致的 ready 失败；后触发的过渡按原生语义取代进行中的一次，先触发的过渡完成命名清理，无报错泄漏到控制台

#### Scenario: 过渡后无残留

- **WHEN** 任意一种动画播放完毕或被中断
- **THEN** 根容器内联样式中不残留 `view-transition-name`，`<html>` 上不残留 `--stk-vt-duration`
