<p align="center">
  <a href="https://ja-plus.github.io/stk-table-vue/">
    <img src="https://raw.githubusercontent.com/ja-plus/stk-table-vue/master/docs-src/public/assets/logo.svg" width="120" alt="Stk Table Vue logo">
  </a>
</p>

<h1 align="center">Stk Table Vue</h1>

<p align="center">
  <b>基于 Vue 3 / Vue 2.7 的高性能虚拟滚动表格组件</b><br>
  数万行数据也能流畅滚动。面向实时数据展示场景，内置高亮与动画效果。
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/stk-table-vue"><img src="https://img.shields.io/npm/v/stk-table-vue" alt="npm version"></a>
  <a href="https://www.npmjs.com/package/stk-table-vue"><img src="https://img.shields.io/npm/dw/stk-table-vue" alt="npm weekly downloads"></a>
  <a href="https://github.com/ja-plus/stk-table-vue/stargazers"><img src="https://img.shields.io/github/stars/ja-plus/stk-table-vue.svg" alt="GitHub stars"></a>
  <a href="https://raw.githubusercontent.com/ja-plus/stk-table-vue/master/LICENSE"><img src="https://img.shields.io/npm/l/stk-table-vue" alt="license"></a>
  <a href="https://github.com/ja-plus/stk-table-vue"><img src="https://img.shields.io/npm/types/stk-table-vue" alt="types"></a>
</p>

<p align="center">
  <a href="https://ja-plus.github.io/stk-table-vue/">📖 官方文档</a>
  &nbsp;·&nbsp;
  <a href="https://stackblitz.com/edit/vitejs-vite-ad91hh?file=src%2FDemo%2Findex.vue">⚡ 在线示例</a>
  &nbsp;·&nbsp;
  <a href="https://ja-plus.github.io/vue-virtual-table-benchmark/perf-report.html">📊 性能对比</a>
  &nbsp;·&nbsp;
  <a href="https://www.npmjs.com/package/stk-table-vue">📦 npm</a>
</p>

<p align="center">
  <a href="./README.md">English</a> | <b>简体中文</b>
</p>

---

## ✨ 为什么选择 Stk Table Vue

| ⚡ 虚拟滚动 | 🧱 原生 `<table>` | 🪶 零运行时依赖 |
| --- | --- | --- |
| X / Y 轴双向虚拟滚动、不等高行高、多级表头，数万行依然流畅。 | 固定列与固定表头基于 CSS `sticky`，不依赖 canvas，没有布局 hack。 | 只依赖 Vue，需在应用中引入一次样式。 |

## 🚀 特性

**性能**

- X / Y 轴虚拟滚动
- 多级表头（支持横向虚拟滚动）
- 不等高行高（自动行高）

**布局**

- 基于 CSS `sticky` 的固定列与固定表头
- 树形表格与展开行
- 单元格合并（虚拟模式，支持超大 rowspan / colspan）
- 列宽调整、表头拖拽、行拖拽
- 自定义滚动条
- 排序与筛选

**交互**

