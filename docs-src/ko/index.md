---
# https://vitepress.dev/reference/default-theme-home-page
layout: home

hero:
  name: "Stk Table Vue"
  text: "고성능 가상 테이블"
  tagline: "수만 행도 일상, 백 행도 일상."
  image:
    src: /assets/logo.svg
    alt: Stk Table Vue
  actions:
    - theme: brand
      text: 빠른 시작
      link: /ko/main/start/start
    - theme: alt
      text: 데모
      link: /ko/demos/huge-data
    - theme: alt
      text: GitHub⭐
      link: https://github.com/ja-plus/stk-table-vue
    - theme: alt
      text: Vue 테이블 Benchmark
      link: https://ja-plus.github.io/vue-virtual-table-benchmark/perf-report.html

features:
  - icon: ⚡️
    title: 고성능 가상 스크롤
    details: 가로, 세로, 가변 높이의 가상 리스트 지원. 수만 행 데이터도 부드럽게 스크롤.
  - icon: 🪶
    title: 가볍고 의존성 없음
    details: 서드파티 런타임 의존성 없음. UI 라이브러리도 애니메이션 라이브러리도 필요 없음.
  - icon: 📌
    title: 네이티브 table + sticky
    details: 네이티브 table 태그와 CSS position:sticky 기반. 레이아웃, 복사, 인쇄 등 네이티브 동작을 그대로 유지하고 고정 헤더·고정 열 구현 비용도 매우 낮음.
  - icon: 🧩
    title: 가상 모드에서도 셀 병합
    details: 설정식 셀 병합이 가상 스크롤과 함께 동작하며 거대한 rowspan / colspan 도 지원.
  - icon: 🌳
    title: 트리와 지연 로딩
    details: 트리 테이블, 확장 행, 자식 노드 지연 로딩. 실패 시 재시도와 확장 중 제자리 갱신 지원.
  - icon: 🟦
    title: 영역 선택
    details: Excel 스타일 영역 선택. 키보드 탐색, 다중 범위 선택, TSV 복사 지원.
  - icon: ✨
    title: 행/셀 강조
    details: Web Animations API 기반 행·셀 강조. 데이터 업데이트 알림에 사용.
  - icon: 🤖
    title: AI 친화적
    details: 완전한 TypeScript 타입과 패키지에 포함된 llms.txt 로 AI 어시스턴트가 추측 없이 올바른 코드를 작성할 수 있음.
  - icon:
      src: /assets/vue-logo.svg
    title: Vue 2.7 호환
    details: Vue SFC + TS 소스 코드, Vue 2 프로젝트에서 사용 가능.
---
