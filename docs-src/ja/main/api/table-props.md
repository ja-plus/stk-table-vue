# Table Props テーブル設定
```ts
<StkTable
  ...[props]
/>
```
## API

### width

テーブル幅

```ts
width?: string;
```

### minWidth

最小テーブル幅 @deprecated 0.9.1 cssセレクター`.stk-table-main`で設定

```ts
minWidth?: string;
```

### maxWidth

テーブル最大幅 @deprecated 0.9.1 cssセレクター`.stk-table-main`で設定

```ts
maxWidth?: string;
```

### stripe

シマシマ条纹

```ts
stripe?: boolean;
```

### fixedMode

table-layout:fixedを使用するか

```ts
fixedMode?: boolean;
```

### headless

ヘッダーを非表示にするか

```ts
headless?: boolean;
```

### theme

テーマ、ライト、ダーク

```ts
theme?: 'light' | 'dark';
```

### rowHeight

行の高さ
- `props.autoRowHeight` が `true` の場合、期待値として計算に使用されます。実際の行の高さには影響しません。
- 動的に変更できます。変更後、表示行数とスクロール高さが自動で再計算されます（行の高さは `--row-height` で制御され、同期して更新されます）。

```ts
rowHeight?: number;
```

### autoRowHeight

可変行の高さにするか
- `true`に設定すると、`props.rowHeight` は期待値として計算に使用されます。実際の行の高さには影響しません。

```ts
autoRowHeight?: boolean | {
  /** 推定行の高さ（rowHeightより優先） */
  expectedHeight?: number | ((row: DT) => number);
};
```

### rowHover

マウスホバー時の行をハイライトするか

```ts
rowHover?: boolean;
```

### rowActive

選択した行をハイライトするか

```ts
rowActive?: boolean | {
  /** 行選択機能を有効にするか default: true */
  enabled?: boolean;
  /** 行選択を無効にするか default: () => false */
  disabled?: (row: DT) => boolean;
  /** 選択を解除できるか default: true */
  revokable?: boolean;
};
```

### headerRowHeight

ヘッダー行の高さ。default = rowHeight
- 動的に変更できます。ヘッダーが占有するボディ行数（`pageSize`）が再計算されます。

```ts
headerRowHeight?: number | null;
```

### footerRowHeight

フッター行の高さ。default = rowHeight
- 動的に変更できます。フッター行はスクロール領域の下部に固定表示され、仮想スクロールの総高さには含まれません。

```ts
footerRowHeight?: number | string | null;
```

### virtual

仮想スクロール

```ts
virtual?: boolean;
```

### virtualX

横方向仮想スクロール（列幅を設定する必要があります）

```ts
virtualX?: boolean;
```

### columns

テーブル列設定

浅い監視、変更時は参照を修正してください

```ts
columns?: StkTableColumn<any>[];
```

### dataSource

データソース

浅い監視、変更時は参照を修正してください

```ts
dataSource?: any[];
```

### rowKey

行の一意キー（行の一意値はundefinedにできません）

```ts
rowKey?: UniqKeyProp;
```

### colKey

列の一意キー。デフォルト`dataIndex`

```ts
colKey?: UniqKeyProp;
```

### emptyCellText

空値の表示テキスト

```ts
emptyCellText?: string | ((option: { row: DT; col: StkTableColumn<DT> }) => string);
```

### noDataFull

データなしの高さがいっぱいになるか

```ts
noDataFull?: boolean;
```

### showNoData

データなしを表示するか

```ts
showNoData?: boolean;
```

### sortRemote

サーバーサイドソートかどうか、trueの場合はデータをソートしません

```ts
sortRemote?: boolean;
```

### showHeaderOverflow

ヘッダーがオーバーフロー時に...を表示するか

```ts
showHeaderOverflow?: boolean;
```

### showOverflow

ボディがオーバーフロー時に...を表示するか

```ts
showOverflow?: boolean;
```

### showTrHoverClass

行hover classを追加するか

```ts
showTrHoverClass?: boolean;
```

### cellHover

マウスホバー時のセルをハイライトするか

```ts
cellHover?: boolean;
```

### cellActive

選択したセルをハイライトするか

```ts
cellActive?: boolean;
```

### selectedCellRevokable

セルをもう一度クリックして選択を解除できるか (cellActive=true)

