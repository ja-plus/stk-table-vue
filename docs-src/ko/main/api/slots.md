# Slots 슬롯

| slots | props | 설명 |
| ---- | ---- | ---- |
| `tableHeader` | `{col}` | 헤더, 일반적으로 customHeaderCell 사용 권장. 이 슬롯은 일괄 커스텀 헤더 시 더 편리함. |
| `empty` | -- | 빈 데이터 상태 |
| `expand` |  `{col, row}` | 확장 행 |
| `customBottom` | -- | 테이블 하단. |

::: info
셀을 커스텀하려면 `StkTableColumn['customCell']` 속성을 사용하세요.
:::

## customCell 마이그레이션 <Badge type="tip" text="1.4.0" />

1.4.0부터 `customCell`에 다음 슬롯이 전달되지 않습니다. `stk-table-vue`에서 해당 컴포넌트를 가져와 셀 안에 렌더링하세요.

| 이전 슬롯 | 대체 방법 |
| --- | --- |
| `stkTreeIndent` | `<StkTreeIndent :level="level" :show-guide="showGuide" />` |
| `stkFoldIcon` | `tree-node`: `<StkTreeFoldIcon :expandable="expandable" :loading="treeLoading" :expanded="treeExpanded" />` |
| `stkDragIcon` | `<StkDragHandle />` |

`expand` 열이 하나인 경우: `<StkTreeFoldIcon expandable :expanded="!!expanded" />`

## customBottom

<demo vue="api/slots/CustomBottom.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/api/slots/CustomBottom.vue"></demo>

::: tip
`customBottom`은 테이블 하단에 요소를 추가하는 데 사용할 수 있으며, `IntersectionObserver`를 사용하여 테이블 하단으로 스크롤했는지 감시합니다.
:::
