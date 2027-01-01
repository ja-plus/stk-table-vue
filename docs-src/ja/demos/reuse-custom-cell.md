# カスタムセルの再利用 <Badge type="tip" text="1.4.0" />

**ID 100**、**ID 0** の順にクリックしてください。両列は同じコンポーネントを使い、`#` の後にインスタンス番号を表示します。通常の列では新しい行がマウントされます。右列の `reuseCustomCell(StatusCell)` は同じ列のインスタンスを再利用し、props を更新します。番号の順番は変わることがあります。

<demo vue="demos/ReuseCustomCell/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/demos/ReuseCustomCell/index.vue"></demo>

価格やステータスの表示に適しています。再利用時に `onMounted` は再実行されません。行が変わったら古いリクエストをキャンセルし、編集中の値は `rowKey` ごとに管理してください。行ごとに独立したライフサイクルが必要な場合はコンポーネントを直接渡します。列の削除やテーブルの破棄でアンマウントされます。

`shallowRef` では変更した行と配列を両方置き換え、新しい `row` を渡します。

```ts
rows.value = rows.value.map(row => row.id === 100 ? { ...row, status: 'Open' } : row);
```
