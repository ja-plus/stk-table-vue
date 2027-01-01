<p align="center">
  <a href="https://ja-plus.github.io/stk-table-vue/">
    <img src="https://raw.githubusercontent.com/ja-plus/stk-table-vue/master/docs-src/public/assets/logo.svg" width="120" alt="Stk Table Vue logo">
  </a>
</p>

<h1 align="center">Stk Table Vue</h1>

<p align="center">
  <b>High-performance virtual scrolling table for Vue 3 &amp; Vue 2.7</b><br>
  Smooth with tens of thousands of rows. Built for real-time data, with highlighting and animation effects out of the box.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/stk-table-vue"><img src="https://img.shields.io/npm/v/stk-table-vue" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/stk-table-vue"><img src="https://img.shields.io/npm/dw/stk-table-vue" alt="npm weekly downloads"></a>
  <a href="https://github.com/ja-plus/stk-table-vue/stargazers"><img src="https://img.shields.io/github/stars/ja-plus/stk-table-vue.svg" alt="GitHub stars"></a>
  <a href="https://raw.githubusercontent.com/ja-plus/stk-table-vue/master/LICENSE"><img src="https://img.shields.io/npm/l/stk-table-vue" alt="license"></a>
  <a href="https://github.com/ja-plus/stk-table-vue"><img src="https://img.shields.io/npm/types/stk-table-vue" alt="types"></a>
</p>

<p align="center">
  <a href="https://ja-plus.github.io/stk-table-vue/">📖 Documentation</a>
  &nbsp;·&nbsp;
  <a href="https://stackblitz.com/edit/vitejs-vite-ad91hh?file=src%2FDemo%2Findex.vue">⚡ Online Demo</a>
  &nbsp;·&nbsp;
  <a href="https://ja-plus.github.io/vue-virtual-table-benchmark/perf-report.html">📊 Benchmark</a>
  &nbsp;·&nbsp;
  <a href="https://www.npmjs.com/package/stk-table-vue">📦 npm</a>
</p>

<p align="center">
  <b>English</b> | <a href="./README.zh.md">简体中文</a>
</p>

---

## ✨ Why Stk Table Vue

| ⚡ Virtual scrolling | 🧱 Native `<table>` | 🪶 Zero runtime dependencies |
| --- | --- | --- |
| Both X &amp; Y axes, uneven row heights, multi-level header — tens of thousands of rows stay smooth. | Fixed columns &amp; fixed header are plain CSS `sticky`, no canvas, no layout hacks. | Only Vue is required. Import the stylesheet once in your app. |

## 🚀 Features

**Performance**

- Virtual scrolling on the X &amp; Y axes
- Multi-level header with horizontal virtual scroll
- Uneven row heights (auto row height)

**Layout**

- CSS `sticky` based fixed columns &amp; fixed header
- Tree table &amp; expandable rows
- Merge cells (virtual mode, huge rowspan / colspan supported)
- Column resize, header drag, row drag
- Custom scrollbar
- Sortable &amp; filterable

**Interaction**

