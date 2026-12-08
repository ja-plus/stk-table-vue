# View Transition 전환 애니메이션 <Badge type="tip" text="^1.3.0" />

표의 이산적 상태 전환에 전환 애니메이션을 추가하여 하드 점프를 해소합니다:

- **열 드래그 교체 / 행 드래그 교체 / 펼침·접기**: FLIP 변위 애니메이션 — 영향받는 행과 열(중간에 밀려나는 열, 펼침으로 밀려나는 아래 행 포함)이 이전 위치에서 새 위치로 실제로 **슬라이드**하며, 새로 나타나는 펼침 행은 페이드인이 추가됩니다. Web Animations API 기반이라 View Transitions 호환성의 제약을 받지 않습니다.
- **테마 전환**: 네이티브 [View Transitions API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transitions_API) 기반 표 전체 크로스페이드.

- **옵트인**: 기본 비활성화. 꺼진 상태에서는 `startViewTransition`을 호출하지 않고 애니메이션도 생성하지 않습니다.
- **자동 폴백**: 시스템의 `prefers-reduced-motion` 설정이나 API 미지원 환경에서는 애니메이션 없이 즉시 전환됩니다. 기능에는 영향이 없습니다.

## 호환성

| 브라우저 | Element.animate(FLIP) | View Transitions(테마) |
| --- | --- | --- |
| Chrome / Edge | 60 | 125 |
| Safari | 13.1 | 18.2 |
| Firefox | 63 | 147 |

## 예시

스위치를 켠 후 헤더를 드래그해 열을 교체하고, 첫 열의 핸들로 행을 교체하고, 펼침 아이콘을 클릭하고, 테마를 전환하여 전환을 확인하세요:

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
    /** 헤더 드래그 열 교체 시 전환 default: false */
    colOrderChange?: boolean;
    /** 행 드래그 교체 시 전환 default: false */
    rowOrderChange?: boolean;
    /** 행 펼침/접기, 트리 노드 토글 전환 default: false */
    rowExpand?: boolean;
    /** props.theme 전환 시 애니메이션 default: false */
    theme?: boolean;
    /** 전환 시간(ms). 양의 유한수가 아니면 비활성화 default: 250 */
    duration?: number;
    /** 이징 곡선(CSS timing function) default: 'cubic-bezier(0.2, 0, 0.2, 1)' */
    easing?: string;
};

viewTransition?: boolean | ViewTransitionConfig;
```

- `true`는 네 스위치를 모두 활성화합니다.

## 구현 노트

- **FLIP(교체/펼침)**: 데이터 변경 전 `tr[data-row-key]`, `th/td[data-col-key]` 위치를 측정하고 재렌더 후 재측정하여 `Element.animate`로 `translateX` / `translateY` 역 보간을 재생합니다. 애니메이션 종료 후 요소는 새 레이아웃 위치에 고정되며 잔여 스타일이 없습니다. 다시 렌더링하는 동안 스크롤 위치나 세로 가상 스크롤의 여백이 바뀌면 애니메이션을 건너뜁니다. 가상 표시 범위를 넘어 드래그한 행이나 열이 다시 나타나면 이동 방향으로 짧게 슬라이드합니다.
- **View Transition(테마)**: 전환 중 루트 컨테이너에 고유한 임시 `view-transition-name`을 설정하고 `<html>`에 `--stk-vt-duration`을 기록하며 종료 후 정리합니다. `stk-vt` 유형의 전환 중에만 스타일이 적용됩니다.
- 애니메이션 중 재트리거: FLIP은 현재 화면 위치에서 이어지며, 테마 전환은 네이티브 의미대로 새로운 것이 기존 것을 대체합니다.

## 제한 사항

- FLIP은 영향받는 셀마다 트윈을 생성합니다(열 교체 시 가시 행 수 × 밀려나는 열 수). 4000 요소를 넘으면 자동으로 애니메이션을 건너뜁니다.
- 테마 전환은 컴포넌트의 `props.theme` 변경 시 적용됩니다. 사이트 단위 테마 연동 시 `theme` prop을 업데이트하세요.
