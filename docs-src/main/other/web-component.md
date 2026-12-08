# 非 Vue 集成

`stk-table-vue/web-component` 把表格封装为原生自定义元素 `<stk-table>`，**自带 Vue 运行时**，因此可以在 React、Angular、Svelte 或纯 JS 项目里直接使用，不需要任何桥接库。

::: info 前置条件
- 仅支持 **Vue 3** 构建产物：`defineCustomElement` 是 Vue 3 的 API，Vue 2.7 形态下不可用（见[能力差异](#能力差异表)）。
- 产物为自包含 ES Module：`lib-wc/stk-table-wc.js`，零外部依赖。
- 需要现代浏览器的 Custom Elements v1 / Shadow DOM 支持（构建目标 `chrome84`）。
:::

## 快速开始（原生 JS）

下面是一个可直接保存运行的 `index.html`。`import` 一行的取法取决于你是否使用打包器：

- **有 Vite / Rollup / esbuild**：直接写裸模块名 `import 'stk-table-vue/web-component';`
- **无构建工具**：把 `node_modules/stk-table-vue/lib-wc/stk-table-wc.js` 拷到站点目录，改成 `import './stk-table-wc.js';`

```html
<!DOCTYPE html>
<html lang="zh">
<head>
<meta charset="utf-8" />
<title>stk-table · 原生 JS</title>
<style>
    /* ★ 尺寸契约：宿主必须显式拿到宽高，否则虚拟滚动退化为全量渲染 */
    stk-table {
        display: block;
        width: 900px;
        height: 460px;
    }
</style>
</head>
<body>
    <!-- 标量/开关写成 kebab-case attribute：天然早于任何 JS 赋值 -->
    <stk-table stripe virtual scrollbar row-height="28" row-key="id">
        <!-- 静态插槽：light DOM 直接可用 -->
        <div slot="empty">暂无数据</div>
    </stk-table>

    <script type="module">
        // 模块加载即注册 <stk-table>（defineStkTable 在入口内幂等执行）
        import 'stk-table-vue/web-component';

        const el = document.querySelector('stk-table');

        // ★ 赋值顺序契约：数组/对象只能用 property 赋值，且放在标量之后
        el.columns = [
            { title: 'Name', dataIndex: 'name', width: 200, sorter: true },
            { title: 'Age', dataIndex: 'age', width: 120, align: 'right', sorter: true },
            { title: 'Address', dataIndex: 'address', width: 300 },
        ];
        el.dataSource = Array.from({ length: 10000 }, (_, i) => ({
            id: i,
            name: 'name-' + i,
            age: i % 99,
            address: 'address-' + i,
        }));

        // ★ 事件：detail 是 Vue emit 的「参数数组」，顺序与 Vue 版完全一致
        el.addEventListener('sort-change', e => {
            const [col, order, data] = e.detail; // [col, order, data, sortConfig]
            console.log('sort-change', col?.dataIndex, order, data.length);
        });

        // ★ 实例方法：defineExpose 的成员已代理到元素上
        el.scrollTo({ top: 3000 });
        console.log('当前渲染行数', el.shadowRoot.querySelectorAll('tbody tr').length);
    </script>
</body>
</html>
```

::: tip TypeScript
从同一子路径取类型即可：`import type { StkTableElementLike, StkTableEventDetails } from 'stk-table-vue/web-component';`。
元素标签已注册进 `HTMLElementTagNameMap`，所以 `document.querySelector('stk-table')` 会被推断为带全部 props / 方法的类型。自定义行类型用 `el as StkTableElementLike<MyRow>`。
:::

实时示例（Basic / Sort / VirtualY / Theme 四种用法，与文档站自身的 Vue 组件同页共存）见 [Web Component 示例](/demos/web-component)。

## 尺寸与赋值顺序

这两条是 WC 形态唯一容易踩的坑，且都是**静默失效**（不报错，只是变慢或行为不对）。

### 1. 宿主必须显式给宽高

Vue 形态下你把宽高写在组件根元素上；WC 形态下你能控制的是 `<stk-table>` 宿主，而 shadow 内的滚动容器不会自动继承宿主尺寸。未给宽高时容器高度等于内容高度——POC 实测 1 万行渲染出 1 万个 `tr`（`clientHeight = scrollHeight = 280028px`），虚拟滚动完全不生效。

产物已内置 `:host { display: block }` 与 `:host > .stk-table { width:100%; height:100% }`，你只需要给宿主尺寸：

```css
stk-table { display: block; width: 100%; height: 460px; }
```

给完尺寸后，同样的 1 万行只渲染可视窗口内的十几到几十行。判断是否生效，看 shadow 内的行数：

```js
el.shadowRoot.querySelectorAll('tbody tr').length; // 应该是视口行数，而不是 dataSource.length
```

::: warning 框架的 scoped 样式命不中动态创建的宿主
如果 `<stk-table>` 是 `document.createElement` 出来的，它不会带上框架给模板元素加的标记（Vue 的 `data-v-*`、Angular 的 emulated encapsulation），于是写在 scoped 样式里的尺寸规则完全不生效——表现就是"明明写了 height，却还是全量渲染"。把尺寸规则放进文档级（非 scoped）样式，或用普通 class 在全局样式里选它。
:::

::: warning 尺寸变更后
`autoResize` 默认为 `true`，容器尺寸变化会自动重算可视区。若你所在的浏览器不支持 `ResizeObserver`，或你在容器不可见时改了尺寸，需要手动调用 `el.initVirtualScroll()`。
:::

### 2. 赋值顺序

Vue 的自定义元素运行时在**每次 property 赋值**时同步触发一次更新（`@vue/runtime-dom` 的 `_setProp` → `if (shouldUpdate && this._instance) this._update()`）。于是：

- 先赋 `dataSource` 再赋 `virtual`：在虚拟窗口生效之前就把 1 万行全量渲染进 DOM，主线程直接冻结；
- `rowKey` 晚于 `dataSource`：行键按"当时的 `rowKey`"（默认 `''`）生成为随机串，之后 `setHighlightDimRow` / `setCurrentRow` 用真实键**静默取不到行**。

正确写法（attribute 天然最早，其次是标量 property，数组放最后）：

```js
// ✅
el.rowKey = 'id';
el.columns = columns;
el.dataSource = rows;

// ❌ 会先全量渲染一次，且行键变成随机串
el.dataSource = rows;
el.rowKey = 'id';
```

::: tip
元素**尚未插入文档**时赋值不会触发渲染（此时 `_instance` 还不存在，值只写进内部 props）。批量初始化建议 `createElement` → 赋完所有值 → `appendChild`，一次挂载到位。
:::

## attribute 与 property

::: warning 这是 Vue 自定义元素运行时的行为
以下语义由 `defineCustomElement` 提供，不是本库自己实现的转换，升级 Vue 时需重新验证。
:::

| 值类型 | attribute | property | 说明 |
| --- | --- | --- | --- |
| string / number / boolean | ✅ kebab-case | ✅ camelCase | `stripe`、`virtual`、`row-height="28"`、`theme="dark"` |
| 数组 / 对象 / 函数 | ❌ | ✅ | `columns`、`dataSource`、`sortConfig`、`rowClassName`、`customCell` |
| boolean | 存在即 `true`，移除即 `false` | 赋 `true` 会写回空值 attribute | `<stk-table stripe>` == `el.stripe = true` |

补充三条实测语义：

- **标量 property 会回写 attribute**（`el.theme = 'dark'` → `theme="dark"`），数组/对象值不回写。因此**不要**依赖"读 attribute 判断当前值"，请读 property。
- **boolean attribute 只有"空串"和"与属性名同名"会被转成 `true`**（Vue 的 props 布尔转换），移除 attribute 才是 `false`。写 `stripe="false"` 得到的是非空字符串 `'false'`，仍然按真值生效——需要关闭时请 `removeAttribute`。
- **`Number` 类型的 prop 走 attribute 时会自动转数字**：`row-height="28"` 得到的是 `28` 而不是 `'28'`。

```js
el.setAttribute('row-height', '36'); // ✅ 标量
el.setAttribute('data-source', '[]'); // ❌ 数组不能用 attribute
el.dataSource = [];                   // ✅
el.removeAttribute('stripe');         // ✅ 关闭布尔开关（而不是 setAttribute('stripe','false')）
```

## 事件映射

Vue 侧的每个 `emit` 都会派发为一个 `CustomEvent`：

| 规则 | 说明 |
| --- | --- |
| 事件名 | 保留 kebab-case，与 Vue 版一致（`sort-change`、`area-selection-change`） |
| `scroll` / `scroll-x` | 元素上改名为 `stk-scroll` / `stk-scroll-x` 派发（避免与原生滚动混淆）；原始 `scroll` CustomEvent 已被拦下，宿主监听 `scroll` 只会收到原生事件 |
| `event.detail` | **Vue emit 参数按顺序打包成的数组** |
| `bubbles` / `composed` | 均为 `false` |

### detail 是数组，不是对象

```js
// Vue 版：emit('sort-change', col, order, data, sortConfig)
el.addEventListener('sort-change', e => {
    e.detail.length;              // 4
    const [col, order, data, sortConfig] = e.detail;
});

// Vue 版：emit('row-click', ev, row, { rowIndex })
el.addEventListener('row-click', e => {
    const [mouseEvent, row, { rowIndex }] = e.detail;
});
```

全部事件与其 `detail` 元组类型见 `StkTableEventDetails`（`stk-table-vue/web-component` 导出），例如：

```ts
'sort-change': [StkTableColumn<DT> | null, Order, DT[], SortConfig<DT>];
'row-click': [MouseEvent, DT, { rowIndex: number }];
'current-change': [MouseEvent | null, DT | undefined, { select: boolean }];
'area-selection-change': [AreaSelectionRange[]];
'stk-scroll': [Event, { startIndex: number; endIndex: number }];
```

::: warning 监听必须绑在元素自身
`bubbles: false` 且 `composed: false`，事件不会冒泡到父级、也不会穿越 Shadow 边界。`document.addEventListener('sort-change', ...)` 与在容器上代理监听都收不到。
:::

### v-model 没有语法糖

Vue 版的 `v-model:columns` 对应的事件 `update:columns` 会以同名 `CustomEvent` 派发，`detail[0]` 即更新后的列数组：

```js
el.addEventListener('update:columns', e => {
    el.columns = e.detail[0]; // 自己写回，等价于 v-model:columns
});
```

## 实例方法

`defineExpose` 暴露的方法与状态由运行时**直接代理到元素上**，ref 已解包（`el.sortCol` 读到的是值而不是 `ComputedRef`），无需 `.$`、`.value` 或 `getInstance()`：

```js
el.scrollTo({ top: 1200 });
el.setSorter('age', 'asc');
el.setCurrentRow(3);                  // 传 rowKey 或行对象均可
el.setHighlightDimRow([1, 2, 3]);
el.getSelectedArea();                 // { rows, cols, ranges }
el.getTableData();                    // 当前工作数据
el.initVirtualScroll();               // 容器尺寸变了之后重算可视区
console.log(el.sortCol, el.sortStates); // 状态是只读语义，请勿直接赋值
```

方法清单与参数见 [Expose 实例方法](/main/api/expose)。

::: warning `setHighlightDimRow` / `setCurrentRow` 按真实键取不到行
几乎都是因为 `rowKey` 晚于 `dataSource` 赋值，见[赋值顺序](#2-赋值顺序)。
:::

## 主题

三条互不冲突的路径。

### `theme` attribute

```html
<stk-table theme="dark"></stk-table>
```

对应 shadow 内 `.stk-table.dark` / `.stk-table.light`，与 Vue 版一致。

### `--stk-*` CSS 变量

组件内部变量原先只在 shadow 内声明，宿主写 `--border-color` 会被元素自身的同名声明覆盖。因此样式层加了一层 **`--stk-*` 别名**（`--stk-border-color`、`--stk-td-bgc`、`--stk-th-bgc`、`--stk-highlight-color`、`--stk-tree-guide-color`、`--stk-row-height` ……），自定义属性可以穿越 Shadow 边界继承，写在宿主或任意祖先上都会生效：

```css
stk-table {
    --stk-border-color: #2b3a4d;
    --stk-td-bgc: #10161f;
    --stk-th-bgc: #1a2330;
    --stk-th-color: #9fd3ff;
}
```

::: warning 一个别名值同时作用于两套配色
别名是**单一入口**：`--stk-td-bgc` 会同时替换亮色与暗色的默认值，无法表达"亮色用 A、暗色用 B"。需要按主题分别给色，请把别名写在带主题类名的外层容器上，自己切换容器类名：

```css
.app-dark stk-table { --stk-td-bgc: #10161f; }
.app-light stk-table { --stk-td-bgc: #fff; }
```

:::

可用的别名可在产物样式里检索 `--stk-` 前缀，与 Vue 版变量名一一对应（`--stk-xxx` → `--xxx`）。

### `::part()`

shadow 内导出的部件：`container`（滚动容器 `.stk-table`）、`table`（`table.stk-table-main`）、`scrollbar` / `scrollbar-vertical` / `scrollbar-horizontal`、`no-data`。

```css
stk-table::part(scrollbar) { background: #ff6b6b; opacity: 1; }
stk-table::part(container) { outline: 2px solid #0a84ff; }
stk-table::part(table) { font-variant-numeric: tabular-nums; }
```

::: tip
`::part()` 只能命中**带 `part` 属性的元素本身**，命不中它的子孙。要改单元格样式请用 `--stk-*` 变量，或直接用 Vue 版 + CSS 类。
:::

### 主题切换动画（需显式开启）

Vue 形态下主题切换默认带过渡：`@property` 把 `--border-color`、`--td-bgc` 等注册为 `<color>`，`transition-property` 因而可以插值。

WC 形态下**默认是硬切**。原因不在 View Transitions，而在 `@property` 的注册作用域是它所在样式表的 tree scope——产物把样式注入 shadow root，那里的 `@property` 在 Chrome 下不会生效，未注册的自定义属性不可插值，过渡就静默消失了。

```js
import { enableThemeTransition } from 'stk-table-vue/web-component';

enableThemeTransition(); // 把 @property 补注入文档级，主题切换即可插值
```

实测对比（同一元素上密集采样 `background-color`）：不调用只有 2 个取值、0 帧中间色；调用后出现 16 个取值、14 帧中间色。

::: warning 这是一个有全局代价的开关
注册作用于**整个文档**，而本库的变量名不带前缀（`--border-color`、`--td-bgc`…）。注册后这些名字在全页面被固定为 `<color>` 类型并带上 `initial-value`；如果宿主页面把同名变量用作非颜色值（比如整条 `box-shadow` 或渐变），那处会静默失效。只在你能接受这一影响时调用，且它幂等、无法撤销。
:::

三个 FLIP 开关（`colOrderChange` / `rowOrderChange` / `rowExpand`）基于 Web Animations API，同树工作，在 WC 下无需任何处理即可用。
## 插槽能力边界

| 插槽 | WC 形态 | 说明 |
| --- | --- | --- |
| `empty` | ✅ | light DOM 静态内容，`<div slot="empty">…</div>` |
| `customBottom` | ✅ | 同上，渲染在表格底部 |
| `tableHeader` | ❌ | 作用域插槽（slot props 为 `{col}`） |
| `expand` | ❌ | 作用域插槽（slot props 为 `{row, col}`） |

::: warning 为什么作用域插槽必须"屏蔽"而不是"降级"
light DOM 无法将 slot props 传进模板，但宿主写的节点仍会被浏览器分配进同名 `<slot>`，从而把内置渲染整个替换掉——结果是**表头标题/展开行内容静默变空白**，比直接报"不支持"更糟。因此 WC 入口在插槽采纳前摘掉这两个节点的 `slot` 属性，保住内置渲染，并给出一次性 `console.warn`。
:::

替代方案：

- 表头标题需要定制 → 直接改 `columns[].title`（可用字符串以外的纯文本预处理），或回退 Vue 版用 `tableHeader` / `customHeaderCell`。
- 展开行内容 → 用 `expandConfig` 的既有配置项；需要自定义内容时回退 Vue 版。
- 表尾合计 → 用 `footerData` prop（**没有** `footer` 插槽，Vue 版同样没有）。

## React 封装范式

不需要桥接库。要点只有三条：**属性在 `useEffect` 里赋值**、**事件用 `addEventListener`**、**尺寸用 CSS**。React 的 `onXxx` 属性不认识 CustomEvent（`detail` 取不到），写在 JSX 上的布尔开关又会被渲染成 `virtual="true"` 这类非空字符串，所以统一走 property 最稳。

```tsx
import { useEffect, useRef } from 'react';
import type { StkTableElementLike } from 'stk-table-vue/web-component';
import 'stk-table-vue/web-component';
import './table.css';

type Row = { id: number; name: string; age: number };

export function StkTable({
    columns,
    dataSource,
    onSortChange,
}: {
    columns: StkTableElementLike['columns'];
    dataSource: Row[];
    onSortChange?: (detail: [unknown, unknown, Row[], unknown]) => void;
}) {
    const ref = useRef<StkTableElementLike<Row>>(null);

    // 标量 → rowKey → 大数组，顺序即契约
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        el.virtual = true;
        el.rowHeight = 28;
        el.rowKey = 'id'; // 必须先于 dataSource
        el.columns = columns;
        el.dataSource = dataSource;
    }, [columns, dataSource]);

    useEffect(() => {
        const el = ref.current;
        if (!el || !onSortChange) return;
        const handler = (e: CustomEvent) => onSortChange(e.detail as never);
        // bubbles:false —— 只能绑在元素自身
        el.addEventListener('sort-change', handler);
        return () => el.removeEventListener('sort-change', handler);
    }, [onSortChange]);

    return <stk-table ref={ref} />;
}
```

```css
/* table.css —— 尺寸契约；CSS 变量也可以走 React 的 style={{ '--stk-td-bgc': '#10161f' }} */
stk-table {
    display: block;
    width: 100%;
    height: 460px;
}
```

::: tip
- 想让 ref 拿到精确类型，可在项目里补一句声明：`declare global { namespace JSX { interface IntrinsicElements { 'stk-table': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> } } }`（产物已声明 `HTMLElementTagNameMap`，但 JSX 不读它）。
- Angular 的模板对未知元素会报 `unknown property`，把属性赋值放进 `@ViewChild` + `ngAfterViewInit`，或加 `CUSTOM_ELEMENTS_SCHEMA`。
:::

## 能力差异表

| 能力 | Vue 版 | WC 版 | 原因 | 替代方案 |
| --- | --- | --- | --- | --- |
| 基础渲染 / 虚拟滚动 X·Y / 排序 / 固定列 / 树形 / 行展开 / 列宽调整 / 行·列拖拽 / 区域选取 / 高亮动画 / 单元格合并 / 主题 / `footerData` / `::part()` | ✅ | ✅ | 组件能力本身不依赖 Vue 模板语法。区域选取 feature 已在 WC 入口内 `registerFeature(useAreaSelection)` 预注册，宿主无需任何配置 | — |
| 静态插槽 `empty` / `customBottom` | ✅ | ✅ | 原生 slot 分配 | light DOM 直接写子节点 |
| 作用域插槽 `tableHeader` / `expand` | ✅ | ❌ | light DOM 无法传递 slot props；入口会摘掉其 `slot` 属性并告警以保住内置渲染 | 改 `columns[].title` / `expandConfig`，或回退 Vue 版 |
| `VirtualTree` / `VirtualTreeSelect` | ✅（`stk-table-vue/src/*`） | ❌ | WC 入口只注册 `<stk-table>`；且 `VirtualTreeSelect` 的下拉用 `Teleport` 渲染到 `body`，而组件样式只注入 shadow root，脱离边界即失去样式 | 树形用 `<stk-table>` 的 `treeConfig`；需要独立树控件请回退 Vue 版 |
| `createFilterCell` / `createEditableCell` / `createCheckboxCell` / `createNumberCell` / `createChangeCell` | ✅ | ❌ | WC 入口刻意不引 `src/StkTable/index.ts`，避免把自定义单元格实现打进本应自包含的产物 | 文本格式在数据侧预处理（`dataSource` 里直接放展示串）；空值占位用 `emptyCellText` 回调；筛选/编辑自行实现或用 `update:columns` 同步 |
| `customCell` / `customHeaderCell` | ✅ | ❌ | 需要一个 Vue 组件对象；产物不导出 Vue 的 `h` 等工具，非 Vue 宿主无法构造 | 同上 |
| `viewTransition.theme`（主题切换过渡） | ✅ 默认生效 | ⚠️ 需显式开启 | 主题过渡是纯 CSS：`@property` 把变量注册为 `<color>` 后靠 `transition-property` 插值。而 `@property` 的注册作用域是样式表所在 tree scope，产物把样式注入 shadow root，其中的注册在 Chrome 下不生效 → 未注册变量不可插值，主题硬切 | 调用 `enableThemeTransition()` 把 `@property` 补注入文档级即可生效（实测出现 14 帧中间色）。代价：注册作用于整个文档，而本库属性名不带前缀，若宿主把 `--border-color` 等用作非颜色值会静默失效；`colOrderChange` / `rowOrderChange` / `rowExpand` 走 WAAPI，同树工作，无需任何开关 |
| `v-model:columns` | ✅ | ⚠️ 无语法糖 | 模板糖不存在于 DOM 世界 | 监听 `update:columns`，自己写回 `el.columns` |
| Vue 2.7 | ✅ | ❌ | `defineCustomElement` 是 Vue 3 独有 API | Vue 2.7 继续用 ES 产物 + 手动 `Vue.component` |
| 体积 | 外部依赖 `vue`（可 tree-shake） | `lib-wc/stk-table-wc.js` ≈ 449 kB / gzip ≈ 117 kB，**含 Vue 运行时** | 必须自包含，宿主没有 Vue | Vue 宿主请继续用 `stk-table-vue` 的 ES 产物 |

## 多版本共存

页面同时加载两份不同版本的 WC 产物时（例如旧页面已引 1.2.x，新模块又引 1.3.x），`stk-table` 这个名字**只能属于一个实现**：先注册的生效，后加载的那份不会覆盖它。

产物在模块加载时对此给出告警，不会静默失败：

```
[stk-table] 标签 <stk-table> 已被其他实现（OldFake）注册，本次加载的产物未生效。
```

看到这条告警时，`<stk-table>` 上赋 `columns` / `dataSource` 都不会渲染——渲染的是占用者。需要真正并行时，给新版本另起标签名：

```js
import { defineStkTable } from 'stk-table-vue/web-component';

defineStkTable('stk-table-v2'); // 与已存在的 <stk-table> 并行
```

注意：

- 自定义元素规范规定**一个构造器只能 `define` 一次**，因此每个新标签名都会得到一个新建的元素类，功能与默认标签一致。
- 手写 d.ts 的 `HTMLElementTagNameMap` 只增强默认名 `stk-table`，别名标签需自行断言类型：`document.createElement('stk-table-v2') as StkTableElement`。
- 同一个 Vue 应用里请只走一种形态：Vue 宿主用 `stk-table-vue`，不要同时引 `stk-table-vue/web-component`，否则页面会有两份 Vue 运行时。

## 构建与体积

产物已经发布在 npm 包内，**正常情况不需要自己构建**。只有在改源码或做定制打包时才用到：

```sh
$ npm run build:wc   # vite build --config vite.config.wc.ts → lib-wc/stk-table-wc.js
```

与 Vue 产物构建的三点差异：

1. **不 external `vue`**：Vue 运行时打进产物，所以 `<stk-table>` 在非 Vue 宿主里零依赖可用；
2. **不产出独立 CSS**：样式在入口以 `?inline` 编译为字符串，交给 `defineCustomElement({ styles })` 注入 shadow root，因此**没有** `style.css` 需要引；
3. **必须 `define` 掉 `process.env.NODE_ENV`**：Vite 在 lib 模式下故意保留这个表达式，交给消费方打包器替换。浏览器里没有 `process`，直接自行打包这份源码会得到 `process is not defined`。所以定制打包时请显式补上：

```ts
// 自行二次打包 / 走 CDN 构建时的必需项
define: { 'process.env.NODE_ENV': JSON.stringify('production') }
```

类型声明 `lib-wc/stk-table-wc.d.ts` 为**手写入库**（`defineCustomElement` 的包装类型推断不可靠），因此 `build:wc` 关闭了 `emptyOutDir`。

::: tip 混用
同一页面里同时存在 Vue 组件与 `<stk-table>` 是可行的（文档站的示例页即是这种混用）。注意两者各自带一份 Vue 运行时，体积叠加，生产环境建议按页面隔离。
:::

## 相关

- [Web Component 示例](/demos/web-component)
- [Expose 实例方法](/main/api/expose)
- [Emits 事件](/main/api/emits)
- [Slots 插槽](/main/api/slots)
- [开始](/main/start/start)
