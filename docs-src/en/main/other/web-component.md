# Non-Vue Integration

`stk-table-vue/web-component` wraps the table as a native custom element, `<stk-table>`, and **ships its own Vue runtime**. That means it works in React, Angular, Svelte or plain JS projects with no bridge library at all.

::: info Prerequisites
- Only the **Vue 3** build is supported: `defineCustomElement` is a Vue 3 API, so Vue 2.7 is not available (see [capability differences](#capability-differences)).
- The bundle is a self-contained ES Module: `lib-wc/stk-table-wc.js`, zero external dependencies.
- Requires Custom Elements v1 / Shadow DOM (build target `chrome84`).
:::

## Quick start (plain JS)

The `index.html` below can be saved and run as-is. How you write the `import` line depends on whether you use a bundler:

- **Vite / Rollup / esbuild**: use the bare specifier `import 'stk-table-vue/web-component';`
- **No build tooling**: copy `node_modules/stk-table-vue/lib-wc/stk-table-wc.js` next to your page and use `import './stk-table-wc.js';`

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
Types come from the same subpath: `import type { StkTableElementLike, StkTableEventDetails } from 'stk-table-vue/web-component';`.
The tag is registered in `HTMLElementTagNameMap`, so `document.querySelector('stk-table')` is inferred with all props and methods. For a custom row type use `el as StkTableElementLike<MyRow>`.
:::

Live examples (Basic / Sort / VirtualY / Theme, on the same page as the docs site's own Vue components) are in the [Web Component demo](/en/demos/web-component).

## Sizing and assignment order

These two are the only real traps in WC mode, and both fail **silently** — no error, just slow or wrong behaviour.

### 1. The host must have an explicit width/height

In Vue you put the size on the component root. In WC mode what you control is the `<stk-table>` host, and the scroll container inside the shadow root does not inherit it. Without a height the container becomes as tall as its content — in the POC, 10,000 rows rendered 10,000 `tr` elements (`clientHeight = scrollHeight = 280028px`) and virtual scrolling did nothing.

The bundle already ships `:host { display: block }` and `:host > .stk-table { width:100%; height:100% }`; you only need to size the host:

```css
stk-table { display: block; width: 100%; height: 460px; }
```

Once sized, the same 10,000 rows render only the dozen-or-so rows in the window. To check that it works, count the rows inside the shadow root:

```js
el.shadowRoot.querySelectorAll('tbody tr').length; // should be the window size, not dataSource.length
```

::: warning Scoped framework styles miss a dynamically created host
If `<stk-table>` comes from `document.createElement`, it carries none of the markers frameworks add to template elements (Vue's `data-v-*`, Angular's emulated encapsulation), so a sizing rule written in scoped style simply never applies — you set a height and still get a full render. Put the sizing rule in a document-level (non-scoped) stylesheet, or select a plain class globally.
:::

::: warning After a resize
`autoResize` defaults to `true`, so the visible area is recomputed automatically when the container size changes. If your browser has no `ResizeObserver`, or you resized while the container was hidden, call `el.initVirtualScroll()` yourself.
:::

### 2. Assignment order

The Vue custom-element runtime triggers a **synchronous update on every property assignment** (`@vue/runtime-dom`, `_setProp` → `if (shouldUpdate && this._instance) this._update()`). Therefore:

- Assigning `dataSource` before `virtual` renders all 10,000 rows into the DOM before the virtual window exists, and the main thread freezes;
- Assigning `rowKey` after `dataSource` generates row keys from the `rowKey` in effect at that moment (default `''`), producing random internal keys — afterwards `setHighlightDimRow` / `setCurrentRow` with the real keys **silently match nothing**.

Correct order (attributes come first for free, then scalar properties, arrays last):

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
Assigning while the element is **not yet in the document** does not render (there is no `_instance` yet, values only go into the internal props). For bulk init, do `createElement` → set everything → `appendChild`, so it mounts once with the final state.
:::

## attribute vs property

::: warning This is Vue's custom-element runtime behaviour
Everything below is provided by `defineCustomElement`, not by a converter in this library. Re-verify it when upgrading Vue.
:::

| Value type | attribute | property | Notes |
| --- | --- | --- | --- |
| string / number / boolean | ✅ kebab-case | ✅ camelCase | `stripe`, `virtual`, `row-height="28"`, `theme="dark"` |
| array / object / function | ❌ | ✅ | `columns`, `dataSource`, `sortConfig`, `rowClassName`, `customCell` |
| boolean | present = `true`, removed = `false` | assigning `true` writes an empty attribute back | `<stk-table stripe>` == `el.stripe = true` |

Three more measured behaviours:

- **Assigning a scalar property writes the attribute back** (`el.theme = 'dark'` → `theme="dark"`); array/object values are not written back. So do **not** read the attribute to know the current value — read the property.
- **A boolean attribute only becomes `true` for the empty string and for a value equal to the attribute name** (Vue's boolean prop casting). Removing it is what yields `false`. `stripe="false"` is the non-empty string `'false'` and still behaves as truthy — use `removeAttribute` to turn a flag off.
- **`Number` props are converted when set through an attribute**: `row-height="28"` yields `28`, not `'28'`.

```js
el.setAttribute('row-height', '36'); // ✅ 标量
el.setAttribute('data-source', '[]'); // ❌ 数组不能用 attribute
el.dataSource = [];                   // ✅
el.removeAttribute('stripe');         // ✅ 关闭布尔开关（而不是 setAttribute('stripe','false')）
```

## Event mapping

Every Vue `emit` is dispatched as a `CustomEvent`:

| Rule | Meaning |
| --- | --- |
| Event name | kebab-case preserved, identical to the Vue version (`sort-change`, `area-selection-change`) |
| `scroll` / `scroll-x` | Renamed to `stk-scroll` / `stk-scroll-x` on the element (to avoid clashing with native scrolling); the original `scroll` CustomEvent is suppressed, so listening to `scroll` only ever yields native events |
| `event.detail` | **The Vue emit arguments, packed into an array in order** |
| `bubbles` / `composed` | Both `false` |

### detail is an array, not an object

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

All events and their `detail` tuple types are declared in `StkTableEventDetails` (exported from `stk-table-vue/web-component`), for example:

```ts
'sort-change': [StkTableColumn<DT> | null, Order, DT[], SortConfig<DT>];
'row-click': [MouseEvent, DT, { rowIndex: number }];
'current-change': [MouseEvent | null, DT | undefined, { select: boolean }];
'area-selection-change': [AreaSelectionRange[]];
'stk-scroll': [Event, { startIndex: number; endIndex: number }];
```

::: warning Listeners must be attached to the element itself
`bubbles: false` and `composed: false` — the events neither bubble up nor cross the shadow boundary. `document.addEventListener('sort-change', ...)` or delegating from a wrapper will never fire.
:::

### There is no v-model sugar

The event behind Vue's `v-model:columns`, `update:columns`, is dispatched under the same name; `detail[0]` is the updated column array:

```js
el.addEventListener('update:columns', e => {
    el.columns = e.detail[0]; // 自己写回，等价于 v-model:columns
});
```

## Instance methods

Everything in `defineExpose` is **proxied directly onto the element** by the runtime, with refs unwrapped (`el.sortCol` gives you the value, not a `ComputedRef`). No `.$`, no `.value`, no `getInstance()`:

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

The full list with parameters lives in [Expose](/en/main/api/expose).

::: warning setHighlightDimRow / setCurrentRow can't find the row
That is almost always because `rowKey` was assigned after `dataSource`. See [assignment order](#2-assignment-order).
:::

## Theming

Three paths that do not conflict.

### `theme` attribute

```html
<stk-table theme="dark"></stk-table>
```

Maps to `.stk-table.dark` / `.stk-table.light` inside the shadow root, exactly like the Vue version.

### `--stk-*` CSS variables

The component's internal variables used to be declared only inside the shadow root, so a host-side `--border-color` was overridden by the element's own declaration. The stylesheet therefore adds a **`--stk-*` alias layer** (`--stk-border-color`, `--stk-td-bgc`, `--stk-th-bgc`, `--stk-highlight-color`, `--stk-tree-guide-color`, `--stk-row-height`, …). Custom properties inherit across the shadow boundary, so setting them on the host or any ancestor works:

```css
stk-table {
    --stk-border-color: #2b3a4d;
    --stk-td-bgc: #10161f;
    --stk-th-bgc: #1a2330;
    --stk-th-color: #9fd3ff;
}
```

::: warning One alias value feeds both palettes
The alias is a **single entry point**: `--stk-td-bgc` replaces the default of the light and dark palettes at once, so "colour A in light, colour B in dark" cannot be expressed. To theme per palette, put the aliases on a themed container whose class you toggle yourself:

```css
.app-dark stk-table { --stk-td-bgc: #10161f; }
.app-light stk-table { --stk-td-bgc: #fff; }
```

:::

You can list the available aliases by searching the bundle stylesheet for the `--stk-` prefix; each maps 1:1 to a Vue-side variable (`--stk-xxx` → `--xxx`).

### `::part()`

Exported parts: `container` (the scroll container `.stk-table`), `table` (`table.stk-table-main`), `scrollbar` / `scrollbar-vertical` / `scrollbar-horizontal`, and `no-data`.

```css
stk-table::part(scrollbar) { background: #ff6b6b; opacity: 1; }
stk-table::part(container) { outline: 2px solid #0a84ff; }
stk-table::part(table) { font-variant-numeric: tabular-nums; }
```

::: tip
`::part()` only matches **the element carrying the `part` attribute**, never its descendants. To style cells use the `--stk-*` variables, or stay on the Vue build with CSS classes.
:::

### Theme-switch animation (opt-in)

In the Vue build the theme switch animates by default: `@property` registers `--border-color`, `--td-bgc` and friends as `<color>`, so `transition-property` can interpolate them.

In the Web Component build it **hard-cuts by default**. The reason is not View Transitions: `@property` registers within the tree scope of its own stylesheet, and the bundle injects styles into the shadow root, where Chrome ignores such registrations. An unregistered custom property cannot interpolate, so the transition silently disappears.

```js
import { enableThemeTransition } from 'stk-table-vue/web-component';

enableThemeTransition(); // re-inject the registrations at document level
```

Measured on the same element by sampling `background-color` densely: without the call there are 2 distinct values and 0 intermediate frames; with it, 16 distinct values and 14 intermediate frames.

::: warning This switch has a global cost
Registration applies to the whole document, and this library's variable names are unprefixed (`--border-color`, `--td-bgc`, …). Once registered, those names are typed as `<color>` document-wide with an `initial-value`; if the host page uses the same names for non-color values (a whole `box-shadow` or gradient, say), that usage breaks silently. Call it only if you accept that, and note it is idempotent and cannot be undone.
:::

The three FLIP switches (`colOrderChange` / `rowOrderChange` / `rowExpand`) use the Web Animations API and work within the same tree, so they need nothing extra in WC mode.
## Slot boundaries

| Slot | In WC | Notes |
| --- | --- | --- |
| `empty` | ✅ | Static light-DOM content, `<div slot="empty">…</div>` |
| `customBottom` | ✅ | Same, rendered below the table |
| `tableHeader` | ❌ | Scoped slot (slot props `{col}`) |
| `expand` | ❌ | Scoped slot (slot props `{row, col}`) |

::: warning Why scoped slots are stripped rather than degraded
Light DOM cannot pass slot props into a template, yet the nodes you write would still be assigned to the matching `<slot>` and replace the built-in rendering entirely — the result is a **silently blank header title / expand row**, which is worse than "unsupported". The WC entry therefore removes the `slot` attribute from those nodes before slot adoption, keeps the built-in rendering intact, and emits a one-time `console.warn`.
:::

Workarounds:

- Custom header titles → set `columns[].title` (plain-text preprocessing), or stay on the Vue build and use `tableHeader` / `customHeaderCell`.
- Expand row content → use the existing `expandConfig` options; for custom content stay on the Vue build.
- Footer summary rows → use the `footerData` prop (**there is no `footer` slot**, in the Vue version either).

## Wrapping it in React

No bridge library needed. Three rules: **assign properties in `useEffect`**, **use `addEventListener` for events**, **size with CSS**. React's `onXxx` props do not know about CustomEvents (you cannot get `detail`), and a boolean flag written in JSX becomes a non-empty string such as `virtual="true"`, so assigning properties is the safe path.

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
- To get an exact ref type, add one declaration to your project: `declare global { namespace JSX { interface IntrinsicElements { 'stk-table': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> } } }` (the bundle declares `HTMLElementTagNameMap`, but JSX does not read it).
- Angular templates complain about `unknown property` on custom elements: do the assignments in `@ViewChild` + `ngAfterViewInit`, or add `CUSTOM_ELEMENTS_SCHEMA`.
:::

## Capability differences

| Capability | Vue | Web Component | Reason | Workaround |
| --- | --- | --- | --- | --- |
| Basic rendering / virtual scroll X·Y / sorting / fixed columns / tree / row expand / column resize / row & column drag / area selection / highlight animation / merge cells / theme / `footerData` / `::part()` | ✅ | ✅ | None of these depend on Vue template syntax. The area-selection feature is pre-registered in the WC entry (`registerFeature(useAreaSelection)`), so hosts need no configuration | — |
| Static slots `empty` / `customBottom` | ✅ | ✅ | Native slot assignment | Write child nodes in light DOM |
| Scoped slots `tableHeader` / `expand` | ✅ | ❌ | Light DOM cannot carry slot props; the entry strips their `slot` attribute and warns to protect the built-in rendering | Use `columns[].title` / `expandConfig`, or stay on the Vue build |
| `VirtualTree` / `VirtualTreeSelect` | ✅ (`stk-table-vue/src/*`) | ❌ | The WC entry only registers `<stk-table>`; and `VirtualTreeSelect` renders its dropdown through `Teleport` into `body`, while component styles are injected into the shadow root only — outside that boundary the dropdown loses its styling | Use `<stk-table>`'s `treeConfig` for trees; for a standalone tree control stay on the Vue build |
| `createFilterCell` / `createEditableCell` / `createCheckboxCell` / `createNumberCell` / `createChangeCell` | ✅ | ❌ | The WC entry deliberately avoids `src/StkTable/index.ts` so the cell implementations are not pulled into a bundle that must stay self-contained | Pre-format display strings in `dataSource`; use the `emptyCellText` callback for placeholders; implement filter/edit yourself or sync via `update:columns` |
| `customCell` / `customHeaderCell` | ✅ | ❌ | Requires a Vue component object; the bundle exports no Vue helpers such as `h`, so a non-Vue host cannot build one | Same as above |
| `viewTransition.theme` (theme-switch transition) | ✅ on by default | ⚠️ requires an explicit opt-in | The theme transition is pure CSS: `@property` registers each variable as `<color>` so `transition-property` can interpolate it. But `@property` registers within the tree scope of its own stylesheet, and the bundle injects styles into the shadow root, where such registrations do not take effect in Chrome → unregistered variables cannot interpolate and the theme hard-cuts | Call `enableThemeTransition()` to re-inject the `@property` blocks at document level (measured: 14 interpolated frames). Cost: registration applies to the whole document and this library's names are unprefixed, so a host using `--border-color` etc. for non-color values breaks silently. `colOrderChange` / `rowOrderChange` / `rowExpand` use WAAPI, work within the same tree, and need no opt-in |
| `v-model:columns` | ✅ | ⚠️ No sugar | Template sugar does not exist in the DOM world | Listen to `update:columns` and write `el.columns` back |
| Vue 2.7 | ✅ | ❌ | `defineCustomElement` is Vue 3 only | Stay on the ES build and register with `Vue.component` |
| Bundle size | `vue` external (tree-shakable) | `lib-wc/stk-table-wc.js` ≈ 449 kB / gzip ≈ 117 kB, **includes the Vue runtime** | It has to be self-contained: the host has no Vue | Vue hosts should keep using the ES build of `stk-table-vue` |

## Running multiple versions

If a page loads two different builds of the WC bundle (say an old 1.2.x script plus a new 1.3.x module), the name `stk-table` can belong to only one of them: the first registration wins and the later bundle does not overwrite it.

The bundle warns at module load instead of failing silently:

```
[stk-table] 标签 <stk-table> 已被其他实现（OldFake）注册，本次加载的产物未生效。
```

If you see this, assigning `columns` / `dataSource` to `<stk-table>` renders nothing useful — you are talking to whoever owns the name. To genuinely run both, give the newer build its own tag:

```js
import { defineStkTable } from 'stk-table-vue/web-component';

defineStkTable('stk-table-v2'); // alongside an existing <stk-table>
```

Notes:

- The custom element spec allows a constructor to be `define`d **once**, so every alias gets a freshly created element class with identical behaviour.
- The hand-written d.ts augments `HTMLElementTagNameMap` for `stk-table` only; assert the type yourself for aliases: `document.createElement('stk-table-v2') as StkTableElement`.
- Within a single Vue app, stick to one form: Vue hosts should use `stk-table-vue`, not also import `stk-table-vue/web-component`, or the page ends up with two Vue runtimes.

## Build and size

The bundle is published inside the npm package — **you normally do not build it**. You only need this when changing the sources or producing a custom bundle:

```sh
$ npm run build:wc   # vite build --config vite.config.wc.ts → lib-wc/stk-table-wc.js
```

Three differences from the Vue build:

1. **`vue` is not externalized**: the Vue runtime is bundled, which is what makes `<stk-table>` dependency-free in a non-Vue host;
2. **No separate CSS file**: styles are compiled to strings with `?inline` in the entry and handed to `defineCustomElement({ styles })` for shadow-root injection, so there is **no** `style.css` to import;
3. **`process.env.NODE_ENV` must be `define`d**: Vite intentionally keeps that expression in lib mode so the consumer's bundler replaces it. Browsers have no `process`, so re-bundling this source yourself yields `process is not defined`. Add it explicitly:

```ts
// 自行二次打包 / 走 CDN 构建时的必需项
define: { 'process.env.NODE_ENV': JSON.stringify('production') }
```

The declaration file `lib-wc/stk-table-wc.d.ts` is **hand-written and checked in** (`defineCustomElement`'s wrapper type inference is unreliable), which is why `build:wc` sets `emptyOutDir: false`.

::: tip Mixing
Vue components and `<stk-table>` can coexist on one page (the demo page of this site does exactly that). Note that each brings its own Vue runtime, so the sizes add up — in production, prefer isolating them per page.
:::

## Related

- [Web Component demo](/en/demos/web-component)
- [Expose](/en/main/api/expose)
- [Emits](/en/main/api/emits)
- [Slots](/en/main/api/slots)
- [Getting Started](/en/main/start/start)