- Area selection with keyboard navigation
- Cell highlighting with the Web Animations API
- Built-in custom cells: Filter, Editable, Checkbox, Number, Change
- [Opt-in custom cell reuse](https://ja-plus.github.io/stk-table-vue/en/demos/reuse-custom-cell.html) for display columns. Upgrading to 1.4.0? [Migrate the three removed custom cell slots](https://ja-plus.github.io/stk-table-vue/en/main/api/slots.html).

**Customization**

- Theme support (dark / light)
- CSS variables for easy styling
- Fully typed API (TypeScript)
- Vue 3 &amp; Vue 2.7 support
- Based on the native `<table>` element

## 📦 Quick Start

```bash
npm install stk-table-vue
# or: pnpm add stk-table-vue
# or: yarn add stk-table-vue
```

```vue
<script setup>
import { StkTable } from 'stk-table-vue';
import 'stk-table-vue/lib/style.css';
import { ref } from 'vue';

const columns = [
  { title: 'Name', dataIndex: 'name' },
  { title: 'Age', dataIndex: 'age' },
  { title: 'Address', dataIndex: 'address' },
];

const dataSource = ref([
  { id: 1, name: 'John', age: 32, address: 'New York' },
  { id: 2, name: 'Jim', age: 42, address: 'London' },
  { id: 3, name: 'Joe', age: 52, address: 'Tokyo' },
  { id: 4, name: 'Jack', age: 62, address: 'Sydney' },
  { id: 5, name: 'Jill', age: 72, address: 'Paris' },
]);
</script>

<template>
  <StkTable row-key="id" :columns="columns" :data-source="dataSource" />
</template>
```

Turn on virtual scrolling by giving the table a height:

```vue
<StkTable row-key="id" :columns="columns" :data-source="dataSource" height="400px" virtual :row-height="28" />
```

> Vue 2.7: see [Vue 2.7 Usage](https://ja-plus.github.io/stk-table-vue/main/start/vue2-usage.html).

### Highlighting (real-time data updates)

```ts
import { ref, useTemplateRef } from 'vue';

const stkTableRef = ref<InstanceType<typeof StkTable>>();
// or, with Vue 3.5: const stkTableRef = useTemplateRef('stkTableRef');

// highlight a row
stkTableRef.value.setHighlightDimRow([rowKey], {
  method: 'css' | 'animation', // default: animation
  className: 'custom-class-name', // for method 'css'
  keyframe: [{ backgroundColor: '#aaa' }, { backgroundColor: '#222' }], // same as https://developer.mozilla.org/zh-CN/docs/Web/API/Web_Animations_API/Keyframe_Formats
  duration: 2000,
});

// highlight a cell
stkTableRef.value.setHighlightDimCell(rowKey, colDataIndex, {
  method: 'css' | 'animation',
  className: 'custom-class-name', // for method 'css'
  keyframe: [{ backgroundColor: '#aaa' }, { backgroundColor: '#222' }], // for method 'animation'
  duration: 2000,
});
```

## 📖 Documentation

| Package | Documentation |
| --- | --- |
| **Stk Table Vue** | https://ja-plus.github.io/stk-table-vue/ |
| Stk Table React | https://ja-plus.github.io/stk-table-react/ |
| Stk Table Svelte | https://ja-plus.github.io/stk-table-svelte/ |
| Stk Table Solid | https://ja-plus.github.io/stk-table-solid/ |

## 🧩 API

| Topic | Link |
| --- | --- |
| Props | [table-props](https://ja-plus.github.io/stk-table-vue/main/api/table-props.html) |
| Emits | [emits](https://ja-plus.github.io/stk-table-vue/main/api/emits.html) |
| Slots | [slots](https://ja-plus.github.io/stk-table-vue/main/api/slots.html) |
| Expose (instance methods) | [expose](https://ja-plus.github.io/stk-table-vue/main/api/expose.html) |
| StkTableColumn — column type | [stk-table-column](https://ja-plus.github.io/stk-table-vue/main/api/stk-table-column.html) |
| Highlight — `setHighlightDimCell` &amp; `setHighlightDimRow` | [expose#sethighlightdimcell](https://ja-plus.github.io/stk-table-vue/main/api/expose.html#sethighlightdimcell) |

<details>
<summary><b>Full-featured example</b></summary>

```vue
<template>
  <StkTable
    ref="stkTable"
    row-key="name"
    v-model:columns="columns"
    :style="{ height: props.height }"
    theme="dark"
    height="200px"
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
    customHeaderCell: function FunctionalComponent(props) {
      return h(
        'span',
        { style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap' },
        props.col.title + '(render) text-overflow,',
      );
    },
    customCell: defineComponent({
      setup() {
        // ...
        return () => <div></div>; // vue jsx
      },
    }),
  },
];
</script>
```

</details>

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

## 📊 Benchmark

Performance comparison with other Vue tables: [vue-virtual-table-benchmark](https://github.com/ja-plus/vue-virtual-table-benchmark)

👉 [Benchmark result page](https://ja-plus.github.io/vue-virtual-table-benchmark/perf-report.html)

## 🔗 Links

- [GitHub](https://github.com/ja-plus/stk-table-vue) · [Gitee](https://gitee.com/japlus/stk-table-vue)
- [CHANGELOG](CHANGELOG.md)
- [MIT License](LICENSE)
