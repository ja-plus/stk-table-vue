# 非 Vue 統合

`stk-table-vue/web-component` はテーブルをネイティブのカスタムエレメント `<stk-table>` としてラップし、**Vue ランタイムを同梱**しています。そのため React、Angular、Svelte、プレーン JS のプロジェクトでブリッジライブラリなしにそのまま使えます。

::: info 前提条件
- **Vue 3** ビルドのみ対応：`defineCustomElement` は Vue 3 の API のため、Vue 2.7 では利用できません（[能力差](#能力差表)を参照）。
- 成果物は自己完結型の ES Module：`lib-wc/stk-table-wc.js`、外部依存ゼロ。
- Custom Elements v1 / Shadow DOM が必要です（ビルドターゲット `chrome84`）。
:::

## クイックスタート（プレーン JS）

以下の `index.html` はそのまま保存して実行できます。`import` の書き方はバンドラの有無で決まります：

- **Vite / Rollup / esbuild あり**：裸のモジュール名で `import 'stk-table-vue/web-component';`
- **ビルドツールなし**：`node_modules/stk-table-vue/lib-wc/stk-table-wc.js` をページと同じディレクトリにコピーし、`import './stk-table-wc.js';` に変更

```html
<!DOCTYPE html>
<html lang="zh">
<head>
<meta charset="utf-8" />
<title>stk-table · 原生 JS</title>
<style>
    /* ★ 尺寸契约：宿主必须显式拿到宽高，否则虚拟滚动退化为全量渲染 */
    stk-table {
        display: block;
        width: 900px;
        height: 460px;
    }
</style>
</head>
<body>
    <!-- 标量/开关写成 kebab-case attribute：天然早于任何 JS 赋值 -->
    <stk-table stripe virtual scrollbar row-height="28" row-key="id">
        <!-- 静态插槽：light DOM 直接可用 -->
        <div slot="empty">暂无数据</div>
    </stk-table>

    <script type="module">
        // 模块加载即注册 <stk-table>（defineStkTable 在入口内幂等执行）
        import 'stk-table-vue/web-component';

        const el = document.querySelector('stk-table');

        // ★ 赋值顺序契约：数组/对象只能用 property 赋值，且放在标量之后
        el.columns = [
            { title: 'Name', dataIndex: 'name', width: 200, sorter: true },
            { title: 'Age', dataIndex: 'age', width: 120, align: 'right', sorter: true },
            { title: 'Address', dataIndex: 'address', width: 300 },
        ];
        el.dataSource = Array.from({ length: 10000 }, (_, i) => ({
            id: i,
            name: 'name-' + i,
            age: i % 99,
            address: 'address-' + i,
        }));

        // ★ 事件：detail 是 Vue emit 的「参数数组」，顺序与 Vue 版完全一致
        el.addEventListener('sort-change', e => {
            const [col, order, data] = e.detail; // [col, order, data, sortConfig]
            console.log('sort-change', col?.dataIndex, order, data.length);
        });

        // ★ 实例方法：defineExpose 的成员已代理到元素上
        el.scrollTo({ top: 3000 });
        console.log('当前渲染行数', el.shadowRoot.querySelectorAll('tbody tr').length);
    </script>
</body>
</html>
```

::: tip TypeScript
型も同じサブパスから取得します：`import type { StkTableElementLike, StkTableEventDetails } from 'stk-table-vue/web-component';`。
タグは `HTMLElementTagNameMap` に登録済みなので、`document.querySelector('stk-table')` は全 props / メソッド付きの型として推論されます。行型を自作する場合は `el as StkTableElementLike<MyRow>` を使ってください。
:::

ライブ例（Basic / Sort / VirtualY / Theme。ドキュメントサイト自身の Vue コンポーネントと同じページに配置）は [Web Component デモ](/ja/demos/web-component) にあります。

## サイズ指定と代入順

WC 形態で躓きやすいのはこの 2 点だけで、どちらも**静かに失敗**します（エラーは出ず、遅くなるか挙動がズレるだけ）。

### 1. ホストに幅と高さを明示的に指定する

Vue 形態では幅高さをコンポーネントのルート要素に書きますが、WC 形態で制御できるのは `<stk-table>` ホストの方で、shadow 内のスクロールコンテナはホストのサイズを自動継承しません。サイズを与えないとコンテナの高さはコンテンツ高さと一致し、POC では 1 万行が 1 万個の `tr` として描画されました（`clientHeight = scrollHeight = 280028px`）。仮想スクロールは完全に無効です。

成果物には `:host { display: block }` と `:host > .stk-table { width:100%; height:100% }` が済んでいるので、ホストのサイズだけ指定してください：

```css
stk-table { display: block; width: 100%; height: 460px; }
```

サイズを与えれば、同じ 1 万行でも視窗内の十数行〜数十行だけを描画します。効いているかは shadow 内の行数で確認します：

```js
el.shadowRoot.querySelectorAll('tbody tr').length; // should be the window size, not dataSource.length
```

::: warning フレームワークの scoped スタイルは動的生成したホストに届かない
`<stk-table>` を `document.createElement` で生成した場合、フレームワークがテンプレート要素に付与するマーカー（Vue の `data-v-*`、Angular の emulated encapsulation）を持たないため、scoped スタイルに書いたサイズ指定は効きません——高さを指定しているのに全量描画になる、という状態になります。サイズ指定はドキュメントレベル（非 scoped）のスタイルに書くか、通常の class をグローバル側で選択してください。
:::

::: warning サイズ変更後
`autoResize` はデフォルト `true` で、コンテナサイズの変化に応じて可視領域を自動再計算します。ブラウザが `ResizeObserver` に非対応の場合や、コンテナが非表示の間にサイズを変えた場合は、`el.initVirtualScroll()` を明示的に呼び出してください。
:::

### 2. 代入順

Vue のカスタムエレメントランタイムは**property に代入するたび同期的に更新**を走らせます（`@vue/runtime-dom` の `_setProp` → `if (shouldUpdate && this._instance) this._update()`）。したがって：

- `dataSource` を先に代入してから `virtual` を指定すると、仮想ウィンドウが機能する前に 1 万行を全量描画し、メインスレッドが固まります；
- `rowKey` を `dataSource` より後に代入すると、その時点の `rowKey`（デフォルト `''`）で行キーが生成され、内部キーがランダムな文字列になります。以後 `setHighlightDimRow` / `setCurrentRow` に実際のキーを渡しても**静かにヒットしません**。

正しい書き方（attribute は自動的に最も早く、次がスカラー property、配列は最後）：

```js
// ✅
el.rowKey = 'id';
el.columns = columns;
el.dataSource = rows;

// ❌ 会先全量渲染一次，且行键变成随机串
el.dataSource = rows;
el.rowKey = 'id';
```

::: tip
エレメントがまだ**ドキュメントに挿入されていない**段階での代入は描画をトリガーしません（このとき `_instance` が存在せず、値は内部 props に書き込まれるだけです）。まとめて初期化するなら `createElement` → 全値を代入 → `appendChild` の順で、1 回のマウントに収めてください。
:::

## attribute と property

::: warning これは Vue のカスタムエレメントランタイムの挙動
以下は `defineCustomElement` が提供する意味で、本ライブラリ独自の変換ではありません。Vue をバージョンアップする際は再検証してください。
:::

| 値の型 | attribute | property | 説明 |
| --- | --- | --- | --- |
| string / number / boolean | ✅ kebab-case | ✅ camelCase | `stripe`、`virtual`、`row-height="28"`、`theme="dark"` |
| 配列 / オブジェクト / 関数 | ❌ | ✅ | `columns`、`dataSource`、`sortConfig`、`rowClassName`、`customCell` |
| boolean | 存在で `true`、削除で `false` | `true` を代入すると空値 attribute に書き戻し | `<stk-table stripe>` == `el.stripe = true` |

実測による追加の 3 点：

- **スカラーの property 代入は attribute に書き戻ります**（`el.theme = 'dark'` → `theme="dark"`）。配列/オブジェクトは書き戻されません。よって**現在の値を読むために attribute を当てにせず**、property を読んでください。
- **boolean attribute が `true` に変換されるのは「空文字列」と「属性名と同じ値」のみ**（Vue の props 真偽変換）で、削除して初めて `false` です。`stripe="false"` は空でない文字列 `'false'` なので真値として効きます。オフにするには `removeAttribute` を使ってください。
- **`Number` 型の prop は attribute 経由でも数値に変換**されます：`row-height="28"` は `'28'` ではなく `28` になります。

```js
el.setAttribute('row-height', '36'); // ✅ 标量
el.setAttribute('data-source', '[]'); // ❌ 数组不能用 attribute
el.dataSource = [];                   // ✅
el.removeAttribute('stripe');         // ✅ 关闭布尔开关（而不是 setAttribute('stripe','false')）
```

## イベントマッピング

Vue 側のすべての `emit` は `CustomEvent` としてディスパッチされます：

| 規則 | 内容 |
| --- | --- |
| イベント名 | kebab-case を維持し、Vue 版と同一（`sort-change`、`area-selection-change`） |
| `scroll` / `scroll-x` | 要素上では `stk-scroll` / `stk-scroll-x` にリネームして送出（ネイティブのスクロールとの衝突を回避）。元の `scroll` CustomEvent は遮断されるため、`scroll` を購読するとネイティブイベントのみ届きます |
| `event.detail` | **Vue の emit 引数を順序どおり配列にまとめたもの** |
| `bubbles` / `composed` | いずれも `false` |

### detail はオブジェクトではなく配列

```js
// Vue 版：emit('sort-change', col, order, data, sortConfig)
el.addEventListener('sort-change', e => {
    e.detail.length;              // 4
    const [col, order, data, sortConfig] = e.detail;
});

// Vue 版：emit('row-click', ev, row, { rowIndex })
el.addEventListener('row-click', e => {
    const [mouseEvent, row, { rowIndex }] = e.detail;
});
```

全イベントと `detail` のタプル型は `StkTableEventDetails`（`stk-table-vue/web-component` が export）に定義されています。例：

```ts
'sort-change': [StkTableColumn<DT> | null, Order, DT[], SortConfig<DT>];
'row-click': [MouseEvent, DT, { rowIndex: number }];
'current-change': [MouseEvent | null, DT | undefined, { select: boolean }];
'area-selection-change': [AreaSelectionRange[]];
'stk-scroll': [Event, { startIndex: number; endIndex: number }];
```

::: warning リスナーはエレメント自身に绑定してください
`bubbles: false` かつ `composed: false` のため、イベントは親へバブリングせず、Shadow の境界も越えません。`document.addEventListener('sort-change', ...)` やコンテナへの委任では受け取れません。
:::

### v-model の構文糖はない

Vue 版の `v-model:columns` に対応するイベント `update:columns` は同じ名前の `CustomEvent` としてディスパッチされ、`detail[0]` が更新後の列配列です：

```js
el.addEventListener('update:columns', e => {
    el.columns = e.detail[0]; // 自己写回，等价于 v-model:columns
});
```

## インスタンスメソッド

`defineExpose` のメソッドと状態はランタイムにより**そのままエレメントへ代理**されます。ref はアンラップ済み（`el.sortCol` は `ComputedRef` ではなく値を返す）で、`.$` も `.value` も `getInstance()` も不要です：

```js
el.scrollTo({ top: 1200 });
el.setSorter('age', 'asc');
el.setCurrentRow(3);                  // 传 rowKey 或行对象均可
el.setHighlightDimRow([1, 2, 3]);
el.getSelectedArea();                 // { rows, cols, ranges }
el.getTableData();                    // 当前工作数据
el.initVirtualScroll();               // 容器尺寸变了之后重算可视区
console.log(el.sortCol, el.sortStates); // 状态是只读语义，请勿直接赋值
```

一覧と引数は [Expose インスタンスメソッド](/ja/main/api/expose) を参照してください。

::: warning setHighlightDimRow / setCurrentRow が行を見つけられない
ほぼすべて `rowKey` を `dataSource` より後に代入していることが原因です。[代入順](#2-代入順)を参照してください。
:::

## テーマ

互いに衝突しない 3 つの経路。

### `theme` attribute

```html
<stk-table theme="dark"></stk-table>
```

Vue 版と同じく、shadow 内の `.stk-table.dark` / `.stk-table.light` に対応します。

### `--stk-*` CSS 変数

コンポーネント内部の変数はもともと shadow 内でのみ宣言されていたため、ホスト側に `--border-color` を書いても要素自身の同名宣言に上書きされていました。そこでスタイル層に **`--stk-*` エイリアス層**（`--stk-border-color`、`--stk-td-bgc`、`--stk-th-bgc`、`--stk-highlight-color`、`--stk-tree-guide-color`、`--stk-row-height` など）を追加しています。カスタムプロパティは Shadow の境界を越えて継承されるので、ホストまたは任意の祖先に書けば効きます：

```css
stk-table {
    --stk-border-color: #2b3a4d;
    --stk-td-bgc: #10161f;
    --stk-th-bgc: #1a2330;
    --stk-th-color: #9fd3ff;
}
```

::: warning 1 つのエイリアス値が 2 種類の配色に同時適用されます
エイリアスは**単一の入口**です。`--stk-td-bgc` はライト／ダーク両方のデフォルトを同時に置き換えるため、「ライトは色 A、ダークは色 B」を表せません。テーマごとに色を分けたい場合は、テーマクラスを持つ外側コンテナに書いてクラスを切り替えてください：

```css
.app-dark stk-table { --stk-td-bgc: #10161f; }
.app-light stk-table { --stk-td-bgc: #fff; }
```

:::

利用可能なエイリアスは成果物のスタイル内で `--stk-` 接頭辞を検索すれば列挙でき、Vue 版の変数名と 1 対 1 です（`--stk-xxx` → `--xxx`）。

### `::part()`

shadow 内から export されているパーツ：`container`（スクロールコンテナ `.stk-table`）、`table`（`table.stk-table-main`）、`scrollbar` / `scrollbar-vertical` / `scrollbar-horizontal`、`no-data`。

```css
stk-table::part(scrollbar) { background: #ff6b6b; opacity: 1; }
stk-table::part(container) { outline: 2px solid #0a84ff; }
stk-table::part(table) { font-variant-numeric: tabular-nums; }
```

::: tip
`::part()` は **`part` 属性を持つエレメントそのもの**にしかマッチせず、その子孫には及びません。セルのスタイルを変えたい場合は `--stk-*` 変数を使うか、Vue 版 + CSS クラスを利用してください。
:::

### テーマ切替アニメ（オプトイン）

Vue 形態ではテーマ切替アニメが既定で有効です。`@property` が `--border-color` や `--td-bgc` を `<color>` として登録し、`transition-property` がそれを補間します。

WC 形態では**既定で即時切替**になります。原因は View Transitions ではなく、`@property` の登録スコープが所属するスタイルシートの tree scope だという点にあります。産物は样式を shadow root に注入するため、Chrome ではその登録が効きません。未登録のカスタム属性は補間できないので、トランジション黙って消えます。

```js
import { enableThemeTransition } from 'stk-table-vue/web-component';

enableThemeTransition(); // 登録をドキュメント級に補注入する
```

同じ要素で `background-color` を密にサンプリングした実測値：未呼び出しでは 2 通りの値・中間フレーム 0、呼び出し後では 16 通りの値・中間フレーム 14。

::: warning このスイッチにはグローバルな代償があります
登録は文書全体に及び、本ライブラリの属性名には前置辞がありません（`--border-color`、`--td-bgc` …）。登録するとこれらの名前は文書全体で `initial-value` を持つ `<color>` に固定され、ホスト側が同じ名前を色以外（`box-shadow` 全体やグラデーションなど）に使っている箇所は黙って無効化されます。影響を受け入れられる場合のみ呼び出してください。冪等ですが元には戻せません。
:::

3 つの FLIP スイッチ（`colOrderChange` / `rowOrderChange` / `rowExpand`）は Web Animations API を使い同一ツリー内で動作するため、WC でも追加の対応は不要です。
## スロットの有効範囲

| スロット | WC 形態 | 説明 |
| --- | --- | --- |
| `empty` | ✅ | light DOM の静的コンテンツ、`<div slot="empty">…</div>` |
| `customBottom` | ✅ | 同上、テーブル下部に描画 |
| `tableHeader` | ❌ | スコープ付きスロット（slot props は `{col}`） |
| `expand` | ❌ | スコープ付きスロット（slot props は `{row, col}`） |

::: warning スコープ付きスロットを「縮退」でなく「無効化」する理由
light DOM では slot props をテンプレートに渡せませんが、ホストが書いたノードはブラウザによって同名の `<slot>` に割り当てられ、組み込み描画を丸ごと置き換えてしまいます。結果は**ヘッダータイトル／展開行内容が静かに空白になる**ことで、「非対応」と明示するよりもたちが悪くなります。そのため WC エントリーはスロット採納前にこれらの `slot` 属性を取り外し、組み込み描画を守ったうえで 1 回だけ `console.warn` を出します。
:::

代替策：

- ヘッダータイトルをカスタムしたい → `columns[].title` を直接設定する（プレーンテキストの前処理まで）。凝ったものは Vue 版の `tableHeader` / `customHeaderCell` へ。
- 展開行の内容 → `expandConfig` の既存オプションを利用。カスタムコンテンツが必要なら Vue 版へ。
- 表合計行 → `footerData` prop を使用（**`footer` という名前のスロットはありません**。Vue 版にもありません）。

## React でのラップ

ブリッジライブラリは不要です。ポイントは 3 つ：**property は `useEffect` で代入**、**イベントは `addEventListener`**、**サイズは CSS**。React の `onXxx` プロパティは CustomEvent を知らず（`detail` に到達できない）、JSX に書いた真偽フラッグは `virtual="true"` のような空でない文字列になるため、property 代入に統一するのが最も安全です。

```tsx
import { useEffect, useRef } from 'react';
import type { StkTableElementLike } from 'stk-table-vue/web-component';
import 'stk-table-vue/web-component';
import './table.css';

type Row = { id: number; name: string; age: number };

export function StkTable({
    columns,
    dataSource,
    onSortChange,
}: {
    columns: StkTableElementLike['columns'];
    dataSource: Row[];
    onSortChange?: (detail: [unknown, unknown, Row[], unknown]) => void;
}) {
    const ref = useRef<StkTableElementLike<Row>>(null);

    // 标量 → rowKey → 大数组，顺序即契约
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        el.virtual = true;
        el.rowHeight = 28;
        el.rowKey = 'id'; // 必须先于 dataSource
        el.columns = columns;
        el.dataSource = dataSource;
    }, [columns, dataSource]);

    useEffect(() => {
        const el = ref.current;
        if (!el || !onSortChange) return;
        const handler = (e: CustomEvent) => onSortChange(e.detail as never);
        // bubbles:false —— 只能绑在元素自身
        el.addEventListener('sort-change', handler);
        return () => el.removeEventListener('sort-change', handler);
    }, [onSortChange]);

    return <stk-table ref={ref} />;
}
```

```css
/* table.css —— 尺寸契约；CSS 变量也可以走 React 的 style={{ '--stk-td-bgc': '#10161f' }} */
stk-table {
    display: block;
    width: 100%;
    height: 460px;
}
```

::: tip
- ref を正確な型にしたい場合は、プロジェクト側で次の宣言を追加してください：`declare global { namespace JSX { interface IntrinsicElements { 'stk-table': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> } } }`（成果物は `HTMLElementTagNameMap` を宣言していますが、JSX はそれを読みません）。
- Angular のテンプレートは未知エレメントのプロパティで `unknown property` を報告します。代入は `@ViewChild` + `ngAfterViewInit` に置くか、`CUSTOM_ELEMENTS_SCHEMA` を追加してください。
:::

## 能力差表

| 能力 | Vue 版 | WC 版 | 理由 | 代替策 |
| --- | --- | --- | --- | --- |
| 基本描画 / 仮想スクロール X·Y / ソート / 固定列 / ツリー / 行展開 / 列幅変更 / 行・列ドラッグ / エリア選択 / ハイライトアニメ / セル結合 / テーマ / `footerData` / `::part()` | ✅ | ✅ | コンポーネント能力自体は Vue のテンプレート構文に依存しません。エリア選択 feature は WC エントリー内で `registerFeature(useAreaSelection)` により事前登録済み、ホスト側の設定は不要 | — |
| 静的スロット `empty` / `customBottom` | ✅ | ✅ | ネイティブの slot 割当 | light DOM に子ノードを直接書く |
| スコープ付きスロット `tableHeader` / `expand` | ✅ | ❌ | light DOM では slot props を渡せません。エントリー側で `slot` 属性を外し警告を出して組み込み描画を守ります | `columns[].title` / `expandConfig` を使うか、Vue 版へ |
| `VirtualTree` / `VirtualTreeSelect` | ✅（`stk-table-vue/src/*`） | ❌ | WC エントリーは `<stk-table>` のみ登録。加えて `VirtualTreeSelect` のドロップダウンは `Teleport` で `body` に描画されるのに対し、コンポーネントスタイルは shadow root のみに注入されるため、境界の外に出たパネルはスタイルを失います | ツリーは `<stk-table>` の `treeConfig` を利用。独立したツリーコントロールが必要なら Vue 版へ |
| `createFilterCell` / `createEditableCell` / `createCheckboxCell` / `createNumberCell` / `createChangeCell` | ✅ | ❌ | WC エントリーは自己完結性を保つため `src/StkTable/index.ts` を敢えて参照せず、カスタムセル実装を取り込んでいません | 表示用の文字列は `dataSource` 側で前処理。空値は `emptyCellText` コールバック。フィルタ／編集は自作するか `update:columns` で同期 |
| `customCell` / `customHeaderCell` | ✅ | ❌ | Vue のコンポーネントオブジェクトが必要です。成果物は `h` など Vue のユーティリティを export していないため、非 Vue ホストでは作れません | 同上 |
| `viewTransition.theme`（テーマ切替トランジション） | ✅ 既定で有効 | ⚠️ 明示的なオプトインが必要 | テーマトランジションは純粋な CSS です。`@property` で変数を `<color>` として登録し、`transition-property` で補間します。しかし `@property` の登録スコープはスタイルシートが存在する tree scope であり、産物は shadow root へ样式を注入するため、Chrome ではその登録が効きません＝未登録の変数は補間されずテーマは即時切替になります | `enableThemeTransition()` を呼ぶと `@property` をドキュメント級に補注入して有効化できます（実測で 14 フレームの中間色を確認）。代償：登録は文書全体に及び、本ライブラリの变量名は前置辞なしのため、ホストが `--border-color` などを色以外に使っている場合黙って無効化されます。`colOrderChange` / `rowOrderChange` / `rowExpand` は WAAPI 利用で同一ツリー内のため不要です |
| `v-model:columns` | ✅ | ⚠️ 構文糖なし | テンプレート糖は DOM 世界に存在しません | `update:columns` を監視して自分で `el.columns` に書き戻す |
| Vue 2.7 | ✅ | ❌ | `defineCustomElement` は Vue 3 固有の API | Vue 2.7 は ES 成果物 + 手動 `Vue.component` を継続利用 |
| サイズ | `vue` は外部依存（tree-shake 可） | `lib-wc/stk-table-wc.js` ≈ 449 kB / gzip ≈ 117 kB、**Vue ランタイム込み** | 自己完結が必須（ホストに Vue がない）ため | Vue ホストは `stk-table-vue` の ES 成果物をそのまま使う |

## 複数のバージョンを並存させる

異なるビルドの WC 産物が同じページに読み込まれた場合（既存の 1.2.x と新しい 1.3.x など）、`stk-table` という名前を持てる実装は 1 つだけです。先に登録された方が勝ちとなり、後から読み込んだ産物は上書きしません。

その場合、産物はモジュール読み込み時に警告を出し、黙って失敗することはありません：

```
[stk-table] 标签 <stk-table> 已被其他实现（OldFake）注册，本次加载的产物未生效。
```

この警告を見たとき、`<stk-table>` に `columns` / `dataSource` を代入しても意図した描画はされません（名前を確保している側が描画します）。本当に並存させるには、新しい方に別のタグ名を与えてください：

```js
import { defineStkTable } from 'stk-table-vue/web-component';

defineStkTable('stk-table-v2'); // 既存の <stk-table> と並存
```

注意：

- カスタムエレメント仕様上 **1 つのコンストラクタは 1 度しか `define` できない**ため、別名ごとに新しいエレメントクラスが生成されます（挙動は同じ）。
- 手書きの d.ts が `HTMLElementTagNameMap` を拡張するのは既定名 `stk-table` のみです。別名は自分で型を断言してください：`document.createElement('stk-table-v2') as StkTableElement`。
- 同じ Vue アプリでは形態を 1 つに決めてください。Vue ホストは `stk-table-vue` を使い、`stk-table-vue/web-component` を併用するとページに Vue ランタイムが 2 系統入ります。

## ビルドとサイズ

成果物は npm パッケージに同梱済みで、**通常はビルド不要**です。ソース変更やカスタムバンドルを作る場合のみ使います：

```sh
$ npm run build:wc   # vite build --config vite.config.wc.ts → lib-wc/stk-table-wc.js
```

Vue 向けビルドとの 3 つの違い：

1. **`vue` を external にしない**：Vue ランタイムを成果物に埋め込むことで、非 Vue ホストでも依存ゼロで `<stk-table>` が動きます；
2. **CSS を別ファイルに出さない**：スタイルはエントリーで `?inline` により文字列へ変換し、`defineCustomElement({ styles })` で shadow root に注入するため、読み込むべき `style.css` は**存在しません**；
3. **`process.env.NODE_ENV` を `define` 必須**：Vite は lib モードであえてこの式を残し、消費側のバンドラに置換させます。ブラウザに `process` は無いため、このソースを自前バンドルすると `process is not defined` になります。カスタムバンドル時は明示的に補ってください：

```ts
// 自行二次打包 / 走 CDN 构建时的必需项
define: { 'process.env.NODE_ENV': JSON.stringify('production') }
```

型宣言 `lib-wc/stk-table-wc.d.ts` は**手書きでリポジトリ管理**されています（`defineCustomElement` のラッパー型推論は信頼できないため）。そのため `build:wc` は `emptyOutDir: false` です。

::: tip 混在
同じページに Vue コンポーネントと `<stk-table>` を共存させることは可能です（本サイトのデモページがまさにその混在です）。ただしそれぞれが Vue ランタイムを持つためサイズは加算されます。本番ではページ単位で分離することを推奨します。
:::

## 関連

- [Web Component デモ](/ja/demos/web-component)
- [Expose インスタンスメソッド](/ja/main/api/expose)
- [Emits イベント](/ja/main/api/emits)
- [Slots スロット](/ja/main/api/slots)
- [クイックスタート](/ja/main/start/start)
