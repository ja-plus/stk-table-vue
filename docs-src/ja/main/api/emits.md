# Emits

## API

### sort-change

排序が変更されたときにトリガーされます。defaultSort.dataIndexが見つからない場合、colはnullを返します。

```ts
(e: 'sort-change', col: StkTableColumn<DT> | null, order: Order, data: DT[], sortConfig: SortConfig<DT>): void;
```

| パラメータ | 説明 |
|---|---|
| col | 排序対象の列 |
| order | 排序方向 |
| data | テーブルの現在の作業データ（排序・フィルタリング後の内部コピー）。**元の `props.dataSource` とは異なります**。フィルタが有効な場合、`data` にはフィルタリングされた行のみが含まれます。`sort-remote` シナリオでは、元のデータソースを排序して戻してください。`data` を直接 `dataSource` に代入しないでください |
| sortConfig | 排序設定 |

### row-click

行のクリックイベント。

```ts
(e: 'row-click', ev: MouseEvent, row: DT, data: { rowIndex: number }): void;
```

### current-change

行が選択されたときにトリガーされます。evはクリックイベントでトリガーされていない場合はnullを返します。

```ts
(e: 'current-change', ev: MouseEvent | null, row: DT | undefined, data: { select: boolean }): void;
```

### cell-selected

セルが選択されたときにトリガーされます。evはクリックイベントでトリガーされていない場合はnullを返します。

```ts
(e: 'cell-selected', ev: MouseEvent | null, data: { select: boolean; row: DT | undefined; col: StkTableColumn<DT> | undefined }): void;
```

### row-dblclick

行のダブルクリックイベント。

```ts
(e: 'row-dblclick', ev: MouseEvent, row: DT, data: { rowIndex: number }): void;
```

### header-row-menu

テーブルヘッダーの右クリックイベント。

```ts
(e: 'header-row-menu', ev: MouseEvent): void;
```

### row-menu

テーブルボディ行の右クリックイベント。

```ts
(e: 'row-menu', ev: MouseEvent, row: DT, data: { rowIndex: number }): void;
```

### cell-click

セルのクリックイベント。

```ts
(e: 'cell-click', ev: MouseEvent, row: DT, col: StkTableColumn<DT>, data: { rowIndex: number }): void;
```

### cell-mouseenter

セルのマウスエンターイベント。

```ts
(e: 'cell-mouseenter', ev: MouseEvent, row: DT, col: StkTableColumn<DT>): void;
```

### cell-mouseleave

セルのマウスリーブイベント。

```ts
(e: 'cell-mouseleave', ev: MouseEvent, row: DT, col: StkTableColumn<DT>): void;
```

### cell-mouseover

セルのマウスオーバイベント。

```ts
(e: 'cell-mouseover', ev: MouseEvent, row: DT, col: StkTableColumn<DT>): void;
```

### cell-mousedown

セルのマウストラッグイベント。

```ts
(e: 'cell-mousedown', ev: MouseEvent, row: DT, col: StkTableColumn<DT>, data: { rowIndex: number }): void;
```

### header-cell-click

ヘッダーセルのクリックイベント。

```ts
(e: 'header-cell-click', ev: MouseEvent, col: StkTableColumn<DT>): void;
```

### scroll

テーブルスクロールイベント。

```ts
(e: 'scroll', ev: Event, data: { startIndex: number; endIndex: number }): void;
```

### scroll-x

テーブル横スクロールイベント。

```ts
(e: 'scroll-x', ev: Event): void;
```

### col-order-change

ヘッダー列ドラッグイベント。

```ts
(e: 'col-order-change', dragStartKey: string, targetColKey: string): void;
```

### th-drag-start

ヘッダー列ドラッグ開始。

```ts
(e: 'th-drag-start', dragStartKey: string): void;
```

### th-drop

ヘッダー列ドラッグドロップ。

```ts
(e: 'th-drop', targetColKey: string): void;
```

### row-order-change

行ドラッグイベント。

```ts
(e: 'row-order-change', dragStartKey: string, targetRowKey: string): void;
```

### col-resize

列幅が変更されたときにトリガーされます。

```ts
(e: 'col-resize', col: StkTableColumn<DT>): void;
```

### filter-change

