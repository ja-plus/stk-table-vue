# スクロールバー

## 組み込みスクロールバー <Badge type="tip" text="^0.9.0" />

<span style="color: #ff9800;">スクロール時に画面が白くなる問題を解決できます。</span>

### スクロールバーモード

`props.scrollbar` で組み込みスクロールバーを有効にします。DOM つまみとネイティブスクロールバープロキシに対応しています。

```vue
<StkTable virtual scrollbar />
<StkTable virtual :scrollbar="{ width: 10, height: 10 }" />
<StkTable virtual virtual-x :scrollbar="{ mode: 'native-proxy' }" />
```

- `scrollbar` または `mode: 'dom'`：組み込み DOM つまみ。`width`、`height`、`minWidth`、`minHeight` は DOM モードでのみ有効です。
- `mode: 'native-proxy'` <Badge type="tip" text="^1.3.1" />：横縦のスクロールバーを独立したネイティブスクロール領域に置き、テーブルと双方向に同期します。外観、表示・非表示、ドラッグはブラウザーと OS に従い、仮想スクロールで内容が更新されてもスクロール領域は置き換わりません。

::: tip 注意
* 仮想スクロール（`virtual`）を使用している場合にのみ効果的です。
* モバイル端末では効果ありません。(`^0.11.13`)
* タッチ端末ではテーブル自体をスクロールします。
:::

::: tip 将来のデフォルト挙動
`native-proxy` は現在明示的に有効にする必要があります。安定性が確認できれば、次のメジャーバージョンでテーブルのデフォルトの挙動になります。
:::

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
| `'native'` | テーブル本体のネイティブスクロールバー（デフォルト、`scrollbar: false`） |
| `'dom'` | 組み込み DOM つまみ。`scrollbar: true` またはオブジェクト形式で `mode` を省略した場合のデフォルト |
| `'native-proxy'` <Badge type="tip" text="^1.3.1" /> | 独立したネイティブスクロール領域。テーブルと双方向に同期し、ブラウザー標準の外観を保ちます |

## スタイルカスタマイズ

### ネイティブスクロールバー

コンポーネントはデフォルトで**ネイティブスクロールバー**を使用し、ブラウザのスクロールバースタイルに完全に依存します。

スクロールバースタイルをカスタマイズする必要がある場合は、CSS介して行うことができます。`class` を `StkTable` ノードに追加します。

```vue
<StkTable class="scrollbar"></StkTable>
```
```css
.scrollbar::-webkit-scrollbar {
    /* ..... */
}
```

以下の例では `::-webkit-scrollbar` を使用してスクロールバーのスタイルを設定しています。

<demo vue="basic/scrollbar-style/ScrollbarStyle.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scrollbar-style/ScrollbarStyle.vue"></demo>

`Blink` または `webkit` エンジンを使用するブラウザ（Chrome、Safari、Opera）で効果的です（[::-webkit-scrollbar | MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/::-webkit-scrollbar) を参照）。

### DOM つまみ

DOM つまみは次の CSS 変数で外観をカスタマイズできます（`mode: 'dom'` でのみ有効）：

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

### ネイティブスクロールバーのプロキシ (native-proxy)

`native-proxy` モードではスタイルの設定方法が異なります。独立したネイティブスクロール領域（`.stk-sb-native.horizontal` / `.stk-sb-native.vertical`）を描画するため、上記の CSS 変数は影響せず、テーブル本体のスクロールバーも非表示になります。外観をカスタマイズするには、`.stk-sb-native` のネイティブスクロールバーに直接スタイルを設定します：

```css
.stk-table .stk-sb-native::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.stk-table .stk-sb-native::-webkit-scrollbar-thumb {
  background-color: #c1c1d7;
  border-radius: 4px;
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