```ts
selectedCellRevokable?: boolean;
```

### areaSelection

セル範囲選択（ドラッグ選択）を有効にするか

```ts
areaSelection?: boolean | {
  /**
   * コピー時のセルテキストフォーマットコールバック。
   * customCellカスタム描画を使用している場合、コピー内容が表示内容と一致するようにこのコールバックを提供するべきです。
   * @param row 行データ
   * @param col 列設定
   * @param rawValue row[col.dataIndex]の元の値
   * @returns クリップボードにコピーするテキスト
   */
  formatCellForClipboard?: (row: DT, col: StkTableColumn<DT>, rawValue: any) => string;
  /**
   * キーボードで選択範囲を移動を有効にするか。
   * 有効にすると、方向キー/Tab/Shift+Tabで選択範囲を移動でき、Excelのような動作になります。
   * この機能を有効にすると、元のキーボードスクロール動作は無効になります。
   * @default false
   */
  keyboard?: boolean;
};
```

### headerDrag

ヘッダーをドラッグできるか。コールバック関数をサポート。

```ts
headerDrag?:
  | boolean
  | {
      /**
       * 列交換モード
       * - none - 何もしない
       * - insert - 挿入（デフォルト値）
       * - swap - 交換
       */
      mode?: 'none' | 'insert' | 'swap';
      /** ドラッグを無効にする列 */
      disabled?: (col: StkTableColumn<DT>) => boolean;
    };
```

### rowClassName

行にclassNameを追加

```ts
rowClassName?: (row: any, i: number) => string;
```

### colResizable

列幅をドラッグできるか（v-model:columnsを設定する必要があります）
**設定しない** 列のminWidth、**必ず** widthを設定してください
列幅ドラッグ時、各列にはwidthが必要で、minWidth/maxWidthは効果がありません。table widthは"fit-content"になります。
- props.columnsのwidth属性が自動更新されます

```ts
colResizable?: boolean | {
  /** ドラッグを無効にする列 */
  disabled?: (col: StkTableColumn<DT>) => boolean;
};
```

### colMinWidth

ドラッグ可能な最小列幅

```ts
colMinWidth?: number;
```

### bordered

セル分割線。
デフォルトは横縦両方あり
"h" - 横線のみ
"v" - 縦線のみ
"body-v" - ボディのみ縦線
"body-h" - ボディのみ横線

```ts
bordered?: boolean | 'h' | 'v' | 'body-v' | 'body-h';
```

### autoResize

仮想スクロールの高さと幅を自動再計算。デフォルトtrue
[非反応式]
関数を渡すとリサイズ後のコールバックになります

```ts
autoResize?: boolean | (() => void);
```

### fixedColShadow

固定列の影を表示するか。パフォーマンス節約のため、デフォルトはfalse。

```ts
fixedColShadow?: boolean;
```

### optimizeVue2Scroll

vue2スクロールを最適化

```ts
optimizeVue2Scroll?: boolean;
```

### sortConfig

ソート設定

```ts
sortConfig?: {
  /** 空値を下に配置するか */
  emptyToBottom: boolean,
  /** デフォルトソート（1.初期化時にトリガー 2.ソート方向がnullのときにトリガー） */
  defaultSort?: {
      dataIndex: keyof T;
      order: Order;
  };
  /**
   * 文字列ソートにString.prototype.localCompareを使用するか
   * デフォルトtrue（歴史的な設計問題、互換性のためデフォルトtrue）
   */
  stringLocaleCompare?: boolean;
},
```

### hideHeaderTitle

ヘッダーマウスホバーのタイトルを非表示。dataIndex配列を渡せます

```ts
hideHeaderTitle?: boolean | string[];
```

### highlightConfig

ハイライト設定

```ts
highlightConfig?: {
  /** ハイライト持続時間(s) */
  duration?: number;
  /** ハイライトフレームレート*/
  fps?: number;
};
```

### seqConfig

番号列設定

```ts
seqConfig?: {
  /** 番号列の開始インデックス ページネーション対応 */
  startIndex?: number;
};
```

### expandConfig

展開行設定

```ts
expandConfig?: {
  height?: number;
};
```

### dragRowConfig

行ドラッグ設定

```ts
dragRowConfig?: {
  mode?: 'none' | 'insert' | 'swap';
};
```

