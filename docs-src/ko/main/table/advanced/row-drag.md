# 행 드래그 순서 변경

행을 드래그하여 테이블에서의 순서를 변경합니다.

## 예시
내장된 드래그 `StkTableColumn['type']="dragRow"` 사용

::: warning
 `dragRow` 열 설정에는 `dataIndex`가 작성되지 않았습니다. 이는 `props.colKey` 가 유일한 키를 재정의했고, `StkTableColumn['key']` 필드가 우선적으로 사용되기 때문입니다.
:::

<demo vue="advanced/row-drag/RowDrag.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/row-drag/RowDrag.vue"></demo>

이메일 열의 `customCell`에 `StkDragHandle`을 렌더링합니다. 직접 만든 핸들은 `<span data-stk-drag draggable="true">⋮</span>`으로 표시하고 `dragstart`가 표 본문까지 전파되도록 하세요.

```ts
import { h } from 'vue';
import { StkDragHandle, type StkTableColumn } from 'stk-table-vue';

const columns: StkTableColumn<{ email: string }>[] = [
    { dataIndex: 'email', customCell: ({ cellValue }) => h('div', [h(StkDragHandle), cellValue]) },
];
```

드래그 이미지는 해당 행의 표시 영역 안의 셀입니다. 열이 많아도 행 전체를 들어 올리지 않습니다.

또한 네이티브 draggable API 를 사용하여 구현할 수도 있으며, 아래는 참고입니다:

<demo vue="advanced/row-drag/RowDragCustom.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/row-drag/RowDragCustom.vue"></demo>

## API

### emits
```ts
/**
 * 행 드래그 이벤트
 *
 * ```(dragStartKey: string, targetRowKey: string)```
 */
(e: 'row-order-change', dragStartKey: string, targetRowKey: string): void;
```
