# View Transition 전환 애니메이션 <Badge type="tip" text="^1.3.0" />

표의 이산적 상태 전환에 전환 애니메이션을 추가하여 하드 점프를 해소합니다:

- **열 드래그 교체 / 행 드래그 교체 / 펼침·접기**: FLIP 변위 애니메이션 — 영향받는 행과 열(중간에 밀려나는 열, 펼침으로 밀려나는 아래 행 포함)이 이전 위치에서 새 위치로 실제로 **슬라이드**하며, 새로 나타나는 펼침 행은 페이드인이 추가됩니다. Web Animations API 기반입니다.
- **테마 전환**: 순수 CSS 구현 — 색상 커스텀 프로퍼티를 [`@property`](https://developer.mozilla.org/en-US/docs/Web/CSS/@property)로 등록하고 `transition`으로 보간합니다. JS는 개입하지 않습니다.

- **기본 활성화**: 열 교체 / 행 교체 / 펼침·접기의 FLIP 변위 애니메이션은 기본으로 적용됩니다. `:view-transition="false"`를 전달하거나 설정에서 개별 스위치를 끄면 비활성화할 수 있습니다. 테마 전환은 항상 적용됩니다.
- **자동 폴백**: 시스템의 `prefers-reduced-motion` 설정이나 API 미지원 환경에서는 애니메이션 없이 즉시 전환됩니다. 기능에는 영향이 없습니다.

## 호환성

| 브라우저 | Element.animate(FLIP) | `@property`(테마) |
| --- | --- | --- |
| Chrome / Edge | 60 | 85 |
| Safari | 13.1 | 16.4 |
| Firefox | 63 | 128 |

`@property`를 지원하지 않는 브라우저에서는 등록되지 않은 커스텀 프로퍼티에 대한 `transition`이 조용히 무효가 되므로 테마가 즉시 전환됩니다. 기능 감지는 필요 없습니다.

## 예시

헤더를 드래그해 열을 교체하고, 첫 열의 핸들로 행을 교체하고, 펼침 아이콘을 클릭해 변위 애니메이션을 확인하세요. 체크를 해제하면 즉시 전환과 비교할 수 있습니다. 테마 전환은 문서 사이트 오른쪽 위 테마 스위치로 확인하세요:

<demo vue="advanced/view-transition/ViewTransition.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/view-transition/ViewTransition.vue"></demo>

```js
<StkTable
    header-drag
    :view-transition="{ colOrderChange: true, rowOrderChange: true, rowExpand: true, duration: 250 }"
    :columns="columns"
    :data-source="data"
></StkTable>
```

## API

### props.viewTransition

```ts
type ViewTransitionConfig = {
    /** 헤더 드래그 열 교체 시 전환 default: true */
    colOrderChange?: boolean;
    /** 행 드래그 교체 시 전환 default: true */
    rowOrderChange?: boolean;
    /** 행 펼침/접기, 트리 노드 토글 전환 default: true */
    rowExpand?: boolean;
    /** 열 너비 조정 후 밀려난 열이 새 위치로 슬라이드 default: false */
    colResize?: boolean;
    /** 전환 시간(ms). 양의 유한수가 아니면 비활성화 default: 250 */
    duration?: number;
    /** 이징 곡선(CSS timing function), FLIP 변위에 적용 default: 'cubic-bezier(0.2, 0, 0.2, 1)' */
    easing?: string;
};

viewTransition?: boolean | ViewTransitionConfig;
```

- 기본값은 `true`이며 세 스위치를 모두 활성화합니다. `false`를 전달하면 모두 비활성화됩니다.
- `colResize`는 기본 비활성화이며 명시적으로 켜야 합니다(`viewTransition: true`로는 켜지지 않습니다).
- 테마 전환은 이 설정으로 제어되지 않습니다. 아래 CSS 변수를 참고하세요.

### 테마 전환용 CSS 변수

```css
.stk-table {
    /* 테마 전환 시간. 0s로 설정하면 비활성화 */
    --stk-theme-duration: 250ms;
    /* 테마 전환 이징 */
    --stk-theme-easing: ease;
}
```

## 구현 노트

- **FLIP(교체/펼침/열 너비)**: 데이터 변경 전 `tr[data-row-key]`, `th/td[data-col-key]` 위치를 측정하고 재렌더 후 재측정하여 `Element.animate`로 `translateX` / `translateY` 역 보간을 재생합니다. 애니메이션 종료 후 요소는 새 레이아웃 위치에 고정되며 잔여 스타일이 없습니다. 다시 렌더링하는 동안 스크롤 위치나 세로 가상 스크롤의 여백이 바뀌면 애니메이션을 건너뜁니다. 가상 표시 범위를 넘어 드래그한 행이나 열이 다시 나타나면 이동 방향으로 짧게 슬라이드합니다. 열 너비 조정은 마우스를 뗄 때 너비를 적용하므로 밀려난 열이 이전 위치에서 새 위치로 슬라이드하고, 드래그한 열 자체는 보간 없이 새 너비가 바로 적용됩니다.
- **테마(CSS)**: 명암 차이는 모두 `.dark`가 덮어쓰는 색상 커스텀 프로퍼티에서 나오므로, 보간되는 것은 "변수 자체"입니다. `<color>`로 등록하면 보간이 가능해지고, 이에 의존하는 `background-color`, 그라디언트 테두리, 그림자, `currentColor`가 모두 부드럽게 따라옵니다. 전환은 변수 값 자체가 바뀔 때만 재생되므로 hover / 선택 영역 / 하이라이트처럼 "다른 변수로 바꾸는" 경우는 느려지지 않습니다.
- 애니메이션 중 재트리거: FLIP은 현재 화면 위치에서 이어집니다.

## 제한 사항

- FLIP은 영향받는 셀마다 트윈을 생성합니다(열 교체 시 가시 행 수 × 밀려나는 열 수). 4000 요소를 넘으면 자동으로 애니메이션을 건너뜁니다.
- 테마 전환은 CSS 변수 기반 색상에만 적용됩니다. 커스텀 셀 안의 하드코딩된 색상은 전환되지 않고 테마와 함께 즉시 바뀝니다.
- `<color>`로 등록된 뒤에는 이 변수들에 색상이 아닌 값을 넣으면 각자의 `initial-value`(라이트 기본값)로 폴백합니다.
