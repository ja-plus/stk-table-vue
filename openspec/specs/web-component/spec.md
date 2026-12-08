# web-component Specification

## Purpose
定义 stk-table-vue 的 Web Component 产物行为契约：使 `<stk-table>` 自定义元素可在任意技术栈（React、Angular、原生 JS、微前端）宿主中通过标准 DOM API（attribute / property / CustomEvent / 实例方法）使用核心表格能力，并保证 Shadow DOM 样式隔离与类型化 API 声明。

## Requirements

### Requirement: `<stk-table>` 自定义元素注册与幂等守卫

引入 Web Component 产物后，SHALL 在全局注册名为 `stk-table` 的自定义元素，且无需宿主框架配合即可直接使用 `<stk-table>` 标签；注册过程 SHALL 具备幂等守卫，重复注册不抛错、不影响已挂载元素。

若目标标签名已被**其它实现**占用（典型场景是同页加载了两个不同版本的产物），本次注册 SHALL NOT 覆盖既有注册、SHALL NOT 抛错，但 MUST 输出一条告警点明占用者，使"赋了 `columns` 却毫无渲染"这种静默失效可被发现。宿主 SHALL 能以 `defineStkTable(tag)` 为某个版本另起标签名，从而与已存在的版本并行；因自定义元素规范限制一个构造器只能 `define` 一次，每个新标签名 SHALL 使用新建的元素类。

#### Scenario: 原生 HTML 页面直接使用

- **WHEN** 原生 HTML 页面通过 `<script type="module">` 引入 WC 产物后，在 DOM 中放置 `<stk-table></stk-table>` 标签并为其赋值 `columns` / `dataSource` property
- **THEN** 表格正常渲染，且纵向虚拟滚动（`virtual` 开启时）在滚动时行为正常

#### Scenario: 重复注册不抛错

- **WHEN** 同一页面中 WC 产物被多次加载并重复触发 `customElements.define('stk-table', ...)`
- **THEN** 后续重复注册被忽略且不抛异常，已存在的元素实例继续正常工作

#### Scenario: 名字被其它版本占用时给出告警

- **WHEN** 页面先以其它实现注册了 `stk-table`，随后再加载本产物
- **THEN** 本产物不覆盖该注册、不抛异常，但输出一条点名占用者的告警

#### Scenario: 另起标签名实现多版本并行

- **WHEN** 默认名已被本产物占用后调用 `defineStkTable('stk-table-v2')`
- **THEN** `<stk-table-v2>` 注册成功并使用一个新的元素类，两个标签各自渲染出可独立滚动的表格，互不影响

### Requirement: attribute 与 property 属性映射

WC 产物 SHALL 支持两种属性传递方式：白名单内的标量 props 可通过 kebab-case attribute 设置，其中 boolean 类型 attribute 存在即为 `true`（无值也可）、number 类型 attribute 按字符串解析；数组/对象/函数类型 props（如 `columns`、`dataSource`、`rowClassName`、`emptyCellText`）SHALL 通过 property 赋值，property 名与现有 Vue props 的 camelCase 名一致。

#### Scenario: 标量 attribute 生效

- **WHEN** 宿主设置 `<stk-table stripe virtual row-height="30" theme="dark">`
- **THEN** 表格表现为斑马纹、纵向虚拟滚动开启、行高为 30px、主题为 dark

#### Scenario: 复杂值 property 赋值

- **WHEN** 宿主执行 `el.columns = [...]; el.dataSource = [...]; el.rowClassName = (row, index) => ...`
- **THEN** 表格按赋值的列与数据渲染，且 `rowClassName` 函数在渲染行时被调用

#### Scenario: attribute 变化同步到组件

- **WHEN** 元素已挂载后，宿主修改白名单内 attribute（如 `el.setAttribute('stripe', '')` 或移除）
- **THEN** 对应 prop 变化并触发表格行为更新，无需重建元素

### Requirement: Vue emit 映射为 CustomEvent

