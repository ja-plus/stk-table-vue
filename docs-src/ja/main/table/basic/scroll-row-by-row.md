# 行単位スクロール
テーブルを縦にスクロール”时、**整数行**のみがスクロールされ、ピクセルではありません。これにより、テーブル行が常に整列し、読みやすさが向上します。

`props.scrollRowByRow` を設定してこの機能を有効にします。

| 値 | 説明 |
| ---- | ---- |
| boolean | 有効にするかどうか |
| `"scrollbar"` | テーブル本体のネイティブ縦スクロールバーの操作時にのみ有効になり、ドラッグ中に内容が一瞬空白になる現象を軽減できます |

行の高さが固定の仮想テーブルで既定の `sticky` モードを使う場合、ドラッグ開始時の位置を基準に行単位で移動します。スクロールバーを離すと、表の現在位置からピクセル単位のスクロールに戻ります。

以下のテーブルをスクロールすると、テーブル行の位置が比較的変わらないことがわかります。

<demo vue="basic/scroll-row-by-row/ScrollRowByRow.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scroll-row-by-row/ScrollRowByRow.vue"></demo>
