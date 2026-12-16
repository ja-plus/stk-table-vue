# Scroll Row by Row
When scrolling the table vertically, only **whole rows** are scrolled, not pixels. This ensures that the table rows are always aligned, improving readability.

Configure `props.scrollRowByRow` to enable this feature.

| Value | Description |
| ---- | ---- |
| boolean | Whether to enable |
| `"scrollbar"` | Activates when using the table’s own native vertical scrollbar and can reduce blank frames while dragging |

With fixed row heights and the default `sticky` mode, dragging moves the table by whole rows from the position where the drag began. Releasing the scrollbar resumes pixel scrolling from the current position of the table body.

Scroll the table below and you'll see that the position of the table rows remains relatively unchanged.

<demo vue="basic/scroll-row-by-row/ScrollRowByRow.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scroll-row-by-row/ScrollRowByRow.vue"></demo>