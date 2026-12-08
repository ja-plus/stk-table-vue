# View Transition 遷移動画 <Badge type="tip" text="^1.3.0" />

テーブルの離散的な状態切替に遷移アニメーションを追加し、ハードジャンプを解消します：

- **列入れ替え / 行入れ替え / 展開・折りたたみ**：FLIP 変位アニメーション。影響を受ける行・列（中間でずれる列、展開により下へ押される行を含む）が古い位置から新しい位置へ実際に**スライド**し、展開で現れた行はフェードインも追加されます。Web Animations API ベースのため View Transitions の対応状況に左右されません。
- **テーマ切替**：ネイティブの [View Transitions API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transitions_API) によるテーブル全体のクロスフェード。

- **オプトイン**：デフォルト無効。無効時は `startViewTransition` もアニメーションも生成せず、DOM/スタイルのオーバーヘッドもありません。
- **自動フォールバック**：OS の「視差効果を減らす」(`prefers-reduced-motion`) 設定時や API 非対応環境では、アニメーションなしで即時に切り替わります。機能への影響はありません。

## 対応状況

| ブラウザ | Element.animate（FLIP） | View Transitions（テーマ） |
| --- | --- | --- |
| Chrome / Edge | 60 | 125 |
| Safari | 13.1 | 18.2 |
| Firefox | 63 | 147 |

## 例

スイッチをオンにしてから、ヘッダーをドラッグして列を入れ替え、1 列目のハンドルで行を入れ替え、展開アイコンをクリックし、テーマを切り替えて遷移を確認してください：

<demo vue="advanced/view-transition/ViewTransition.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/view-transition/ViewTransition.vue"></demo>

```js
<StkTable
    header-drag
    :view-transition="{ colOrderChange: true, rowOrderChange: true, rowExpand: true, theme: true, duration: 250 }"
    :columns="columns"
    :data-source="data"
></StkTable>
```

## API

### props.viewTransition

```ts
type ViewTransitionConfig = {
    /** ヘッダードラッグでの列入れ替え時の遷移 default: false */
    colOrderChange?: boolean;
    /** 行ドラッグでの入れ替え時の遷移 default: false */
    rowOrderChange?: boolean;
    /** 行展開/折りたたみ・ツリー開閉の遷移 default: false */
    rowExpand?: boolean;
    /** props.theme 切替時の遷移 default: false */
    theme?: boolean;
    /** 遷移時間（ms）。正の有限値以外は無効化 default: 250 */
    duration?: number;
    /** イージング曲線（CSS timing function） default: 'cubic-bezier(0.2, 0, 0.2, 1)' */
    easing?: string;
};

viewTransition?: boolean | ViewTransitionConfig;
```

- `true` は 4 種類のスイッチをすべて有効にします。

## 実装ノート

- **FLIP（入れ替え・展開）**：データ変更前に `tr[data-row-key]` と `th/td[data-col-key]` の位置を計測し、再レンダリング後に再計測して `Element.animate` で `translateX` / `translateY` の逆補間を再生します。アニメ終了後は新しいレイアウト位置に固定され、スタイル残留はありません。再レンダリング中にスクロール位置や縦方向の仮想スクロールのスペーサーが変化すると、アニメーションをスキップします。仮想表示範囲をまたいでドラッグした行や列が再表示されると、移動方向に短くスライドします。
- **View Transition（テーマ）**：遷移中、ルートコンテナに一意な一時的な `view-transition-name` を設定し、`<html>` に `--stk-vt-duration` を書き込み、終了後にクリーンアップします。スタイルは `stk-vt` タイプの遷移中にのみ適用されます。
- アニメ中の再トリガー：FLIP は現在の画面上位置から継続、テーマ遷移はネイティブのセマンティクス通り新しい方が既存のものを置き換えます。

## 制限事項

- FLIP は影響を受けるセルごとにトゥイーンを生成します（列入れ替え時は表示行数 × ずれる列数）。4000 要素を超える場合は自動的にアニメをスキップします。
- テーマ遷移はコンポーネントの `props.theme` 変更時に適用されます。サイト全体のテーマ連動場合は `theme` prop を更新してください。
