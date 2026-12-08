# view-transition Specification

## Purpose
定义表格离散交互（列交换、行交换、展开收起）的过渡动画能力：交换/展开以 FLIP 真实位移呈现（旧位置滑动到新位置）；主题切换的过渡由 CSS 完成（`@property` 注册颜色变量 + `transition`），不由本 prop 控制；含 opt-in 配置、细粒度开关、不支持环境的静默降级与可访问性要求。

## Requirements

### Requirement: viewTransition prop 默认开启且可关闭

组件 SHALL 提供 `viewTransition` prop，类型 `boolean | ViewTransitionConfig`，默认值为 `true`（三个开关全部开启）。`ViewTransitionConfig` SHALL 支持独立开关 `colOrderChange`、`rowOrderChange`、`rowExpand`、`theme`（默认开启）与 `colResize`（默认关闭，`viewTransition: true` 不开启它），并 MAY 提供 `duration`（毫秒，`0` 视为禁用动画）与 `easing`（CSS 缓动曲线）。`viewTransition: false` 时 SHALL 关闭全部动画。

#### Scenario: 显式关闭零影响

- **WHEN** 用户配置 `viewTransition: false`，或配置中三个开关均为 `false`
- **THEN** 组件 MUST NOT 为交换/展开类变更创建位移动画、MUST NOT 给任何元素设置内联 transform，各交互行为与本能力引入前完全一致

#### Scenario: 未配置时默认播放

- **WHEN** 用户未配置 `viewTransition`
- **THEN** 列交换、行交换与展开收起均播放 FLIP 位移动画

#### Scenario: 细粒度独立开关

- **WHEN** 配置 `viewTransition: { rowOrderChange: true }` 且用户拖动表头交换列
- **THEN** 列交换不产生动画（保持现状硬切换），而行交换产生位移动画

### Requirement: 交换与展开的位移动画形态

开关开启时，列交换与行交换 SHALL 使受影响的元素从其旧视觉位置滑动到新位置（FLIP：变更前测量、变更后以 transform 反转补间，不逐帧布局计算）；行/树展开收起 SHALL 使因行增删而推移的行做纵向位移、新增出现的行附加淡入。动画时长与缓动取 `duration` / `easing` 配置。

#### Scenario: 行交换位移动画

- **WHEN** 开启 `rowOrderChange` 并将第 1 行拖到第 4 行后 drop
- **THEN** 交换后位于新位置的行在过渡期间从各自旧位置滑动到位，动画结束后元素停在最终布局位置且无 transform 残留

#### Scenario: 列交换位移动画

- **WHEN** 开启 `colOrderChange` 并将某列拖到另一列后 drop（insert 模式）
- **THEN** 被拖列与中间被推移的列（含表头与可视行单元格）横向滑动到位

#### Scenario: 拖动行或列跨虚拟窗口

- **WHEN** 拖动行或列在放手前已滚出虚拟窗口，重排后重新进入窗口，且放手前后滚动位置与纵向占位保持稳定
- **THEN** 拖动行或列沿移动方向短距离滑入，保留的行或列仍按实测位移补间

### Requirement: 列宽调整的位移动画

开启 `colResize` 时，列宽调整松手应用新宽度后，被推移的列 SHALL 从其旧视觉位置滑动到新位置（FLIP，与交换/展开同一套测量与守卫）。被拖动的那一列自身 SHALL 直接采用新宽度，不做补间。未显式开启 `colResize` 时 MUST NOT 为列宽调整创建动画。

#### Scenario: 开启列宽动画

- **WHEN** 配置 `viewTransition: { colResize: true }` 并拖动列宽把后松手
- **THEN** 右侧被推移的列从旧位置滑动到新位置，动画结束后无 transform 残留，被拖动列直接呈现新宽度

#### Scenario: 默认不播放

- **WHEN** 未配置 `colResize`（含 `viewTransition: true`）并拖动列宽后松手
- **THEN** 宽度立即生效且不创建任何动画，`col-resize` 事件照常触发

### Requirement: 主题切换的 CSS 过渡