组件内部的所有 Vue emit SHALL 以 CustomEvent 形式从元素上派发，`event.detail` 为 **Vue emit 的参数数组**，顺序与 Vue 版一致（如 `sort-change` 的 `detail` 为 `[col, order, data, sortConfig]`，实测长度 4）；事件名 SHALL 保留 kebab-case（与 Vue 版事件名一致），`scroll` / `scroll-x` 等与原生事件重名的 SHALL 以 `stk-` 前缀命名（`stk-scroll` / `stk-scroll-x`）避免与原生事件混淆。该 CustomEvent 为 `bubbles: false` / `composed: false`（Vue CE 运行时行为），宿主监听 MUST 绑定在元素自身，文档 SHALL 明示。

#### Scenario: 排序事件可取 detail 载荷

- **WHEN** 宿主监听 `el.addEventListener('sort-change', handler)` 且用户触发列排序
- **THEN** handler 收到 CustomEvent，`event.detail` 是长度为 4 的数组，`detail[0..3]` 依次为 `col`、`order`、`data`、`sortConfig`，与 Vue 版 emit 实参一致

#### Scenario: 宿主必须监听元素自身

- **WHEN** 宿主在元素的祖先节点上监听 `sort-change`
- **THEN** 收不到该事件（`bubbles: false`），需改绑到 `<stk-table>` 本身

#### Scenario: 滚动事件不与原生 scroll 混淆

- **WHEN** 宿主分别监听 `scroll` 与 `stk-scroll` 事件并滚动表格
- **THEN** 表格虚拟滚动的视口变化信息仅通过 `stk-scroll` 派发，且原生 `scroll` 事件不受表格自定义载荷污染

### Requirement: expose 方法与状态代理

`defineExpose` 暴露的全部实例方法与状态 SHALL 在 `stk-table` 元素实例上以同名方式代理：方法作为元素方法调用（如 `initVirtualScroll`、`setCurrentRow`、`setSelectedCell`、`setHighlightDimCell` 等），状态作为 property 读取（如排序状态 `sortCol` 等），行为与 Vue 版实例方法一致。

#### Scenario: 调用元素实例方法

- **WHEN** 宿主执行 `el.setCurrentRow(row)` 或 `el.initVirtualScroll()`
- **THEN** 表格产生与 Vue 版调用相同的行为（当前行高亮 / 虚拟滚动初始化重算）

#### Scenario: 读取状态 property

- **WHEN** 宿主读取 `el.sortCol` 等已代理的状态 property
- **THEN** 返回值与 Vue 版实例上的对应状态一致

### Requirement: Shadow DOM 样式隔离

WC 产物 SHALL 以 Shadow DOM 承载表格，组件样式（由 `style.less` 编译而来）内联注入 shadow root，不输出独立 CSS 文件；表格内部样式 SHALL 不泄漏到宿主页面，宿主页面的全局样式（如 `div { border }`）SHALL 不影响表格内部渲染。

#### Scenario: 宿主样式不侵入表格

- **WHEN** 宿主页面定义全局 `div { border: 1px solid red }` 并渲染 `<stk-table>`
- **THEN** 表格内部单元格不出现宿主样式定义的红色边框

#### Scenario: 表格样式不外泄

- **WHEN** 渲染 `<stk-table>` 后检查宿主页面其他元素
- **THEN** 表格注入的样式类名规则不作用于表格 shadow root 之外的任何元素

### Requirement: 主题定制与开放定制点

宿主 SHALL 能通过 CSS 变量定制主题。组件把变量默认值声明在 `.stk-table` **自身**上，宿主设在 `<stk-table>` 上的同名变量会被元素自身声明覆盖，因此样式层 SHALL 为主题令牌提供 `--stk-*` 别名间接层（`--x: var(--stk-x, 原默认值)`），使宿主在元素或其祖先上设置 `--stk-*` 即可穿透 Shadow 边界生效，且 MUST NOT 改变 Vue 形态既有覆盖行为；派生变量与内部机制开关（选区边框、阴影方向等）**不**纳入别名层。已知限制 SHALL 写明：同一别名值同时作用于亮/暗两套默认值。高频定制目标（容器、表格、滚动条、空态）SHALL 通过 `::part()` 导出命名 part。

