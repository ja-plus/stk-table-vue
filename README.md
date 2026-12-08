<p align="center">
    <a href="https://ja-plus.github.io/stk-table-vue/">
        <img src="https://raw.githubusercontent.com/ja-plus/stk-table-vue/master/docs-src/public/assets/logo.svg" width="152">
    </a>
    <h3 align='center'>Stk Table Vue</h3>
    <p align="center">
        <a href="https://www.npmjs.com/package/stk-table-vue"><img src="https://img.shields.io/npm/v/stk-table-vue"></a>
        <a href="https://www.npmjs.com/package/stk-table-vue"><img src="https://img.shields.io/npm/dw/stk-table-vue"></a>
        <a href="https://github.com/ja-plus/stk-table-vue/stargazers"><img src="https://img.shields.io/github/stars/ja-plus/stk-table-vue.svg"></a>
        <a href="https://raw.githubusercontent.com/ja-plus/stk-table-vue/master/LICENSE"><img src="https://img.shields.io/npm/l/stk-table-vue"></a>
        <a href="https://github.com/ja-plus/stk-table-vue"><img src="https://img.shields.io/npm/types/stk-table-vue"></a>
    </p>
</p>

**English** | [简体中文](./README.zh.md)

Stk Table Vue(Sticky Table) is a high-performance virtual scrolling table component based on Vue 3 / Vue 2.7.

Smooth performance with tens of thousands of rows. Designed for real-time data display with built-in highlighting and animation effects.

- Vue 3 & Vue 2.7 support
- Virtual scrolling (X & Y axis)
- CSS `sticky` based fixed columns & fixed header
- Multi-level header with horizontal virtual scroll
- Tree table & expandable rows
- Area selection with keyboard navigation
- Cell highlighting with Animation API
- Built-in custom cells: Filter, Editable, Checkbox, Number, Change
- Column resize, header drag, row drag
- Merge cells (virtual mode, huge rowspan / colspan supported)
- Custom scrollbar
- Sortable & filterable
- Theme support (dark / light)
- CSS variables for easy customization
- Based on native `<table>` element
- Zero third-party runtime dependencies


## Documentation
### [Stk Table Vue Official](https://ja-plus.github.io/stk-table-vue/)
### [Stk Table React Official](https://ja-plus.github.io/stk-table-react/)
### [Stk Table Svelte Official](https://ja-plus.github.io/stk-table-svelte/)
### [Stk Table Solid Official](https://ja-plus.github.io/stk-table-solid/)

## 🤖 For AI assistants

If you are wiring this library in through an AI coding assistant (Claude Code / Cursor / Copilot / Qoder, etc.):

