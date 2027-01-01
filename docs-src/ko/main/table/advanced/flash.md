# Flash 렌더링 가속 <Badge type="warning" text="Need Register" /> <Badge type="warning" text="실험적" /> <Badge type="tip" text="^1.4.0" />

`flash`는 선택 기능 `useFlash`를 활성화합니다. Vue 3에서 테이블 `<tbody>`를 명령형 DOM 렌더러로 관리해 가상 스크롤, 대용량 테이블 마운트와 실시간 업데이트 성능을 높입니다. 기본값 `false`는 기존 Vue 템플릿(vnode) 경로를 유지하며 헤더, 푸터, 슬롯, 이벤트 위임은 계속 Vue가 담당합니다.

::: tip 등록 필요
먼저 `registerFeature(useFlash)`를 호출하고 `flash` prop으로 활성화하세요.
:::

## 사용 방법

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

## 적용 범위와 폴백

| 경우 | DOM 렌더링 |
| --- | --- |
| 일반 텍스트 / `seq` 열 | ✅ |
| Vue 3 `customCell` 열 | ✅ (`render(vnode, td)`로 마운트/업데이트, 컴포넌트 상태 유지) |
| `tree-node` / `expand` / `dragRow` 열 | Vue 템플릿으로 폴백 |
| `scrollRowByRow` | Vue 템플릿으로 폴백 |
| `fixedMode && headless && virtual` | Vue 템플릿으로 폴백 |
| Vue 2.7 | Vue 템플릿으로 폴백 (Vue 3 `render` API 없음) |

그 외 기능(고정 열, 셀 병합, `virtualX`, `autoRowHeight`, 영역 선택, 정렬/필터, 강조, 열 너비 조절 등)은 기존 동작과 DOM 계약을 유지합니다.

## 원리

- **기본 vnode 경로**: 스크롤이나 데이터 변경 시 컴포넌트가 다시 렌더링되고 Vue가 `tbody` 전체의 vnode를 생성해 diff/patch합니다(유지되는 행도 vnode 재생성).
- **DOM 경로**: Vue는 반응성과 테이블 외곽을 담당하고, `watchEffect`가 가벼운 설명 모델을 생성합니다. 행/열 key로 `tr`/`td`를 재사용하며 변경된 속성과 텍스트만 반영합니다.
- **행 캐시**: 유지되는 행도 반응형 의존성과 셀 원시 값을 확인하고, 변경이 없으면 같은 설명 객체를 반환해 행 전체 처리를 건너뜁니다.
- **customCell 브리지**: 템플릿 경로와 마찬가지로 기존 슬롯을 주입하지 않습니다. 가로 가상 스크롤로 표시 열이 바뀌어도 계속 표시되는 셀의 props가 같으면 Vue는 업데이트를 건너뛸 수 있습니다. 셀/행 제거, 템플릿 폴백, 테이블 언마운트 시 `render(null, td)`로 정리합니다.
- **동일한 DOM 계약**: `data-row-i` / `data-row-key` / `data-col-key`를 유지해 이벤트 위임, 영역 선택, 강조 등 기존 로직과 호환됩니다.

## 주의 사항

- 기본값 `false`; feature를 등록하지 않은 채 `flash`를 전달하면 경고 후 템플릿 경로로 폴백합니다. 대용량 데이터, 고빈도 스크롤, 실시간 갱신에서 필요할 때 활성화하세요.
- DOM 경로의 `customCell`에는 Vue 부모 체인이 없습니다. 내장 `FilterCell` / `CheckboxCell`은 `inject`로 대응했으며, 사용자 정의 셀에서 `getCurrentInstance().parent`로 StkTable을 찾는다면 props/이벤트로 전달하거나 `flash`를 끄세요.
- 참고 수치(실제 Chrome, 4x CPU 감속): 30열 고정 열 스크롤 평균 프레임 간격 44.9ms → 28.4ms, `customCell` 스크롤 32.1ms → 16.6ms, 비가상 500×20 단일 행 업데이트 72ms → 21ms(일반 CPU).
- 재현은 `test/perf/domPerf.mjs` / `test/perf/domEquivalence.mjs`, 상세 내용은 `test/perf/DOM_RENDERER_REPORT.md` 참조.

## Props

- [`flash`](/ko/main/api/table-props.md#flash)
