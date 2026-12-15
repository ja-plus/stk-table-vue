# スクロールバー

## スタイル
コンポーネントはデフォルトでブラウザーの**ネイティブスクロールバー**を表示します（`mode: 'native-proxy'`）。外観はブラウザーと OS に従います。

CSS でテーブルのスクロールバーや右下の角を装飾するには、`mode: 'native'` を指定し、`StkTable` にクラスを追加します。

```vue
<StkTable class="scrollbar" :scrollbar="{ mode: 'native' }" />
```
```css
.scrollbar::-webkit-scrollbar {
    /* ..... */
}
```

以下の例では `::-webkit-scrollbar` を使用してスクロールバーのスタイルを設定しています。

<demo vue="basic/scrollbar-style/ScrollbarStyle.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scrollbar-style/ScrollbarStyle.vue"></demo>

`Blink` または `webkit` エンジンを使用するブラウザ（Chrome、Safari、Opera）で効果的です（[::-webkit-scrollbar | MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/::-webkit-scrollbar) を参照）。

## 組み込みスクロールバー <Badge type="tip" text="^0.9.0" />

<span style="color: #ff9800;">スクロール時に画面が白くなる問題を解決できます。</span>

### DOM つまみ

DOM実装の組み込みスクロールバー、`props.scrollbar` を介して有効にします。

```ts 
<StkTable
  virtual
  scrollbar //[!code ++]
></StkTable>
<StkTable
  virtual 
  :scrollbar="{ width: 10, height: 10 }" // [!code ++]
></StkTable>
```
::: tip 注意
* 仮想スクロール（`virtual`）を使用している場合にのみ効果的です。
* モバイル端末では効果ありません。(`^0.11.13`)
* ドラッグ中のサムはポインタと 1:1 で追従：コンテンツ位置は「トラック上のサムの割合 × リアルタイムの総高」で換算されるため、ドラッグ中に `autoRowHeight` の実測で総高が変わってもサムはずれません。一度トラックの端までドラッグすればコンテンツの末尾まで到達し、離しても位置は変わりません。
:::

<demo vue="basic/scrollbar-style/CustomScrollbar.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scrollbar-style/CustomScrollbar.vue"></demo>

### ネイティブスクロールバーのプロキシ <Badge type="tip" text="^1.3.1" />

<span style="color: #ff9800;">1.3.1 以降、`scrollbar` を省略した場合のデフォルトモードです。</span>

```vue
<StkTable virtual virtual-x :scrollbar="{ mode: 'native-proxy' }" />
```

`native-proxy` モードは横縦のスクロールバーを独立したネイティブスクロール領域に置き、テーブルと双方向に同期します。外観、表示・非表示、ドラッグはブラウザーと OS に従い、仮想スクロールで内容が更新されてもスクロール領域は置き換わりません。`scrollbar` または `mode: 'dom'` は従来の DOM つまみを使い、`width`、`height`、`minWidth`、`minHeight` は DOM モードでのみ有効です。タッチ端末ではテーブル自体をスクロールします。

<demo vue="basic/scrollbar-style/NativeScrollbar.vue"></demo>

### APIリファレンス

#### ScrollbarOptions 型

```typescript
interface ScrollbarOptions {
  /** スクロールバーを有効にするかどうか */
  enabled?: boolean;
  /** テーブル本体のネイティブ、DOM つまみ、または独立したネイティブプロキシ */
  mode?: 'native' | 'dom' | 'native-proxy';
  /** 垂直スクロールバーの幅 デフォルト: 8 */
  width?: number;
  /** 水平スクロールバーの高さ デフォルト: 8 */
  height?: number;
  /** スクロールバーサム最小幅 デフォルト: 20 */
  minWidth?: number;
  /** スクロールバーサム最小高さ デフォルト: 20 */
  minHeight?: number;
}
```

`mode` の値：

| 値 | 説明 |
| --- | --- |
| `'native'` | テーブル本体のネイティブスクロールバー（`scrollbar: false` の場合のデフォルト） |
| `'dom'` | 組み込み DOM つまみ。`scrollbar: true` またはオブジェクト形式で `mode` を省略した場合のデフォルト |
| `'native-proxy'` | 独立したネイティブスクロール領域。テーブルと双方向に同期し、ブラウザー標準の外観を保ちます（デフォルト） |

### スタイルカスタマイズ

CSS変数を使用してスクロールバーの外観をカスタマイズできます：

```css
.stk-table {
  --scrollbar-thumb-color: #c1c1d7;
  --scrollbar-thumb-hover-color: #a8a8c1;
  --scrollbar-track-color: transparent;
}

/* ダークテーマ */
.stk-table.dark {
  --scrollbar-thumb-color: rgba(93, 96, 100, .9);
  --scrollbar-thumb-hover-color: #727782;
}
```

## キースクロール

> **前提**：**仮想スクロールが有効**な場合にのみ矢印キーを横取りします（無効時はブラウザ既定のスクロール）。さらに以下のいずれかを満たす必要があります：
>
> 1. マウスがテーブル上でホバーしている；または
> 2. **テーブルまたはその内部要素がキーボードフォーカスを持っている**：Tab でコンテナにフォーカス（仮想スクロール時は自動で `tabindex="0"`）、または並び替え可能なヘッダーにフォーカス。
>
> 条件 2 により、キーボードのみを使うユーザー（マウスを一度も触っていない）も矢印キーでスクロールできます。

| キー | 説明 | 機能 |
| --- | --- | --- |
| `ArrowUp` | 上矢印キー | 1行上にスクロール |
| `ArrowDown`| 下矢印キー | 1行下にスクロール |
| `ArrowLeft`| 左矢印キー | 50px左にスクロール |
| `ArrowRight`| 右矢印キー | 50px右にスクロール |
| `PageUp`| -- | 1ページ上にスクロール |
| `PageDown`| -- | 1ページ下にスクロール |
| `Home`| -- | 先頭までスクロール |
| `End`| -- | 末尾までスクロール |
