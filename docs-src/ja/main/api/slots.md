# Slots

| スロット | props | 説明 |
| ---- | ---- | ---- |
| `tableHeader` | `{col}` | テーブルヘッダー、カスタムHeaderCellを使用することをお勧めします。バッチで複数のテーブルヘッダーをカスタマイズするときはこのスロットの方が便利です。 |
| `empty` | -- | 空データ状態 |
| `expand` |  `{col, row}` | 展開行 |
| `customBottom` | -- | テーブル下部 |

::: info
セルをカスタマイズしたい場合は、`StkTableColumn['customCell']` プロパティを使用してください。
:::

## customCell の移行方法 <Badge type="tip" text="1.4.0" />

1.4.0 から `customCell` に以下のスロットは渡されません。`stk-table-vue` から対応するコンポーネントをインポートし、セル内で描画してください。

| 旧スロット | 移行先 |
| --- | --- |
| `stkTreeIndent` | `<StkTreeIndent :level="level" :show-guide="showGuide" />` |
| `stkFoldIcon` | `tree-node`: `<StkTreeFoldIcon :expandable="expandable" :loading="treeLoading" :expanded="treeExpanded" />` |
| `stkDragIcon` | `<StkDragHandle />` |

`expand` 列が 1 つの場合: `<StkTreeFoldIcon expandable :expanded="!!expanded" />`

## customBottom

<demo vue="api/slots/CustomBottom.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/api/slots/CustomBottom.vue"></demo>

::: tip
`customBottom` を使用してテーブル下部に要素を追加でき、`IntersectionObserver` を使用してテーブル下部にスクロールされたかどうかを監視できます。
:::
