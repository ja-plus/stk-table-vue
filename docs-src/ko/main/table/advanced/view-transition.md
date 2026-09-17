# View Transition 전환 애니메이션

브라우저 네이티브 [View Transitions API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transitions_API)를 사용하여 표의 이산적 상태 전환(헤더 드래그 열 교체, 행 드래그 교체, 펼침/접기, 테마 전환)에 크로스페이드 전환을 제공합니다.

- **옵트인**: 기본 비활성화. 꺼진 상태에서는 `startViewTransition`을 호출하지 않으며 DOM/스타일 오버헤드도 없습니다.
- **자동 폴백**: 지원되지 않는 브라우저 또는 시스템의 `prefers-reduced-motion` 설정에서는 애니메이션 없이 즉시 전환됩니다. 기능에는 영향이 없습니다.

## 호환성

| 브라우저 | 최소 버전 |
| --- | --- |
| Chrome / Edge | 111 |
| Safari | 18.2 |
| Firefox | 142 |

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
    /** 전환 시간(ms) default: 250 */
    duration?: number;
};

viewTransition?: boolean | ViewTransitionConfig;
```

- `true`는 네 스위치를 모두 활성화합니다.
- 애니메이션은 **컨테이너 단위 크로스페이드**입니다. 표 전체가 이전 화면에서 새 화면으로 부드럽게 페이드되며, 개별 행/열이 이동하는 효과가 아닙니다.

## 제한 사항

- `tr` / `td` 등 table-internal box는 일부 브라우저에서 `view-transition-name` morph 대상으로 안정적으로 동작하지 않아, 행/열 단위 이동 애니메이션은 제공하지 않고 컨테이너 전체 크로스페이드를 사용합니다.
- 테마 전환은 컴포넌트의 `props.theme` 변경 시 적용됩니다. 사이트 단위 테마 연동 시 `theme` prop을 업데이트하세요.
