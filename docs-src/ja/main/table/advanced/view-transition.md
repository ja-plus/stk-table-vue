# View Transition 遷移動画 <Badge type="tip" text="^1.3.0" />

テーブルの離散的な状態切替に遷移アニメーションを追加し、ハードジャンプを解消します：

- **列入れ替え / 行入れ替え / 展開・折りたたみ**：FLIP 変位アニメーション。影響を受ける行・列（中間でずれる列、展開により下へ押される行を含む）が古い位置から新しい位置へ実際に**スライド**し、展開で現れた行はフェードインも追加されます。Web Animations API ベースです。
- **テーマ切替**：純 CSS 実装。色カスタムプロパティを [`@property`](https://developer.mozilla.org/en-US/docs/Web/CSS/@property) で登録し、`transition` で補間します。JS は介在しません。

- **デフォルト有効**：列入れ替え / 行入れ替え / 展開折りたたみの FLIP 変位アニメーションはデフォルトで有効です。`:view-transition="false"` を渡すか設定で個別にオフにすれば無効化できます。テーマ遷移は常に有効です。
- **自動フォールバック**：OS の「視差効果を減らす」(`prefers-reduced-motion`) 設定時や API 非対応環境では、アニメーションなしで即時に切り替わります。機能への影響はありません。

## 対応状況

| ブラウザ | Element.animate（FLIP） | `@property`（テーマ） |
| --- | --- | --- |
| Chrome / Edge | 60 | 85 |
| Safari | 13.1 | 16.4 |
| Firefox | 63 | 128 |

`@property` 非対応ブラウザでは、未登録カスタムプロパティへの `transition` は静かに無効となるため、テーマは即時切替になります。機能検出は不要です。

## 例

ヘッダーをドラッグして列を入れ替え、1 列目のハンドルで行を入れ替え、展開アイコンをクリックして変位アニメーションを確認してください。チェックを外すと即時切替との比較ができます。テーマ遷移はドキュメント右上のテーマスイッチで確認できます：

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

```css
.stk-table {
    /* テーマ遷移の時間。0s で無効化 */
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
