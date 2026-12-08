# Web Component（非 Vue）

ここにある 4 つのテーブルはすべて `stk-table-vue/web-component` 産物の `<stk-table>` カスタムエレメントで描画されており、ドキュメントサイト自身の Vue コンポーネントと同じページに置かれています——「混在しても衝突しない」ことの現場証明です。

各グループの内容：

| グループ | 内容 |
| --- | --- |
| Basic | スカラーは attribute、配列は property で指定。`empty` / `customBottom` の静的スロット。`setCurrentRow(rowKey)` |
| Sort | `sort-change` を監視し、`e.detail` が Vue の emit 引数配列であることを確認。`setSorter` による主動ソート |
| VirtualY | 1 万行 + `scrollbar`。shadow 内の**実描画行数**を常時表示し、ホストサイズ契約を検証 |
| Theme | `theme` attribute + ホストの `--stk-*` CSS 変数 + `::part(scrollbar)` |

<demo vue="demos/WebComponentDemo/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/demos/WebComponentDemo/index.vue"></demo>

## 組み立てコード

4 つのテーブルはいずれも、契約どおりに組み立てる共通ヘルパーから生成されます（`docs-demo/demos/WebComponentDemo/useWcTable.ts`）：

```typescript
export function bootWcTable(host: HTMLElement, options: WcBootOptions): HTMLElement {
    const el = document.createElement('stk-table');

    // 静态插槽：必须在元素连接（append）之前放好，才会被分配进同名 <slot>
    for (const [slotName, text] of Object.entries(options.slots || {})) {
        const node = document.createElement('div');
        node.setAttribute('slot', slotName);
        node.textContent = text;
        el.appendChild(node);
    }

    for (const [k, v] of Object.entries(options.attributes || {})) {
        if (v === false) continue;
        el.setAttribute(k, v === true ? '' : String(v));
    }
    // 标量在前、大数组在后；此时元素尚未 append，不会产生中间态渲染
    for (const [k, v] of Object.entries(options.scalars || {})) {
        (el as unknown as Record<string, unknown>)[k] = v;
    }
    (el as unknown as Record<string, unknown>).rowKey = 'id'; // 行键必须早于 dataSource
    (el as unknown as Record<string, unknown>).columns = WC_COLUMNS;
    (el as unknown as Record<string, unknown>).dataSource = makeRows(options.rows);

    host.appendChild(el);
    return el;
}
```

イベント監視とプロキシ済みメソッドの呼び出し：

```typescript
// 事件必须绑在元素自身：CustomEvent 的 bubbles / composed 都是 false
el.addEventListener('sort-change', e => {
    const [col, order, data, sortConfig] = e.detail;
});

// defineExpose 的成员已代理到元素上，ref 已解包
el.setSorter('age', 'asc');
el.scrollTo({ top: 100000 });
el.setCurrentRow(2);
el.shadowRoot?.querySelectorAll('tbody tr').length; // 实际渲染行数
```

::: tip 説明
1. ドキュメントサイト内の demo は、リポジトリでビルドした産物 `lib-wc/stk-table-wc.js` を相対パスで直接読み込んでいます。`node_modules` に入るものは公開済みの旧バージョンだからです。業務コードでは `import 'stk-table-vue/web-component'` と書いてください。
2. 実行前に `npm run build:wc` で産物を生成してください。未生成の場合、4 つの領域に読み込み失敗の表示が出ます。
:::

## 関連

- [非 Vue 統合](/ja/main/other/web-component)