- 区域选取与键盘操作
- 基于 Web Animations API 的单元格高亮
- 内置自定义单元格：筛选、可编辑、多选、数字、涨跌
- 展示列可[按需复用自定义单元格](https://ja-plus.github.io/stk-table-vue/demos/reuse-custom-cell.html)。升级到 1.4.0 时请查看[三个已移除的自定义单元格插槽的迁移方式](https://ja-plus.github.io/stk-table-vue/main/api/slots.html)。

**定制**

- 主题支持（暗色 / 亮色）
- CSS 变量，便于定制样式
- 完整的 TypeScript 类型
- 支持 Vue 3 & Vue 2.7
- 基于原生 `<table>` 元素

## 📦 快速开始

```bash
npm install stk-table-vue
# 或：pnpm add stk-table-vue
# 或：yarn add stk-table-vue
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

给表格一个高度即可开启虚拟滚动：

```vue
<StkTable row-key="id" :columns="columns" :data-source="dataSource" height="400px" virtual :row-height="28" />
```

> Vue 2.7 请看 [Vue2.7 用法](https://ja-plus.github.io/stk-table-vue/main/start/vue2-usage.html)。

### 高亮（实时数据更新提示）

```ts
import { ref, useTemplateRef } from 'vue';

const stkTableRef = ref<InstanceType<typeof StkTable>>();
// 或者 Vue 3.5 的 useTemplateRef：const stkTableRef = useTemplateRef('stkTableRef');

// 高亮行
stkTableRef.value.setHighlightDimRow([rowKey], {
  method: 'css' | 'animation', // 默认 animation
  className: 'custom-class-name', // 用于 method 为 'css'
  keyframe: [{ backgroundColor: '#aaa' }, { backgroundColor: '#222' }], // 同 https://developer.mozilla.org/zh-CN/docs/Web/API/Web_Animations_API/Keyframe_Formats
  duration: 2000,
});

// 高亮单元格
stkTableRef.value.setHighlightDimCell(rowKey, colDataIndex, {
  method: 'css' | 'animation',
  className: 'custom-class-name', // 用于 method 为 'css'
  keyframe: [{ backgroundColor: '#aaa' }, { backgroundColor: '#222' }], // 用于 method 为 'animation'
  duration: 2000,
});
```

## 📖 文档

| 包 | 文档 |
| --- | --- |
| **Stk Table Vue** | https://ja-plus.github.io/stk-table-vue/ |
| Stk Table React | https://ja-plus.github.io/stk-table-react/ |
| Stk Table Svelte | https://ja-plus.github.io/stk-table-svelte/ |
| Stk Table Solid | https://ja-plus.github.io/stk-table-solid/ |

## 🧩 API

| 主题 | 链接 |
| --- | --- |
| Props | [table-props](https://ja-plus.github.io/stk-table-vue/main/api/table-props.html) |
| Emits | [emits](https://ja-plus.github.io/stk-table-vue/main/api/emits.html) |
| Slots | [slots](https://ja-plus.github.io/stk-table-vue/main/api/slots.html) |
| Expose（实例方法） | [expose](https://ja-plus.github.io/stk-table-vue/main/api/expose.html) |
| StkTableColumn：定义列类型 | [stk-table-column](https://ja-plus.github.io/stk-table-vue/main/api/stk-table-column.html) |
| 高亮：`setHighlightDimCell` & `setHighlightDimRow` | [expose#sethighlightdimcell](https://ja-plus.github.io/stk-table-vue/main/api/expose.html#sethighlightdimcell) |

<details>
<summary><b>完整配置示例</b></summary>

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

## 🤖 面向 AI 助手

如果你是通过 AI 编码助手（Claude Code / Cursor / Copilot / Qoder 等）接入本库：

1. **先读 [`llms.txt`](./llms.txt)**（已随 npm 包发布，位于 `node_modules/stk-table-vue/llms.txt`）—— props / 列配置 / emits / slots / 实例方法速查，外加「约束与坑」与自检清单，其版本号与本包严格一致。
2. 不要靠阅读 `src/StkTable/StkTable.vue` 或 `lib/*.js` 反推 API。
3. 需要更细的说明时，抓取[文档站](https://ja-plus.github.io/stk-table-vue/)对应**单页**的 `.md` 镜像（`llms.txt` 末尾有主题 → URL 索引）。请勿抓取 `llms-full.txt`（全站合并，约 590KB）。
4. 类型权威定义：`lib/src/StkTable/types/index.d.ts`（含中文 JSDoc，hover 即可看到）。

想让 AI 助手无需提醒就能用上这份速查表，在你项目的 `AGENTS.md`（或 `.cursor/rules/`、`.claude/skills/`）加一行指针即可：

```markdown
本项目使用 stk-table-vue。写表格代码前先读 node_modules/stk-table-vue/llms.txt，不要从源码反推 API。
```

## 📊 性能对比

与其他 Vue 表格组件的性能对比见 [vue-virtual-table-benchmark](https://github.com/ja-plus/vue-virtual-table-benchmark)

👉 [基准测试结果页](https://ja-plus.github.io/vue-virtual-table-benchmark/perf-report.html)

## 🔗 链接

- [Github](https://github.com/ja-plus/stk-table-vue) · [Gitee](https://gitee.com/japlus/stk-table-vue)
- [更新日志 CHANGELOG](CHANGELOG.md)
- [MIT 许可证](LICENSE)
