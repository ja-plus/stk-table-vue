# view-transition Delta Spec

## Purpose

定义表格离散交互（列交换、行交换、展开收起、主题切换）的过渡动画能力：交换/展开以 FLIP 真实位移呈现（旧位置滑动到新位置），主题切换以浏览器原生 View Transitions 交叉淡化呈现；含 opt-in 配置、细粒度开关、不支持环境的静默降级与可访问性要求。

## ADDED Requirements

### Requirement: viewTransition prop 为 opt-in 开关

组件 SHALL 提供 `viewTransition` prop，类型 `boolean | ViewTransitionConfig`，默认值为未配置（等价 `false`）。`ViewTransitionConfig` SHALL 支持独立开关 `colOrderChange`、`rowOrderChange`、`rowExpand`、`theme`，并 MAY 提供 `duration`（毫秒，`0` 视为禁用动画）与 `easing`（CSS 缓动曲线）。`viewTransition: true` 时 SHALL 等价于四个开关全部开启。

#### Scenario: 默认关闭零影响

- **WHEN** 用户未配置 `viewTransition` 或配置为 `false`
- **THEN** 组件 MUST NOT 调用 `startViewTransition` 或为交换/展开类变更创建位移动画、MUST NOT 给任何元素设置 `view-transition-name` 或内联 transform，各交互行为与本能力引入前完全一致

#### Scenario: 细粒度独立开关

- **WHEN** 配置 `viewTransition: { rowOrderChange: true }` 且用户拖动表头交换列
- **THEN** 列交换不产生动画（保持现状硬切换），而行交换产生位移动画

### Requirement: 交换与展开的位移动画形态

开关开启时，列交换与行交换 SHALL 使受影响的元素从其旧视觉位置滑动到新位置（FLIP：变更前测量、变更后以 transform 反转补间，不逐帧布局计算）；行/树展开收起 SHALL 使因行增删而推移的行做纵向位移、新增出现的行附加淡入。主题切换 SHALL 以整表容器交叉淡化呈现。动画时长与缓动取 `duration` / `easing` 配置。

#### Scenario: 行交换位移动画

- **WHEN** 开启 `rowOrderChange` 并将第 1 行拖到第 4 行后 drop
- **THEN** 交换后位于新位置的行在过渡期间从各自旧位置滑动到位，动画结束后元素停在最终布局位置且无 transform 残留

#### Scenario: 列交换位移动画

- **WHEN** 开启 `colOrderChange` 并将某列拖到另一列后 drop（insert 模式）
- **THEN** 被拖列与中间被推移的列（含表头与可视行单元格）横向滑动到位

#### Scenario: 拖动行或列跨虚拟窗口

- **WHEN** 拖动行或列在放手前已滚出虚拟窗口，重排后重新进入窗口，且放手前后滚动位置与纵向占位保持稳定
- **THEN** 拖动行或列沿移动方向短距离滑入，保留的行或列仍按实测位移补间

### Requirement: 不支持环境静默降级

动画路径在环境不具备能力时 MUST 跳过动画、直接同步完成数据更新，功能结果与无动画时完全一致，MUST NOT 报错或改变数据流：

- 交换/展开（FLIP 路径）：无 `Element.animate`、`prefers-reduced-motion: reduce`，或动画所需位置映射不可信（见守卫要求）时；
- 主题（View Transition 路径）：无 `document.startViewTransition` 或 `:active-view-transition-type()` 支持、`prefers-reduced-motion: reduce` 或过渡 `ready` 失败时。

#### Scenario: 浏览器不支持

- **WHEN** 在无法运行动画的环境中开启 `rowExpand` 并展开树节点
- **THEN** 展开立即生效且无动画，无控制台错误

#### Scenario: 用户偏好减少动效

- **WHEN** 系统开启"减少动态效果"且 `viewTransition: true`
- **THEN** 所有交互动画均不播放，直接完成状态切换

### Requirement: 动画期间状态一致性守卫

当动画进行依赖的布局基准在"变更前测量"与"变更后复测"之间发生变化（如虚拟滚动窗口重算、自动滚动修正导致占位/锚点元素位置突变）时，组件 MUST 放弃本次动画并保持瞬时更新，MUST NOT 播放方向错误的位移。

#### Scenario: 窗口重算时不播错误动画

- **WHEN** 开启展开动画，展开操作同时触发了虚拟滚动可视区重算（占位行高度变化）
- **THEN** 本次展开不播放位移动画（数据结果正确），无闪烁的错误位移帧

### Requirement: 中断与并发处理

动画进行中再次触发同类变更时，新一次动画 SHALL 取代进行中的上一次（取消旧补间、以元素当前画面位置为起点继续），最终数据结果与逐次操作一致；主题过渡进行中再次触发时，新过渡 SHALL 按浏览器原生语义取代旧过渡，旧过渡写入的临时命名 MUST 被清理且不误清新过渡的状态。

#### Scenario: 快速连续拖拽换行

- **WHEN** 第一次行交换动画尚未结束，用户再次拖拽换行
- **THEN** 旧动画被取消并从当前画面续接新动画，最终行顺序与两次操作的结果一致

### Requirement: 动画资源临时状态自清理

FLIP 动画播放 MUST NOT 在元素上留下持久内联样式（transform 由补间临时持有，结束即落回布局位）。主题过渡使用合法且唯一的实例标识设置临时 `view-transition-name`。过渡结束或组件卸载时 MUST 恢复表格的原样式，且只有当前过渡可清理 `<html>` 上的临时动画参数。

#### Scenario: 多实例命名隔离

- **WHEN** 页面存在两个开启主题动画的 StkTable 实例，先后切换主题
- **THEN** 两次过渡不出现因重名导致的失败；各自结束后 `<html>` 上无 `--stk-vt-duration` 残留

#### Scenario: 动画后无残留

- **WHEN** 任意一种动画播放完毕或被中断取消
- **THEN** 表格元素内联样式中无 `transform` / `view-transition-name` 残留，页面无进行中的本组件动画
