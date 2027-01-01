# Flash レンダリング高速化 <Badge type="warning" text="Need Register" /> <Badge type="warning" text="実験的" /> <Badge type="tip" text="^1.4.0" />

`flash` はオプション機能 `useFlash` を有効にします。Vue 3 でテーブルの `<tbody>` を命令的 DOM レンダラーで描画し、仮想スクロール・大量データのマウント・リアルタイム更新の性能を向上させます。デフォルトの `false` では従来の Vue テンプレート（vnode）パスを維持し、ヘッダー・フッター・スロット・イベント委譲は Vue が担当します。

::: tip 登録が必要
先に `registerFeature(useFlash)` を呼び出し、`flash` prop で有効化してください。
:::

## 使用方法

```ts
import { registerFeature, useFlash } from 'stk-table-vue';

registerFeature(useFlash);
```

```vue
<template>
  <StkTable
    row-key="id"
    :columns="columns"
    :data-source="dataSource"
    :flash="true"
    virtual
  />
</template>
```

## 対象範囲とフォールバック

| ケース | DOM レンダリング |
| --- | --- |
| プレーンテキスト列 / `seq` 列 | ✅ |
| Vue 3 の `customCell` 列 | ✅（`render(vnode, td)` でマウント・更新、コンポーネント状態を保持） |
| `tree-node` / `expand` / `dragRow` 列 | Vue テンプレートへフォールバック |
| `scrollRowByRow` | Vue テンプレートへフォールバック |
| `fixedMode && headless && virtual` | Vue テンプレートへフォールバック |
| Vue 2.7 | Vue テンプレートへフォールバック（Vue 3 の `render` API なし） |

その他（固定列、セル結合、`virtualX`、`autoRowHeight`、範囲選択、ソート/フィルター、ハイライト、列幅変更など）は既存の挙動・DOM 契約を維持します。

## 仕組み

- **デフォルトの vnode パス**：スクロールやデータ変更でコンポーネントが再描画され、Vue が `tbody` 全体の vnode を生成して diff/patch します（残る行も vnode を再生成）。
- **DOM パス**：Vue はリアクティビティとテーブル外枠を担当し、`watchEffect` が軽量な記述モデルを生成。行キー/列キーで `tr`/`td` を再利用し、変化した属性とテキストのみ更新します。
- **行キャッシュ**：残る行もリアクティブ依存とセル生値の変更を確認し、未変更なら同一の記述オブジェクトを返して行全体の処理をスキップします。
- **customCell ブリッジ**：テンプレートと同様に、旧スロットは注入しません。横方向の仮想スクロールで表示列が切り替わっても、表示が続くセルの props に変更がなければ Vue は更新を省略できます。削除・フォールバック・アンマウント時は `render(null, td)` で破棄します。
- **DOM 契約は維持**：`data-row-i` / `data-row-key` / `data-col-key` を保持し、イベント委譲・範囲選択・ハイライト等と互換です。

## 注意点

- デフォルトは `false`。feature 未登録で `flash` を渡すと警告してテンプレートパスへ戻ります。大量データや高頻度スクロール・リアルタイム更新で必要に応じて有効化してください。
- DOM パスの `customCell` には Vue の親コンポーネントチェーンがありません。組み込みの `FilterCell` / `CheckboxCell` は `inject` で対応済みです。独自のカスタムセルで `getCurrentInstance().parent` から StkTable を探している場合は、props/イベントに変更するか `flash` を無効のままにしてください。
- 参考値（実 Chrome、4x CPU スロットル）：30 列固定列スクロールの平均フレーム間隔 44.9ms → 28.4ms、`customCell` スクロール 32.1ms → 16.6ms、非仮想 500×20 の 1 行更新 72ms → 21ms（通常 CPU）。
- 再現は `test/perf/domPerf.mjs` / `test/perf/domEquivalence.mjs`、詳細は `test/perf/DOM_RENDERER_REPORT.md` を参照。

## Props

- [`flash`](/ja/main/api/table-props.md#flash)