主题切换的过渡 SHALL 由 CSS 完成，不依赖 `document.startViewTransition` 或任何 JS 时序：明暗差异所涉的颜色自定义属性 SHALL 以 `@property` 注册为 `<color>`，并在根容器上以 `transition-property` 声明这些变量与 `color`，时长与缓动取 `--stk-theme-duration`（默认 `250ms`）与 `--stk-theme-easing`（默认 `ease`）。该过渡默认开启，由 `ViewTransitionConfig.theme` 控制：关闭时组件 MUST 在根容器上把 `--stk-theme-duration` 置为 `0s`，开启时 MUST NOT 写入该变量（保留用户通过 CSS 自定义的时长）。`prefers-reduced-motion: reduce` 时 MUST NOT 过渡。

#### Scenario: 切换主题颜色平滑插值

- **WHEN** `props.theme` 在 `light` 与 `dark` 之间切换
- **THEN** 根容器 class 同步跟随 `props.theme`，颜色变量在 `--stk-theme-duration` 内逐步插值，依赖这些变量的背景色、gradient 边框、阴影与 `currentColor` 一并平滑变化

#### Scenario: 关闭主题过渡

- **WHEN** 配置 `viewTransition: false` 或 `{ theme: false }` 并切换 `props.theme`
- **THEN** 主题立即硬切，不产生过渡；根容器内联样式中 `--stk-theme-duration` 为 `0s`

#### Scenario: 过渡只由变量值变化触发

- **WHEN** 主题未变化，仅发生 hover、区域选取或单元格高亮等切换到另一变量的状态变化
- **THEN** 不产生主题过渡动画，这些交互保持原有的即时响应

### Requirement: 不支持环境静默降级

动画路径在环境不具备能力时 MUST 跳过动画、直接同步完成数据更新，功能结果与无动画时完全一致，MUST NOT 报错或改变数据流：

- 交换/展开（FLIP 路径）：无 `Element.animate`、`prefers-reduced-motion: reduce`，或动画所需位置映射不可信（见守卫要求）时；
- 主题（CSS 路径）：浏览器不支持 `@property` 时，未注册的自定义属性无法插值，`transition` 静默失效，主题直接硬切；`prefers-reduced-motion: reduce` 时不过渡。

#### Scenario: 浏览器不支持

- **WHEN** 在无法运行动画的环境中开启 `rowExpand` 并展开树节点
- **THEN** 展开立即生效且无动画，无控制台错误

#### Scenario: 用户偏好减少动效

- **WHEN** 系统开启"减少动态效果"
- **THEN** 所有交互动画均不播放，直接完成状态切换

### Requirement: 动画期间状态一致性守卫

当动画进行依赖的布局基准在"变更前测量"与"变更后复测"之间发生变化（如虚拟滚动窗口重算、自动滚动修正导致占位/锚点元素位置突变）时，组件 MUST 放弃本次动画并保持瞬时更新，MUST NOT 播放方向错误的位移。

#### Scenario: 窗口重算时不播错误动画

- **WHEN** 开启展开动画，展开操作同时触发了虚拟滚动可视区重算（占位行高度变化）
- **THEN** 本次展开不播放位移动画（数据结果正确），无闪烁的错误位移帧

### Requirement: 中断与并发处理

动画进行中再次触发同类变更时，新一次动画 SHALL 取代进行中的上一次（取消旧补间、以元素当前画面位置为起点继续），最终数据结果与逐次操作一致。

#### Scenario: 快速连续拖拽换行

- **WHEN** 第一次行交换动画尚未结束，用户再次拖拽换行
- **THEN** 旧动画被取消并从当前画面续接新动画，最终行顺序与两次操作的结果一致

### Requirement: 动画资源临时状态自清理

FLIP 动画播放 MUST NOT 在元素上留下持久内联样式（transform 由补间临时持有，结束即落回布局位）。主题过渡 MUST NOT 依赖页面级临时变量：开启时仅由样式表中的 `--stk-theme-duration` / `--stk-theme-easing` 决定，仅在关闭时于根容器写入 `--stk-theme-duration: 0s`。

#### Scenario: 动画后无残留

- **WHEN** 任意一种动画播放完毕或被中断取消
- **THEN** 表格元素内联样式中无 `transform` 残留，页面无进行中的本组件动画
