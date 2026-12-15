---
# https://vitepress.dev/reference/default-theme-home-page
layout: home

hero:
  name: "Stk Table Vue"
  text: "高性能虚拟表格"
  tagline: 几万行只是日常，一百行也是。
  image:
    src: /assets/logo.svg
    alt: Stk Table Vue
  actions:
    - theme: brand
      text: 快速开始
      link: /main/start/start
    - theme: alt
      text: 示例
      link: /demos/huge-data
    - theme: alt
      text: GitHub⭐
      link: https://github.com/ja-plus/stk-table-vue
    - theme: alt
      text: Vue 表格 Benchmark
      link: https://ja-plus.github.io/vue-virtual-table-benchmark/perf-report.html

features:
  - icon: ⚡️
    title: 高性能虚拟滚动
    details: 支持横向、纵向、不等高虚拟列表，数万行数据滚动依然流畅。
  - icon: 🪶
    title: 轻量、零依赖
    details: 零第三方运行时依赖，不引入任何 UI 库或动画库。
  - icon: 📌
    title: 原生 table + sticky
    details: 基于原生 table 标签与 CSS position:sticky，天然保留布局、复制、打印等原生行为，固定头与固定列的实现成本极低。
  - icon: 🧩
    title: 虚拟模式下也能合并单元格
    details: 配置式单元格合并，与虚拟滚动共存，支持超大 rowspan / colspan。
  - icon: 🌳
    title: 树形与懒加载
    details: 树形表格、展开行、子节点懒加载，加载失败可重试，展开中可原地刷新。
  - icon: 🟦
    title: 区域选取
    details: Excel 式区域选取，支持键盘导航、多选扩选，并可复制为 TSV。
  - icon: ✨
    title: 行/单元格高亮
    details: 基于 Web Animations API 的行、单元格高亮，用于数据更新提示。
  - icon: 🤖
    title: AI 友好
    details: 完整的 TypeScript 类型，随包发布 llms.txt 速查手册，AI 助手可直接查表写对代码。
  - icon: 
      src: /assets/vue-logo.svg
    title: 兼容vue2.7
    details: vue SFC + TS 源码，支持在 vue2项目中引入。
---