#### Scenario: CSS 变量定制主题

- **WHEN** 宿主在 `stk-table` 元素或其祖先上设置 `--stk-th-bgc`、`--stk-td-bgc`、`--stk-border-color` 等变量（或设置 `theme="dark"`）
- **THEN** 表格内部对应颜色随之变化（shadow 内元素读到的即宿主设定的值）

#### Scenario: ::part 定制滚动条

- **WHEN** 宿主使用 `stk-table::part(scrollbar) { ... }` 编写样式
- **THEN** 表格滚动条按宿主样式渲染

### Requirement: 主题切换过渡在 WC 下默认不生效并可显式开启

主题切换过渡由 CSS 实现：`@property` 将颜色变量注册为 `<color>`，再由 `transition-property` 插值。由于 `@property` 的注册作用域是其所在样式表的 tree scope，而 WC 产物把样式注入 shadow root——Chrome 下该处注册不生效，未注册的自定义属性不可插值——因此主题切换在 WC 形态 SHALL 默认退化为即时切换，且 MUST NOT 报错。

产物 SHALL 提供 `enableThemeTransition()`，把组件样式中的 `@property` 注册补注入文档级，使主题过渡在 shadow 内的元素上生效；该函数 SHALL 幂等。文档 MUST 说明其代价：注册作用于整个文档，本库变量名不带前缀，宿主若将同名变量用于非颜色值会静默失效。基于 WAAPI 的 FLIP 路径（`colOrderChange` / `rowOrderChange` / `rowExpand`）SHALL 无需该开关即可工作。

#### Scenario: 未开启时主题切换为硬切

- **WHEN** 未调用 `enableThemeTransition()`，宿主把 `theme` 由 `light` 改为 `dark`
- **THEN** 颜色直接跳到目标主题值，密集采样观察不到中间色，且控制台无报错

#### Scenario: 开启后出现过渡插值

- **WHEN** 调用 `enableThemeTransition()` 后切换 `theme`
- **THEN** 采样可观察到介于起止主题之间的多帧中间色；重复调用不重复注入样式标签

### Requirement: 插槽能力边界

WC 产物 SHALL 保留静态插槽 `empty` 与 `customBottom`（组件**不存在** `footer` 插槽，表尾由 `footerData` prop 承担），其 light DOM 内容可正常渲染；作用域插槽 `tableHeader` 与 `expand` 在 CE 模式下无法传递 slot props，SHALL NOT 可用。宿主若写出 `slot="tableHeader"` 仍会被分配进对应 `<slot>` 并**静默替换内置渲染**（实测表头标题消失），故 WC 入口 SHALL 在 CE 采纳插槽前摘除这些节点的 `slot` 属性以保持内置渲染可用，并给出一次性开发告警；文档能力差异表 SHALL 说明原因与替代方式。

#### Scenario: 静态插槽内容渲染

- **WHEN** 宿主在 `<stk-table>` 中放置 `slot="empty"` / `slot="customBottom"` 的内容
- **THEN** 对应区域渲染该节点（判据为其参与渲染并生成非零几何盒）

#### Scenario: 作用域插槽名不破坏内置渲染

- **WHEN** 宿主误写 `<template slot="tableHeader">` 作为子节点
- **THEN** 入口摘除其 `slot` 属性，表头仍渲染内置标题，该节点内容不出现，控制台输出一条一次性提示

### Requirement: 类型声明

WC 产物 SHALL 附带手写 TypeScript 声明（`lib-wc/stk-table-wc.d.ts`），定义 `StkTableElement` 接口（含 attribute/property、事件 detail 类型、代理方法与状态）、增强 `HTMLElementTagNameMap`，使 TS 与 React 用户无需桥接库即可获得类型提示。

#### Scenario: TS 环境下类型可用

- **WHEN** TS 项目引入 `stk-table-vue/web-component` 并执行 `document.createElement('stk-table')` 或 JSX `<stk-table />`
- **THEN** 类型推导为 `StkTableElement`，可访问 `columns`、`dataSource`、`initVirtualScroll` 等成员且无类型错误