### cellFixedMode

固定ヘッダー、固定列の実装方式。
[非反応式]
relative：固定列はprops.columnsの両端に配置する必要があります。
- 列幅が変更される可能性がある場合は慎重に使用してください。
- 複数レベルヘッダーの固定列は慎重に使用してください

低バージョンブラウザーでは只能是'relative'、

```ts
cellFixedMode?: 'sticky' | 'relative';
```

### smoothScroll

スムーズスクロールするか
- default: chrome < 85 || chrome > 120 ? true : false
- false: wheelイベントでスクロール。スクロール过快による白画面を防止。
- true: wheelイベントを使用しないスクロール。マウスホイールスクロールがよりスムーズに。白画面が発生する可能性あり。

```ts
smoothScroll?: boolean;
```

### scrollRowByRow

整数行単位の縦スクロール
- `scrollbar` はテーブル本体のネイティブ縦スクロールバーの操作時にのみ有効です。詳しくは[行単位スクロール](/ja/main/table/basic/scroll-row-by-row)を参照してください。

```ts
scrollRowByRow?: boolean | 'scrollbar';
```

### scrollbar

カスタムスクロールバー設定
- false: テーブル本体のネイティブスクロールバーを使用（デフォルト）
- true: 組み込み DOM つまみを使用（`mode: 'dom'`）
- ScrollbarOptions: カスタムスクロールバーを有効化して設定（`mode` 省略時は DOM つまみ）

```ts
scrollbar?: boolean | {
  /** スクロールバーを有効にするか */
  enabled?: boolean;
  /** テーブル本体のネイティブ、DOM つまみ、または独立したネイティブプロキシ */
  mode?: 'native' | 'dom' | 'native-proxy';
  /** 垂直スクロールバー幅 default: 8 */
  width?: number;
  /** 水平スクロールバー高さ default: 8 */
  height?: number;
  /** スクロールバースライダー最小幅 default: 20 */
  minWidth?: number;
  /** スクロールバースライダー最小高さ default: 20 */
  minHeight?: number;
};
```

### treeConfig

ツリー設定

```ts
treeConfig?: {
  /** デフォルトですべてのツリーノードを展開 */
  defaultExpandAll?: boolean;
  /** デフォルトで展開するノードキー */
  defaultExpandKeys?: UniqKey[];
  /** デフォルトで展開ずるレイヤー数 */
  defaultExpandLevel?: number;
  /** 子ノードの遅延読み込みを有効化、デフォルト false <Badge type="tip" text="^1.2.7" /> */
  lazy?: boolean;
  /** 子行配列を resolve する Promise を返す遅延読み込み関数 <Badge type="tip" text="^1.2.7" /> */
  loadMethod?: (row: DT, col: StkTableColumn<DT>) => Promise<DT[]>;
  /** 遅延読み込み時に「子ノードあり」を判定するフィールド名、デフォルト 'hasChildren' <Badge type="tip" text="^1.2.7" /> */
  hasChildField?: string;
  /** loadMethod が reject された時のコールバック <Badge type="tip" text="^1.2.7" /> */
  onLoadError?: (error: unknown, row: DT, col: StkTableColumn<DT>) => void;
  /** ツリー列のインデント領域に階層ごとに縦のガイドラインを描画、デフォルト false <Badge type="tip" text="^1.2.7" /> */
  showGuide?: boolean;
};
```

::: tip 遅延読み込み（`lazy`）
- 有効化すると、「子ノードありマーク済み但未読み込み」の行を展開時に `loadMethod(row, col)` を呼び、resolve された子ノードを自動で展平データに統合します。
- 展開可能判定：行の `children` が存在するか `row[hasChildField]`（デフォルト `hasChildren`）が真なら展開矢印を表示、どちらも無ければリーフノード。
- 読み込み中、行に `@private` フィールド `__T_LOADING__` を設定し、**行全体（`<tr>`）**に `is-tree-loading` クラスを付与し、矢印位置に組み込みローディングアイコンを表示します。成功はキャッシュ（再リクエストなし）され、失敗は折りたたみのまま次回展開で再試行され `onLoadError` を呼びます。
- `lazy` 時、`defaultExpandAll` / `defaultExpandLevel` と `setTreeExpand(..., { all: true } / { level })` は未読み込み分岐で展開を停止します（暗黙的な連鎖読み込みなし）；`setTreeExpand(row, { parents: true })` は未読み込みの祖先をオンデマンドで連鎖読み込みします。

