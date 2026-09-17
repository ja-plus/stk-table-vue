# View Transition 遷移動画

ブラウザネイティブの [View Transitions API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transitions_API) を使い、テーブルの離散的な状態切替（ヘッダードラッグによる列入れ替え、行ドラッグによる入れ替え、展開/折りたたみ、テーマ切替）にクロスフェードの遷移を追加します。

- **オプトイン**：デフォルト無効。無効時は `startViewTransition` を一切呼ばず、DOM/スタイルのオーバーヘッドもありません。
- **自動フォールバック**：非対応ブラウザ、または OS の「視差効果を減らす」(`prefers-reduced-motion`) 設定時は、アニメーションなしで即時に切り替わります。機能への影響はありません。

## 対応状況

| ブラウザ | 最小バージョン |
| --- | --- |
| Chrome / Edge | 111 |
| Safari | 18.2 |
| Firefox | 142 |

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
    /** 遷移時間（ms） default: 250 */
    duration?: number;
};

viewTransition?: boolean | ViewTransitionConfig;
```

- `true` は 4 種類のスイッチをすべて有効にします。
- アニメーションは**コンテナ単位のクロスフェード**です。テーブル全体が古い画面から新しい画面へ滑らかに淡化し、個々の行・列が移動するわけではありません。

## 制限事項

- `tr` / `td` などのテーブル内部ボックスは一部のブラウザで `view-transition-name` の morph 対象にできないため、行・列単位の移動アニメーションは提供せず、コンテナ全体のクロスフェードを採用しています。
- テーマ遷移はコンポーネントの `props.theme` 変更時に適用されます。サイト全体のテーマ連動場合は `theme` prop を更新してください。