1. **Read [`llms.txt`](./llms.txt) first** (published with the npm package at `node_modules/stk-table-vue/llms.txt`) — a quick reference for props / column config / emits / slots / instance methods, plus "constraints & pitfalls" and a self-check list. Its version number is kept strictly in sync with this package.
2. Don't reverse-engineer the API from `src/StkTable/StkTable.vue` or `lib/*.js`.
3. For more detail, fetch the `.md` mirror of the relevant **single page** on the [docs site](https://ja-plus.github.io/stk-table-vue/) (a topic → URL index is at the end of `llms.txt`). Do not fetch `llms-full.txt` (the whole site merged, ~590KB).
4. Authoritative type definitions: `lib/src/StkTable/types/index.d.ts` (Chinese JSDoc included, visible on hover).

To let your AI assistant pick up this cheat sheet without being told, add one line to your project's `AGENTS.md` (or `.cursor/rules/`, `.claude/skills/`):

```markdown
This project uses stk-table-vue. Before writing table code, read node_modules/stk-table-vue/llms.txt instead of reverse-engineering the API from source.
```


## Repo: 
- [Github](https://github.com/ja-plus/stk-table-vue)
- [Gitee](https://gitee.com/japlus/stk-table-vue)

## Demo
[<span style="font-size: 16px;font-weight: bold;">Online Demo in stackblitz</span>](https://stackblitz.com/edit/vitejs-vite-ad91hh?file=src%2FDemo%2Findex.vue)

## Usage
> npm install stk-table-vue

```html
<script setup>
import { StkTable } from 'stk-table-vue'
import { ref, useTemplateRef } from 'vue'
const stkTableRef = ref<InstanceType<typeof StkTable>>();
// or Vue 3.5 useTemplateRef
const stkTableRef = useTemplateRef('stkTableRef');

// highlight row
stkTableRef.value.setHighlightDimRow([rowKey], {
  method: 'css' | 'animation', // default animation
  className: 'custom-class-name', // for method 'css'
  keyframe: [{ backgroundColor: '#aaa' }, { backgroundColor: '#222' }], // same as https://developer.mozilla.org/zh-CN/docs/Web/API/Web_Animations_API/Keyframe_Formats
  duration: 2000,
});
// highlight cell
stkTableRef.value.setHighlightDimCell(rowKey, colDataIndex, {
  method: 'css' | 'animation',
  className: 'custom-class-name', // for method 'css'
  keyframe: [{ backgroundColor: '#aaa' }, { backgroundColor: '#222' }], // for method 'animation'
  duration: 2000,
});

const columns = [
  {title: 'name', dataIndex: 'name'},
  {title: 'age', dataIndex: 'age'},
  {title: 'address', dataIndex: 'address'},
];

const dataSource = [
  {id: 1, name: 'John', age: 32, address: 'New York'},
  {id: 2, name: 'Jim', age: 42, address: 'London'},
  {id: 3, name: 'Joe', age: 52, address: 'Tokyo'},
  {id: 4, name: 'Jack', age: 62, address: 'Sydney'},
  {id: 5, name: 'Jill', age: 72, address: 'Paris'},
]

</script>

<template>
    <StkTable ref='stkTableRef' row-key="id" :data-source="dataSource" :columns="columns"></StkTable>
</template>

```

### Vue2.7 Usage
[Vue2.7 Usage](https://ja-plus.github.io/stk-table-vue/main/start/vue2-usage.html)

## Non-Vue hosts (Web Component)

`<stk-table>` is also shipped as a Web Component, so React / Angular / plain JS / jQuery / micro-frontend hosts can use it with zero Vue on their side.

> npm install stk-table-vue

```html
<script type="module">
import 'stk-table-vue/web-component';

const el = document.createElement('stk-table');
document.body.appendChild(el);

// Size the element: the scroll container lives inside the shadow root and does not
// inherit the host box. Without a height, virtual scrolling degrades to rendering every row.
Object.assign(el.style, { display: 'block', width: '900px', height: '460px' });

// Scalars may be set as attributes; rowKey before dataSource.
el.setAttribute('virtual', '');
el.setAttribute('row-height', '28');
el.rowKey = 'id';

// Arrays / objects / functions must be set as properties.
el.columns = [
    { title: 'Name', dataIndex: 'name', width: 200, sorter: true },
    { title: 'Age', dataIndex: 'age', width: 120 },
];
el.dataSource = Array.from({ length: 10000 }, (_, i) => ({ id: i, name: `name-${i}`, age: i % 99 }));

// Events are CustomEvents; detail is the Vue emit argument array, in order.
el.addEventListener('sort-change', e => {
    const [col, order, data] = e.detail;
    console.log(col, order, data.length);
});

// defineExpose members are proxied onto the element.
el.scrollTo(2800);
</script>
```

Caveats worth knowing before you adopt it:

* Custom events do **not** bubble (`bubbles: false`), so attach listeners to the element itself.
* `scroll` / `scroll-x` are renamed `stk-scroll` / `stk-scroll-x` to avoid clashing with native events.
* `rowKey` and scalar props must be assigned **before** `dataSource`: each property assignment re-renders synchronously.
* The bundle inlines the Vue runtime, so it is ~118 kB gzipped. Vue hosts should keep using the ES build.
* Not available in this mode: `VirtualTree` / `VirtualTreeSelect`, the `createXxxCell` custom-cell factories, scoped slots (`tableHeader` / `expand`), `viewTransition.theme`, and Vue 2.7.
* Theme: `theme="light"|"dark"`, host-level `--stk-*` CSS variables (e.g. `--stk-td-bgc`) and `::part(container|table|scrollbar|no-data)` are all supported.

Full guide, React wrapper pattern and the capability-difference table: [Non-Vue integration](https://ja-plus.github.io/stk-table-vue/main/other/web-component.html).

## API
* [Props](https://ja-plus.github.io/stk-table-vue/main/api/table-props.html)

* [Emits](https://ja-plus.github.io/stk-table-vue/main/api/emits.html)

* [Slots](https://ja-plus.github.io/stk-table-vue/main/api/slots.html)

* [Expose](https://ja-plus.github.io/stk-table-vue/main/api/expose.html)

* [StkTableColumn: Define column type](https://ja-plus.github.io/stk-table-vue/main/api/stk-table-column.html)

* [Highlight: setHighlightDimCell & setHighlightDimRow](https://ja-plus.github.io/stk-table-vue/main/api/expose.html#sethighlightdimcell)


### Example
```vue
<template>
 <StkTable
    ref="stkTable"
    row-key="name"
    v-model:columns="columns"
    :style="{height:props.height}"
    theme='dark'
    height='200px'
    bordered="h"
    :row-height="28"
    :show-overflow="false"
    :show-header-overflow="false"
    :sort-remote="false"
    col-resizable
    header-drag
    virtual
    virtual-x
    no-data-full
    col-resizable
    auto-resize
    fixed-col-shadow
    :col-min-width="10"
    :headless="false"
    :data-source="dataSource"
    @current-change="onCurrentChange"
    @row-menu="onRowMenu"
    @header-row-menu="onHeaderRowMenu"
    @row-click="onRowClick"
    @row-dblclick="onRowDblclick"
    @sort-change="handleSortChange"
    @cell-click="onCellClick"
    @header-cell-click="onHeaderCellClick"
    @scroll="onTableScroll"
    @scroll-x="onTableScrollX"
    @col-order-change="onColOrderChange"
  />
</template>
<script setup>
  import { h, defineComponent } from 'vue';
  const columns = [
    {
      title: 'Name',
      dataIndex: 'name',
      fixed: 'left',
      width: '200px',
      headerClassName: 'my-th',
      className: 'my-td',
      sorter: true,
      customHeaderCell: function FunctionalComponent(props){
          return h(
              'span',
              { style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap' },
              props.col.title + '(render) text-overflow,',
          );
      },
      customCell: defineComponent({
        setup(){
          //...
          return () => <div></div> // vue jsx
        }
      })
    },
  ]
</script>
```

## Compare
Compare performance with other vue table [vue-virtual-table-benchmark](https://github.com/ja-plus/vue-virtual-table-benchmark)

[Benchmark Result Page](https://ja-plus.github.io/vue-virtual-table-benchmark/perf-report.html)

## Changelog
[CHANGELOG](CHANGELOG.md)


## License
[MIT](LICENSE)
