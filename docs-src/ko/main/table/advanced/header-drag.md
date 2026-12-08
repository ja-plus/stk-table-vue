# 열 드래그 순서 변경

* `headerDrag` 속성을 설정하면 열 드래그 순서 변경 기능이 활성화됩니다.
* `columns` 설정은 `v-model` 수식어로 해야 합니다.

```js
<StkTable
    header-drag // [!code ++]
    :columns="columns" // [!code --]
    v-model:columns="columns" // [!code ++]
></StkTable>
```

테이블 헤더를 드래그해 보세요

드래그 중에는 드래그한 헤더가 반투명해지고, 다른 헤더 위에 마우스를 올리면 드롭 대상이 하이라이트됩니다.

<demo vue="advanced/header-drag/HeaderDrag.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/header-drag/HeaderDrag.vue"></demo>

## 이벤트를 통해 순서 변경
```ts
/**
 * 테이블 헤더 열 드래그 이벤트
 * ```(dragStartKey: string, targetColKey: string)```
 */
(e: 'col-order-change', dragStartKey: string, targetColKey: string): void;
```

이렇게 하면 `columns` 앞에 `v-model` 수식어를 추가할 필요 없이, 수동으로 `columns` 배열의 순서만 업데이트하면 됩니다.

## API

### props.headerDrag

```ts
/** header drag config */
export type HeaderDragConfig<DT extends Record<string, any> = any> =
    | boolean
    | {
          /**
           * 열 교환 모드
           * - none - 아무것도 안함
           * - insert - 삽입 (기본값)
           * - swap - 교환
           */
          mode?: 'none' | 'insert' | 'swap';
          /** 드래그 비활성화 열 */
          disabled?: (col: StkTableColumn<DT>) => boolean;
      };
```

### emit
```ts
/**
 * 테이블 헤더 열 드래그 이벤트
 * ```(dragStartKey: string, targetColKey: string)```
 */
(e: 'col-order-change', dragStartKey: string, targetColKey: string): void;
/**
 * 테이블 헤더 열 드래그 시작
 * ```(dragStartKey: string)```
 */
(e: 'th-drag-start', dragStartKey: string): void;
/**
 * 테이블 헤더 열 드래그 drop
 * ```(targetColKey: string)```
 */
(e: 'th-drop', targetColKey: string): void;
```
