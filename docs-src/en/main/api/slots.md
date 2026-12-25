# Slots

| slots | props | describe |
| ---- | ---- | ---- |
| `tableHeader` | `{col}` | Table header, generally recommended to use customHeaderCell. This slot is more convenient when customizing multiple table headers in batch. |
| `empty` | -- | Empty data state |
| `expand` |  `{col, row}` | Expand row |
| `customBottom` | -- | Table bottom. |

::: info
If you want to customize cells, please use the `StkTableColumn['customCell']` property.
:::

## customCell migration <Badge type="tip" text="1.4.0" />

Starting in 1.4.0, `customCell` no longer receives these slots. Import the components from `stk-table-vue` and render them inside the cell.

| Previous slot | Replacement |
| --- | --- |
| `stkTreeIndent` | `<StkTreeIndent :level="level" :show-guide="showGuide" />` |
| `stkFoldIcon` | `tree-node`: `<StkTreeFoldIcon :expandable="expandable" :loading="treeLoading" :expanded="treeExpanded" />` |
| `stkDragIcon` | `<StkDragHandle />` |

For a single `expand` column, use: `<StkTreeFoldIcon expandable :expanded="!!expanded" />`

## customBottom

<demo vue="api/slots/CustomBottom.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/api/slots/CustomBottom.vue"></demo>

::: tip
`customBottom` can be used to add an element at the bottom of the table, using `IntersectionObserver` to monitor whether the table bottom is scrolled to.
:::
