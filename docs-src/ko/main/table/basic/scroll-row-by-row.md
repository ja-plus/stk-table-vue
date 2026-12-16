# 행 단위 스크롤

표에서 세로로 스크롤할 때, 픽셀 단위가 아닌 **정수 행** 단위로만 스크롤합니다. 이를 통해 표의 행이 항상 정렬되어 가독성을 높일 수 있습니다.

`props.scrollRowByRow` 를 구성하여 이 기능을 활성화할 수 있습니다.

| 값 | 설명 |
| ---- | ---- |
| boolean | 활성화 여부 |
| `"scrollbar"` | 표 자체의 네이티브 세로 스크롤바를 조작할 때만 활성화되며, 드래그 중에 내용이 잠시 비는 현상을 줄일 수 있습니다 |

행 높이가 고정된 가상 테이블에서 기본 `sticky` 모드를 사용하면 드래그를 시작한 위치를 기준으로 행 단위로 이동합니다. 스크롤바를 놓으면 표 본문의 현재 위치에서 픽셀 단위 스크롤로 돌아갑니다.

아래 표를 스크롤하면 표 행의 위치가 기본적으로 변하지 않는 것을 볼 수 있습니다.

<demo vue="basic/scroll-row-by-row/ScrollRowByRow.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scroll-row-by-row/ScrollRowByRow.vue"></demo>
