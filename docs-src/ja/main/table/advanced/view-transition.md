# View Transition 遷移動画 <Badge type="tip" text="^1.3.0" />

テーブルの離散的な状態切替に遷移アニメーションを追加し、ハードジャンプを解消します：

- **列入れ替え / 行入れ替え / 展開・折りたたみ**：FLIP 変位アニメーション。影響を受ける行・列（中間でずれる列、展開により下へ押される行を含む）が古い位置から新しい位置へ実際に**スライド**し、展開で現れた行はフェードインも追加されます。Web Animations API ベースです。
- **テーマ切替**：純 CSS 実装。色カスタムプロパティを [`@property`](https://developer.mozilla.org/en-US/docs/Web/CSS/@property) で登録し、`transition` で補間します。JS は介在しません。

- **デフォルト有効**：列入れ替え / 行入れ替え / 展開折りたたみの FLIP 変位アニメーションはデフォルトで有効です。`:view-transition="false"` ですべて無効、設定オブジェクトを渡すと明示的に有効にした項目のみ再生されます（下記「デフォルト値一覧」参照）。テーマ遷移は常に有効です。
- **自動フォールバック**：OS の「視差効果を減らす」(`prefers-reduced-motion`) 設定時や API 非対応環境では、アニメーションなしで即時に切り替わります。機能への影響はありません。

## デフォルト値一覧

| アニメーション | 未設定 / `true` | 設定オブジェクトを渡した場合 |
| --- | --- | --- |
| 列入れ替え `colOrderChange` | 有効 | `colOrderChange: true` が必要 |
| 行入れ替え `rowOrderChange` | 有効 | `rowOrderChange: true` が必要 |
| 展開・折りたたみ `rowExpand` | 有効 | `rowExpand: true` が必要 |
| 列幅調整 `colResize` | **無効** | `colResize: true` が必要 |
| テーマ切替 `theme` | 有効 | `theme: true` が必要 |

- `viewTransition` のデフォルトは `true` で、上記 3 つのスイッチがすべて有効になります。`false` ですべて無効です。
- 設定オブジェクトは**ホワイトリスト**です。明示的に `true` にした項目のみ再生され、記載のない項目は無効扱いになります。列入れ替えだけ無効にする場合：`{ colOrderChange: false, rowOrderChange: true, rowExpand: true }`。
- `duration`（既定 250ms）と `easing` は FLIP 変位のみに適用され、テーマ遷移には影響しません。
- テーマ遷移は CSS で実現しており、デフォルトで有効です。無効にするには `viewTransition: false` か `{ theme: false }`、または `--stk-theme-duration` を `0s` にします。OS の「視差効果を減らす」有効時は遷移しません。
- テーマ遷移は CSS `transition` で動作するため、グローバルな `transition: none !important` も一緒に無効化されます（例：VueUse `useDark` は既定で `disableTransition` を有効にしており、VitePress のテーマ切替がこれに該当します）。テーブルのテーマ遷移を残すには `useDark({ disableTransition: false })` を渡してください。

## 対応状況

| ブラウザ | Element.animate（FLIP） | `@property`（テーマ） |
| --- | --- | --- |
| Chrome / Edge | 60 | 85 |
| Safari | 13.1 | 16.4 |
| Firefox | 63 | 128 |

`@property` 非対応ブラウザでは、未登録カスタムプロパティへの `transition` は静かに無効となるため、テーマは即時切替になります。機能検出は不要です。

## 例

<demo vue="advanced/view-transition/ViewTransition.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/view-transition/ViewTransition.vue"></demo>

```js
<StkTable
    header-drag
    :view-transition="{ colOrderChange: true, rowOrderChange: true, rowExpand: true, duration: 250 }"
    :columns="columns"
    :data-source="data"
></StkTable>
```

## API

### props.viewTransition

```ts
type ViewTransitionConfig = {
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
    /** イージング曲線（CSS timing function）。FLIP 変位に適用 default: 'cubic-bezier(0.2, 0, 0.2, 1)' */
    easing?: string;
};

viewTransition?: boolean | ViewTransitionConfig;
```

- デフォルトは `true` で、3 種類のスイッチをすべて有効にします。`false` ですべて無効になります。
- `colResize` はデフォルト無効で、明示的に有効化する必要があります（`viewTransition: true` では有効になりません）。
- テーマ遷移はこの設定の対象外です。下記の CSS 変数を参照してください。

### テーマ遷移の CSS 変数

テーマ遷移の有効・無効は `viewTransition.theme` で制御します（デフォルト有効）。時間とイージングは CSS 変数で調整します：

```css
.stk-table {
    /* テーマ遷移の時間 */
    --stk-theme-duration: 250ms;
    /* テーマ遷移のイージング */
    --stk-theme-easing: ease;
}
```

## 実装ノート

- **FLIP（入れ替え・展開・列幅）**：データ変更前に `tr[data-row-key]` と `th/td[data-col-key]` の位置を計測し、再レンダリング後に再計測して `Element.animate` で `translateX` / `translateY` の逆補間を再生します。アニメ終了後は新しいレイアウト位置に固定され、スタイル残留はありません。再レンダリング中にスクロール位置や縦方向の仮想スクロールのスペーサーが変化すると、アニメーションをスキップします。仮想表示範囲をまたいでドラッグした行や列が再表示されると、移動方向に短くスライドします。列幅調整はマウスボタンを離した時点で幅を適用するため、押し出された列が古い位置から新しい位置へスライドします。ドラッグした列自体は補間せず、新しい幅がそのまま適用されます。
- **テーマ（CSS）**：明暗の差分はすべて `.dark` が上書きする色カスタムプロパティ由来のため、補間されるのは「変数そのもの」です。`<color>` として登録すると補間可能になり、それに依存する `background-color`、グラデーション罫線、影、`currentColor` がすべて滑らかに追従します。遷移は変数の値自体が変化したときのみ再生されるため、hover / 選択範囲 / ハイライトのように「別の変数に切り替える」ケースは遅延しません。
- アニメ中の再トリガー：FLIP は現在の画面上位置から継続します。

## 制限事項

- FLIP は影響を受けるセルごとにトゥイーンを生成します（列入れ替え時は表示行数 × ずれる列数）。4000 要素を超える場合は自動的にアニメをスキップします。
- テーマ遷移が対象とするのは CSS 変数経由の色のみです。カスタムセル内のハードコードされた色は遷移せず、テーマとともに即時切替されます。
- `<color>` として登録したため、これらの変数に色以外の値を代入すると各自的 `initial-value`（ライト側の既定値）にフォールバックします。