詳しくは [ツリー - 子ノードの遅延読み込み](/ja/main/table/basic/tree.html#子ノードの遅延読み込み) を参照してください。
:::

::: tip インデントガイドライン（`showGuide`）
- 有効化すると、`tree-node` 列が行のインデント領域に階層ごとに縦のガイドラインを描画します。祖先スロットのみを描画し、行自身のコントロールマスには線を引きません。デフォルト `false`、無効時は従来のインデントのみを維持します。
- CSS 変数で見た目を変更可能：`--tree-guide-color`（色）、`--tree-guide-width`（線幅、デフォルト `1px`）、`--tree-guide-mask`（破線マスク、デフォルト `none` は実線。縦の repeating グラデーションで交差させて破線に、例：`repeating-linear-gradient(to bottom, #000 0 4px, transparent 4px 8px)`）。ダークテーマは個別のデフォルト値を持ちます。
- より広い矢印／アイコンに差し替える場合は `--tree-indent-width`（既定 `16px`）を上書きすれば、インデントマス・コントロール枠・ガイド線のピッチが連動します。`tree-node` 列に `customCell` を当ててセル全体を自作する描画（フォルダ開閉アイコンの例付き）は[ファイル管理ツリー](/ja/demos/file-tree)を参照してください。

詳しくは [ツリー - インデントガイドライン](/ja/main/table/basic/tree.html#インデントガイドライン) を参照してください。
:::

### viewTransition

テーブル操作の遷移動画（デフォルト有効）。列入れ替え / 行入れ替え / 展開折りたたみは FLIP 変位アニメーションで新しい位置へスライドします。非対応環境や「視差効果を減らす」設定ではアニメーションなしで即時切り替わります。`false` ですべて無効。設定オブジェクトはホワイトリストで、明示的に `true` にした項目のみ再生されます。

`colResize`（列幅調整）はデフォルト無効で、明示的に有効化する必要があります。テーマ切替の遷移は CSS で実現しており、デフォルト有効で、`theme: false` で無効化できます。

テーマ切替の遷移は CSS（`@property` で登録した色変数 + `transition`）で実現しており、この prop の対象外です。時間とイージングは `--stk-theme-duration` / `--stk-theme-easing` で調整します。

```ts
viewTransition?: boolean | {
  /** ヘッダードラッグでの列入れ替え時の遷移 default: true */
  colOrderChange?: boolean;
  /** 行ドラッグでの入れ替え時の遷移 default: true */
  rowOrderChange?: boolean;
  /** 行展開/折りたたみ・ツリー開閉の遷移 default: true */
  rowExpand?: boolean;
  /** 列幅調整後、押し出された列が新しい位置へスライド default: false */
  colResize?: boolean;
  /** props.theme 切替時の遷移（CSS 実装） default: true */
  theme?: boolean;
  /** 遷移時間（ms）。正の有限値以外は無効化 default: 250 */
  duration?: number;
  /** イージング曲線（CSS timing function） default: 'cubic-bezier(0.2, 0, 0.2, 1)' */
  easing?: string;
};
```

::: tip
詳しくは [View Transition 遷移動画](/ja/main/table/advanced/view-transition)
:::

### domBody

tbody を命令的 DOM で描画して高速化します（実験的、Vue 3 のみ）。デフォルトの `false` では従来の Vue テンプレート（vnode）パスを使用します。利用前に `useDomBody` の登録が必要です。

```ts
domBody?: boolean;
```

```ts
import { registerFeature, useDomBody } from 'stk-table-vue';
registerFeature(useDomBody);
```

プレーンテキスト / `seq` / `customCell` 列に対応し、ツリー・展開・ドラッグ行・`scrollRowByRow` は自動的にテンプレートパスへフォールバックします。

詳細は [DOM レンダリング高速化](/ja/main/table/advanced/dom-body) を参照してください。


### experimental

実験的機能設定

```ts
experimental?: {
  /** transformでスクロールをシミュレート */
  scrollY?: boolean;
};
```

### footerData

テーブルフッター合計行データ

```ts
footerData?: DT[];
```
