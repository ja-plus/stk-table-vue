# 行ドラッグ並べ替え

テーブル内の行をドラッグして順序を変更します。

## 例
`StkTableColumn['type']="dragRow"` で組み込みドラッグを使用

::: warning
`dragRow` の列設定では `dataIndex` が指定されていません。これは、一意キーが `props.colKey` でオーバーライドされ、`StkTableColumn['key']` フィールドが優先されるからです。
:::

<demo vue="advanced/row-drag/RowDrag.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/row-drag/RowDrag.vue"></demo>

メール列では `customCell` 内に `StkDragHandle` を配置します。独自のハンドルには `<span data-stk-drag draggable="true">⋮</span>` を使い、`dragstart` を表本体まで伝播させてください。

```ts
import { h } from 'vue';
import { StkDragHandle, type StkTableColumn } from 'stk-table-vue';

const columns: StkTableColumn<{ email: string }>[] = [
    { dataIndex: 'email', customCell: ({ cellValue }) => h('div', [h(StkDragHandle), cellValue]) },
];
```

ドラッグ影像はその行の表示領域内のセルです。列数が多い場合も、行全体を掴むことはありません。

ネイティブ draggable API を使用して自分で実装することもできます。参照してください：

<demo vue="advanced/row-drag/RowDragCustom.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/row-drag/RowDragCustom.vue"></demo>

## API

### emits
```ts
/**
 * 行ドラッグイベント
 *
 * ```(dragStartKey: string, targetRowKey: string)```
 */
(e: 'row-order-change', dragStartKey: string, targetRowKey: string): void;
```
