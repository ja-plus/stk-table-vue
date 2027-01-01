# Custom Cell

## Reuse a component within a column <Badge type="tip" text="1.4.0" />

[Compare instance reuse](/en/demos/reuse-custom-cell) · [Migrate legacy slots](/en/main/api/slots)

```ts
import { reuseCustomCell } from 'stk-table-vue';
import StatusCell from './StatusCell.vue';

const columns = [{ dataIndex: 'status', customCell: reuseCustomCell(StatusCell) }];
```

Components and functions are supported. When a virtual row slot changes rows, Vue updates props and retains local state. Use this for display cells. Editors should reset state and cancel pending requests on row changes, or store state externally by `rowKey`. The default `customCell: StatusCell` remounts on row changes. Removing the column or table unmounts the component.

## Basic usage

* Customize **body** cell content via `StkTableColumn['customCell']`.
* Customize **header** cell content via `StkTableColumn['customHeaderCell']`.

`customCell` and `customHeaderCell` are used similarly. Here we'll use `customCell` as an example.

::: warning Recommendations
* It's recommended to wrap `customCell` with an element (div, span, etc.), otherwise having `TextNode` as the child of &lt;td&gt; may cause layout issues.
* Be **cautious** when setting root elements of `customCell` as inline elements (inline, inline-block, inline-flex, etc.), as this layout may stretch row heights in **virtual lists**.
* `customCell` updates when its props or reactive dependencies change. For non-reactive rows or columns in a `shallowRef`, replace both the changed object and its outer array.
:::

::: tip Tree node / expand columns
For a single `expand` column, use: `<StkTreeFoldIcon expandable :expanded="!!expanded" />`

For a custom folder icon, see [File Management Tree](/en/demos/file-tree).
:::

### Public tree cell components

The package exports three reusable components:

- `StkTreeCell`: a complete tree cell driven by the `customCell` context, ready to assign to a `tree-node` column.
- `StkTreeIndent`: renders per-level indentation and optional guide lines from `level`; `offset` (a CSS length) **shifts the guide lines only**, to re-align them with a custom expand icon (custom icons must share one width when used on both sides of `StkTreeIndent`). The built-in arrow centers `4px` inside the cell and the lines align with it by default; a centered icon of the same width centers at half of `--tree-indent-width`, so pass `offset="4px"` (the difference).
- `StkTreeFoldIcon`: renders the arrow, loading state, or leaf placeholder from `expandable`, `loading`, and `expanded`.

::: code-group
```ts [columns.ts]
import { StkTreeCell } from 'stk-table-vue';
import ComposedTreeCell from './ComposedTreeCell.vue';

export const columns = [{
    type: 'tree-node',
    dataIndex: 'name',
    customCell: StkTreeCell,
}];

export const columns2 = [{
    type: 'tree-node',
    dataIndex: 'name',
    customCell: ComposedTreeCell,
}];
```
```vue [ComposedTreeCell.vue]
<script setup lang="ts">
import { StkTreeFoldIcon, StkTreeIndent } from 'stk-table-vue';
import type { CustomCellProps } from 'stk-table-vue/src/StkTable/types/index';

const props = defineProps<CustomCellProps<Record<string, any>>>();
</script>

<template>
    <div class="composed-tree-cell">
        <StkTreeIndent :level="props.level ?? 0" :show-guide="props.showGuide" />
        <StkTreeFoldIcon
            :expandable="props.expandable"
            :loading="props.treeLoading"
            :expanded="props.treeExpanded"
        />
        <span>{{ props.cellValue }}</span>
    </div>
</template>

<style>
.composed-tree-cell {
    height: 100%;
    display: flex;
    align-items: center;
}
</style>
```
:::

`StkTreeFoldIcon` is a controlled visual component. Inside `StkTable`, expandable states automatically receive `data-stk-fold` for delegated toggling, while loading states do not. Override `--tree-indent-width`, `--tree-guide-color`, `--tree-guide-width`, or `--tree-guide-mask` for styling.

### Using with Vue SFC
Supports passing Vue SFC components. The props of the Vue component need to be specially defined with the `CustomCellProps` type.

::: tip Best Practice
Define columns in a separate file and export them.
:::

