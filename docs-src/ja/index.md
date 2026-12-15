---
# https://vitepress.dev/reference/default-theme-home-page
layout: home

hero:
  name: "Stk Table Vue"
  text: "高性能仮想テーブル"
  tagline: 数万行は日常。100行も日常です。
  image:
    src: /assets/logo.svg
    alt: Stk Table Vue
  actions:
    - theme: brand
      text: クイックスタート
      link: /ja/main/start/start
    - theme: alt
      text: デモ
      link: /ja/demos/huge-data
    - theme: alt
      text: GitHub⭐
      link: https://github.com/ja-plus/stk-table-vue
    - theme: alt
      text: Vue テーブル Benchmark
      link: https://ja-plus.github.io/vue-virtual-table-benchmark/perf-report.html

features:
  - icon: ⚡️
    title: 高パフォーマンス仮想スクロール
    details: 横方向、縦方向、可変高さの仮想リストに対応。数万行のデータでも滑らかにスクロール。
  - icon: 🪶
    title: 軽量・依存ゼロ
    details: サードパーティのランタイム依存ゼロ。UI ライブラリもアニメーションライブラリも不要。
  - icon: 📌
    title: ネイティブ table + sticky
    details: ネイティブ table タグと CSS position:sticky ベース。レイアウト、コピー、印刷などのネイティブ挙動をそのまま活かし、固定ヘッダーと固定列の実装コストも極小。
  - icon: 🧩
    title: 仮想モードでもセル結合
    details: 設定式のセル結合が仮想スクロールと併用でき、巨大な rowspan / colspan にも対応。
  - icon: 🌳
    title: ツリーと遅延読み込み
    details: ツリーテーブル、展開行、子ノードの遅延読み込み。失敗時のリトライと、展開中のその場更新に対応。
  - icon: 🟦
    title: 範囲選択
    details: Excel 風の範囲選択。キーボード操作、複数範囲の選択、TSV としてのコピーに対応。
  - icon: ✨
    title: 行/セルハイライト
    details: Web Animations API による行・セルのハイライト。データ更新の通知に使用。
  - icon: 🤖
    title: AI フレンドリー
    details: 完全な TypeScript 型定義と、パッケージ同梱の llms.txt により、AI アシスタントが推測なしで正しいコードを書けます。
  - icon:
      src: /assets/vue-logo.svg
    title: Vue 2.7 対応
    details: Vue SFC + TS ソースコード、Vue 2 プロジェクトでの導入をサポート。
---

