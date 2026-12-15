# 스크롤 백화면 및 고정 열 튐 처리

빠르게 스크롤하거나 스크롤바를 드래그할 때 짧은 빈 영역(백화면)이 보이거나, 썸이 포인터를 따라오지 않거나, 고정 열이 튀는 현상은 가상 스크롤이 행 노드를 자주 다시 그리면서 브라우저 네이티브 스크롤바 및 변경되는 콘텐츠 높이와 동기화가 어긋나기 때문에 발생하는 경우가 많습니다. 먼저 `props.scrollbar`로 스크롤바를 제어하고, 증상에 따라 다른 방법도 시도해 보세요.

## 스크롤바 설정 `props.scrollbar`

내장 스크롤바는 스크롤 시 백화면 문제를 해결할 수 있습니다 (`virtual`에서만 적용, 모바일에서는 적용되지 않음):

- `scrollbar: true` 또는 `mode: 'dom'`: DOM 썸. 드래그 중 썸이 포인터와 1:1로 따라오며, 네이티브 스크롤바 드래그로 인한 백화면이나 썸 스타일 커스터마이징에 적합합니다.
- `mode: 'native-proxy'` (`^1.3.1`): 네이티브 스크롤바 모양을 유지하고 별도의 네이티브 스크롤 영역이 테이블과 양방향으로 동기화됩니다. 먼저 시도하는 것을 권장하며, 백화면과 스크롤바 드래그 시 고정 열 튐을 함께 해결할 수 있습니다.

자세한 내용은 [스크롤바 모드](/ko/main/table/basic/scrollbar.md#스크롤바-모드) 와 [네이티브 스크롤바 프록시 (native-proxy)](/ko/main/table/basic/scrollbar.md#네이티브-스크롤바-프록시-native-proxy) 를 참조하세요.

## 행 단위 스크롤 `props.scrollRowByRow`

세로 스크롤을 정수 행 단위로 이동합니다. `scroll-row-by-row="scrollbar"`는 스크롤바를 드래그할 때만 적용되어 드래그 시 백화면 영향을 줄입니다 (`^0.7.2`).

자세한 내용은 [행 단위 스크롤](/ko/main/table/basic/scroll-row-by-row.md#행-단위-스크롤) 을 참조하세요.

## 휠 스크롤 `props.smoothScroll`

Chrome > 85 에서는 부드러운 스크롤이 기본적으로 꺼져 있으며, `onwheel`로 스크롤을 대신 처리하여 너무 빠른 스크롤로 인한 백화면을 방지합니다. `true`는 더 부드럽지만 너무 빠르게 스크롤하면 백화면이 생길 수 있습니다.

자세한 내용은 [props.smoothScroll](/ko/main/other/optimize.md#props-smoothscroll) 을 참조하세요.

## 스타일과 렌더링

- `.stk-table` 요소에 배경색을 추가하지 마세요.
- 각 `tr`의 합성 레이어 승격을 시도해 보세요 (글꼴/배경색 렌더링에 영향을 줄 수 있음). 자세한 내용은 [tr 레이어화](/ko/main/other/optimize.md#tr-레이어화) 를 참조하세요.
- `autoRowHeight`에서는 콘텐츠 총 높이가 스크롤 중 변하여 네이티브 스크롤바가 포인터 매핑을 잃기 쉽습니다. 내장 스크롤바를 켜는 것을 권장하며, 행 높이를 미리 계산할 수 있으면 [Pretext로 행 높이 사전 계산](/ko/main/table/advanced/auto-height-virtual.md#pretext로-행-높이-사전-계산)으로 스크롤바 떨림을 방지할 수 있습니다.
- 고정 열 튐: `scrollbar`를 켜는 것 외에, 세로 가상 스크롤이 켜져 있고 가로 가상 스크롤이 꺼져 있으며 일부 열 너비가 지정되지 않은 경우에는 [relative fixed](/ko/main/other/optimize.md#relative-fixed) 사용을 피하세요.

