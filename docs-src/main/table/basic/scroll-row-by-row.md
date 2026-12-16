# 按行滚动
对表格进行纵向滚动时，仅滚动**整数行**，而不是像素。这样可以确保表格的行始终对齐，从而提高可读性。

配置 `props.scrollRowByRow` 即可打开此功能。

| 取值 | 描述 |
| ---- | ---- |
| boolean | 是否开启 |
| `"scrollbar"` | 仅在操作表格自身的原生纵向滚动条时触发，可减少拖动时的白屏 |

固定行高的虚拟表格使用默认的 `sticky` 固定模式时，拖动会以按下时的位置为起点，按整行移动。松开后，从表体当前的位置恢复像素滚动。

滚动下面表格，可以看到表格行的位置基本不变。

<demo vue="basic/scroll-row-by-row/ScrollRowByRow.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scroll-row-by-row/ScrollRowByRow.vue"></demo>