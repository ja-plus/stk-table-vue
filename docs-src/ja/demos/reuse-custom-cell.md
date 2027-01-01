# カスタムセルの再利用 <Badge type="tip" text="1.4.0" />

**行 A の props を行 B のものに切り替えても、すぐに B を正しく表示できますか？** この条件を満たし、縦スクロール時にマウントが頻発する列では `reuseCustomCell` を試してください。

## 再利用の判断基準

| 列 | 推奨設定 |
| --- | --- |
| 価格、騰落率、ステータス、アイコン | 内容とスタイルが props で決まる場合に適しています。 |
| 入力欄、メニュー、フォーム | 入力値、フォーカス、検証エラーが別の行に残らないよう通常の設定を使います。 |
| 行ごとの通信や購読 | 購読を切り替え、古いリクエストをキャンセルし、遅れて届く応答を無視できる場合に限ります。 |
| 通常のテキスト、小さな表、横スクロール中心の表 | 主な効果は縦スクロール時のマウントとアンマウントの削減なので、通常は不要です。 |

## 表示列だけで有効にする

```ts
import { reuseCustomCell } from 'stk-table-vue';
import StatusCell from './StatusCell.vue';
import NoteEditor from './NoteEditor.vue';

const columns = [
    { dataIndex: 'status', customCell: reuseCustomCell(StatusCell) },
    { dataIndex: 'note', customCell: NoteEditor },
];
```

コンポーネントと関数コンポーネントに対応し、指定した本体列だけで有効になります。テーブルには一意で安定した `rowKey` を指定してください。

## インスタンスを比較する

**ID 100**、**ID 0** の順にクリックしてください。両列は同じコンポーネントを使い、`#` の後にインスタンス番号を表示します。通常の列では新しい行がマウントされます。右列の `reuseCustomCell(StatusCell)` は同じ列のインスタンスを再利用し、props を更新します。番号の順番は変わることがあります。

<demo vue="demos/ReuseCustomCell/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/demos/ReuseCustomCell/index.vue"></demo>

## 前の行の値を残さないために

行 A が画面外に出ると、その DOM の位置に行 B が入ることがあります。通常は行 B 用のコンポーネントが作られます。再利用時は props が更新され、`setup` や `onMounted` は再実行されません。列の削除やテーブルの破棄でアンマウントされます。

`ref(props.row.status)` は初期値だけを読み取ります。`props.cellValue` を直接使うか、`computed(() => props.row.status)` を使ってください。編集中の値はコンポーネントの外で `rowKey` ごとに管理します。

`shallowRef` では変更した行と配列を両方置き換え、新しい `row` を渡します。

```ts
rows.value = rows.value.map(row => row.id === 100 ? { ...row, status: 'Open' } : row);
```

## 性能比較

| 指標 | 1.3.2 通常 | 1.4.0-beta.4 通常 | 1.4.0-beta.4 全列再利用 |
| --- | ---: | ---: | ---: |
| 縦方向の平滑 FPS | 19.15 | 18.50 | **27.55** |
| 縦方向の 1% Low FPS | 8.6 | 10.0 | **20.0** |
| 縦方向のフレーム落ち率 | 68.2% | 69.3% | **54.3%** |
| 横方向の平滑 FPS | 33.80 | 40.65 | 40.95 |
| 初回描画 | 453 ms | 440.5 ms | 446 ms |

同じベータ版で再利用を有効にすると、縦方向の平滑 FPS が **48.9%** 向上し、フレーム落ち率が **15 ポイント**低下しました。横方向と初回描画の差は小さく、効果は表示列数とマウントの負荷に依存します。

上のデモとは別に `vue-virtual-table-benchmark` の本番ビルドで計測しました。1 万行 × 40 列、全列カスタムセル、縦横の仮想スクロール、Vue 3.6.0-rc.20、Chromium 160、60 Hz。npm の 1.3.2 とローカルでパッケージ化した beta.4 を使い、表の順と逆順で各 1 回実行しました。初回描画は各回 1 回、スクロールは各方向で予備 1 回と本測定 5 回の中央値を取り、2 回の結果を平均しました。

[カスタムセル](/ja/main/table/advanced/custom-cell) · [その他の最適化](/ja/main/other/optimize#reuse-custom-cell)