### Requirement: 构建产物与发布契约

项目 SHALL 提供独立的 WC 构建命令 `npm run build:wc`，产出位于 `lib-wc/` 的 ES 模块 JS 文件与手写 d.ts（无独立 CSS 文件，样式已内联）；`vue` 运行时 SHALL 打入 WC 产物（不 external）；包发布 SHALL 通过 exports 子路径 `"./web-component"` 暴露 WC 产物，且 `files` 包含 `lib-wc`；现有 `npm run build` 与 ES 库产物 SHALL 保持行为不变。

#### Scenario: build:wc 产出完整

- **WHEN** 执行 `npm run build:wc`
- **THEN** `lib-wc/` 下生成 JS 与 d.ts 文件，JS 文件可直接在浏览器 `<script type="module">` 中加载且无需宿主提供 Vue

#### Scenario: 现有构建不受影响

- **WHEN** 执行 `npm run build`
- **THEN** `lib/` 产物与改动前一致（vue 仍外部化、产出 style.css），`docs-demo` 与既有 Vue 用法不受影响

#### Scenario: 包子路径可导入

- **WHEN** 消费者通过 `import 'stk-table-vue/web-component'` 引入
- **THEN** 解析到 `lib-wc` 下的 WC 产物，且 `vue` 无需作为消费者的依赖

### Requirement: WC 产物能力边界

WC 产物 SHALL NOT 导出或提供以下能力：`VirtualTree` / `VirtualTreeSelect` 组件（依赖 Teleport 跨 Shadow 边界）、自定义单元格工厂（`createFilterCell` / `createEditableCell` / `createCheckboxCell` / `createNumberCell` / `createChangeCell`）、Vue 2.7 兼容；文档能力差异表 SHALL 明确列出不支持项、原因与建议替代方案。

#### Scenario: 能力差异表覆盖不支持项

- **WHEN** 用户查阅「非 Vue 集成」章节的能力差异表
- **THEN** 表中列出 Tree / TreeSelect / 自定义单元格工厂 / Vue 2.7 的不支持状态、原因与替代建议

### Requirement: 宿主尺寸契约

WC 形态下能自然拿到宿主盒子的是 `<stk-table>` 元素本身，而滚动容器位于 shadow root 内部、不继承宿主尺寸。WC 产物 SHALL 注入宿主样式（`:host{display:block}`，并令内部滚动容器填满宿主），使「用 CSS 给 `<stk-table>` 设置宽高」成为可用且被文档明示的尺寸契约。宿主未给定高度时可视区按内容全高计算，虚拟滚动 SHALL 退化为渲染全部行——文档 MUST 说明该后果。

#### Scenario: 宿主设置高度后虚拟滚动生效

- **WHEN** 宿主用 CSS 设 `stk-table { display:block; width:900px; height:460px }` 并赋 1 万行数据且开启 `virtual`
- **THEN** shadow 内滚动容器高度为 460px，DOM 中只渲染可视窗口行数（远小于总行数），滚动可驱动窗口重算

### Requirement: 属性赋值顺序约束

Vue 自定义元素的 property setter 在每次赋值时同步触发一次组件更新。文档 SHALL 明确要求：标量与开关类 props（尤其 `rowKey`）先于大数组（`dataSource`）赋值。否则会在虚拟窗口生效前渲染全量 DOM 阻塞主线程；且 `rowKey` 晚于 `dataSource` 时行键按当时的空值生成为随机串，使 `setCurrentRow` / `setHighlightDimRow` 等按业务键的调用静默失效。

#### Scenario: 先赋 rowKey 后赋数据

- **WHEN** 宿主依次执行 `el.rowKey = 'id'` 与 `el.dataSource = rows`
- **THEN** 行键取 `id` 字段值，`el.setHighlightDimRow([3])` 命中该行并播放动画

#### Scenario: 顺序颠倒的后果可复现

- **WHEN** 宿主先赋 `dataSource` 再赋 `rowKey`
- **THEN** 行键为随机串，按业务键调用实例方法不产生效果