フィルター状態が変更されたときにトリガーされます。`setFilter` メソッドを呼び出してフィルター状態を設定したときにのみこのコールバックがトリガーされます。

```ts
(e: 'filter-change', status: Record<UniqKey, FilterStatus>): void;
```

### toggle-row-expand

行を展開ときにトリガーされます。

```ts
(e: 'toggle-row-expand', data: { expanded: boolean; row: DT; col: StkTableColumn<DT> | null }): void;
```

### toggle-tree-expand

ツリー行を展開するためにクリックしたときにトリガーされます。

```ts
(e: 'toggle-tree-expand', data: { expanded: boolean; row: DT; col: StkTableColumn<DT> | null }): void;
```

### area-selection-change

エリア選択変更イベント。

```ts
(e: 'area-selection-change', ranges: AreaSelectionRange[]): void;
```

#### AreaSelectionRange

セル選択範囲の型。各選択範囲は `index` フィールドでテーブル内のセル範囲を表します。

```ts
type AreaSelectionRange = {
    index: {
        /** 列インデックス範囲 [開始列, 終了列]（両端を含む） @deprecated begin/endを使用してください */
        x: [number, number];
        /** 行インデックス範囲 [開始行, 終了行]（両端を含む） @deprecated begin/endを使用してください */
        y: [number, number];
        /** 選択範囲の開始点インデックス */
        begin: { row: number; col: number };
        /** 選択範囲の終了点インデックス */
        end: { row: number; col: number };
    };
};
```

| フィールド | 型 | 説明 |
| --- | --- | --- |
| index.x | `[number, number]` | 選択範囲が覆う列インデックス範囲、`[開始列, 終了列]`、両端を含む。非推奨、begin/endを使用してください |
| index.y | `[number, number]` | 選択範囲が覆う行インデックス範囲、`[開始行, 終了行]`、両端を含む。非推奨、begin/endを使用してください |
| index.begin | `{ row: number; col: number }` | 選択範囲の開始点インデックス |
| index.end | `{ row: number; col: number }` | 選択範囲の終了点インデックス |

Ctrl 複数選択または Shift 範囲選択を使用する場合、`ranges` には複数の選択範囲が含まれる可能性があります。

### update:columns

v-model:columns列のサイズ変更時に幅を更新します。

```ts
(e: 'update:columns', cols: StkTableColumn<DT>[]): void;
```

## Web Component 形態におけるイベントマッピング

`stk-table-vue/web-component`（`<stk-table>`）は上記の全イベントをネイティブの `CustomEvent` としてディスパッチします。

| 規則 | 内容 |
| --- | --- |
| イベント名 | kebab-case を維持し、本ページと同一（`sort-change`、`area-selection-change`） |
| `scroll` / `scroll-x` | 契約名は `stk-scroll` / `stk-scroll-x`。ネイティブのスクロールイベントと同名になるのを避けるため |
| `event.detail` | **emit 引数を順序どおり配列にまとめたもの**。具名オブジェクトではありません |
| `bubbles` / `composed` | いずれも `false` → リスナーはエレメント自身に绑定してください。親への委譲では受け取れません |

```js
// 等价于 Vue 版 @sort-change="(col, order, data, sortConfig) => ..."
el.addEventListener('sort-change', e => {
    const [col, order, data, sortConfig] = e.detail; // detail.length === 4
});

// 等价于 @row-click="(ev, row, { rowIndex }) => ..."
el.addEventListener('row-click', e => {
    const [mouseEvent, row, { rowIndex }] = e.detail;
});
```

`update:columns` など v-model 系のイベントも同じく `detail` 配列でディスパッチされます（`detail[0]` が更新後の列配列）。DOM 側に `v-model` の構文糖は無いため、自分で `el.columns` に書き戻してください。

`detail` タプル型の一覧は `StkTableEventDetails` を、その他の規則と制約は[非 Vue 統合](/ja/main/other/web-component)を参照してください。

<!-- TODO: 待确认 —— `stk-scroll` / `stk-scroll-x` 的重命名目前只落在 lib-wc/stk-table-wc.d.ts 契约里，
产物内实际派发的事件名仍是 Vue 侧的 `scroll` / `scroll-x`（src/StkTable/StkTable.vue 的 emits('scroll', ...)）。
在重命名进入运行时之前，监听方请同时绑定两个名字。 -->