::: code-group
```ts [column.ts]
import { StkTableColumn } from 'stk-table-vue/src/StkTable/index';
import type { DataType } from './types';
import YieldCell from './YieldCell.vue';
export const columns: StkTableColumn<DataType>[] = [{
    title: 'Yield Rate',
    dataIndex: 'yield',
    customCell: YieldCell
}]
```
```vue [YieldCell.vue]
<script lang="ts" setup>
import { computed } from 'vue';
import { DataType } from './types';
import { CustomCellProps } from 'stk-table-vue/src/StkTable/types/index';

const props = defineProps<CustomCellProps<DataType>>();
const className = computed(() => {
    let name = '';
    if (props.cellValue > 0) {
        name = 'color-up';
    } else if (props.cellValue < 0) {
        name = 'color-down';
    }
    return name;
});
</script>
<template>
    <span :class="className">{{ props.cellValue > 0 ? '+' : '' }}{{ (props.cellValue * 100).toFixed(4) }}%</span>
</template>
<style>
.color-up {
    color: #2fc87b;
}
.color-down {
    color: #ff2b48;
}
</style>
```
```ts [types.ts]
export type DataType = {
    name: string;
    yield: number;
};

```
:::

<demo vue="advanced/custom-cell/CustomCell/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/custom-cell/CustomCell/index.vue"></demo>

<demo vue="advanced/custom-cell/PublicTreeCell/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/custom-cell/PublicTreeCell/index.vue"></demo>

### Using with Render Function h
For simple modifications, using the render function directly is more convenient.

For example, we can **multiply the value by 100** and add a **unit**.
```ts
import { h } from 'vue';
import { StkTableColumn } from 'stk-table-vue/src/StkTable/index';
const columns: StkTableColumn<any>[] = [
    {
        title: 'Yield Rate',
        dataIndex: 'yield',
        customCell: ({ cellValue }) => h('span', cellValue * 100 + '%'),
    },
]
```

### Using with JSX
To use JSX, you need to install the JSX environment.

| Build Tool | Plugin |
|---|---|
| vite | @vitejs/plugin-vue-jsx |
| webpack + babel | @vue/babel-plugin-jsx |
| webpack + swc | swc-plugin-vue-jsx |
| rspack | swc-plugin-vue-jsx |

```tsx
import { StkTableColumn } from 'stk-table-vue/src/StkTable/index';

const columns:StkTableColumn<any>[] = [
    {
        title: 'Name',
        dataIndex: 'name',
        customCell: ({ row, col, cellValue }) => {
            return <span style="color: red">{cellValue}</span>;
        },
    },
]
```



## API
| Property | props | Default | Description |
|---|---|---|---|
| customCell | `StkTableColumn<T>['customCell']` | - | Component, function component, registered name or `reuseCustomCell` result |
| customHeaderCell | `StkTableColumn<T>['customHeaderCell']` | - | Header component, function component or registered name |

### types
customCell props type
```ts
export type CustomCellProps<T extends Record<string, any>> = {
    row: T;
    col: StkTableColumn<T>;
    /** Value of row[col.dataIndex] */
    cellValue: any;
    rowIndex: number;
    /** 
     * Column index (starting from 0)
     * 
     * Note:
     * - In virtual-x, otherwise it represents the index in the virtual list
     */
    colIndex: number;
    /**
     * Whether the current row is expanded
     * - Not expanded: null
     * - Expanded: returns column configuration
     */
    expanded?: StkTableColumn<any>;
    /** Whether the current tree node row is expanded */
    treeExpanded?: boolean;
    /** Tree level (root is 0). Always `0` for non-tree data */
    level?: number;
    /** Whether the row is expandable (children loaded, or marked as having children in lazy mode). Always `false` for non-tree data */
    expandable?: boolean;
    /** Whether the row's children are being lazy-loaded. Always `false` for non-tree data and non-lazy modes */
    treeLoading?: boolean;
    /** Whether to draw level guide lines per `treeConfig.showGuide`. Only set for `tree-node` columns */
    showGuide?: boolean;
};

export type CustomHeaderCellProps<T extends Record<string, any>> = {
    col: StkTableColumn<T>;
    rowIndex: number;
    /** 
     * Column index (starting from 0)
     * 
     * Note:
     * - In virtual-x, otherwise it represents the index in the virtual list
     */
    colIndex: number;
};



```
