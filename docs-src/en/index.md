---
# https://vitepress.dev/reference/default-theme-home-page
layout: home

hero:
  name: "Stk Table Vue"
  text: "High Performance Virtual Table"
  tagline: Tens of thousands of rows is routine. So is a hundred.
  image:
    src: /assets/logo.svg
    alt: Stk Table Vue
  actions:
    - theme: brand
      text: Get Started
      link: /en/main/start/start
    - theme: alt
      text: Demos
      link: /en/demos/huge-data
    - theme: alt
      text: GitHub⭐
      link: https://github.com/ja-plus/stk-table-vue
    - theme: alt
      text: Vue Table Benchmark
      link: https://ja-plus.github.io/vue-virtual-table-benchmark/perf-report.html

features:
  - icon: ⚡️
    title: High Performance Virtual Scrolling
    details: Supports horizontal, vertical, and variable height virtual lists. Tens of thousands of rows scroll smoothly.
  - icon: 🪶
    title: Lightweight & Zero Dependencies
    details: Zero third-party runtime dependencies — no UI library, no animation library.
  - icon: 📌
    title: Native table + sticky
    details: Built on the native table element and CSS position:sticky, so layout, copy and print behave natively, and fixed headers and columns cost almost nothing.
  - icon: 🧩
    title: Merged cells in virtual mode
    details: Config-driven cell merging that coexists with virtual scrolling, including huge rowspan / colspan.
  - icon: 🌳
    title: Tree data & lazy loading
    details: Tree table, expandable rows and lazy-loaded children, with retry on failure and in-place refresh.
  - icon: 🟦
    title: Area selection
    details: Excel-like area selection with keyboard navigation, multi-range selection and copy as TSV.
  - icon: ✨
    title: Row/Cell Highlighting
    details: Row and cell highlighting powered by the Web Animations API, used for data update notifications.
  - icon: 🤖
    title: AI Friendly
    details: Complete TypeScript types plus an llms.txt cheat sheet shipped with the package, so AI assistants can write correct code without guessing.
  - icon:
      src: /assets/vue-logo.svg
    title: Vue 2.7 Compatible
    details: Vue SFC + TS source code, supports introduction in Vue 2 projects.
---