# Emits 이벤트

## API

### sort-change

정렬 변경 시トリ거. defaultSort.dataIndex를 찾을 수 없으면 col은 null 반환.

```ts
(e: 'sort-change', col: StkTableColumn<DT> | null, order: Order, data: DT[], sortConfig: SortConfig<DT>): void;
```

| 매개변수 | 설명 |
|---|---|
| col | 정렬 대상 열 |
| order | 정렬 방향 |
| data | 테이블의 현재 작업 데이터(정렬 및 필터링 후 내부 복사본), **원본 `props.dataSource`가 아님**. 필터가 활성화된 경우 `data`는 필터링된 행만 포함합니다. `sort-remote` 시나리오에서는 원본 데이터 소트를 정렬한 후 대입해야 하며, `data`를 직접 `dataSource`에 대입하지 마세요 |
| sortConfig | 정렬 설정 |

### row-click

행 클릭 이벤트.

```ts
(e: 'row-click', ev: MouseEvent, row: DT, data: { rowIndex: number }): void;
```

### current-change

행 선택 시トリ거. ev가 null 반환되면 클릭 이벤트가 아닌 것을 의미.

```ts
(e: 'current-change', ev: MouseEvent | null, row: DT | undefined, data: { select: boolean }): void;
```

### cell-selected

셀 선택 시トリ거. ev가 null 반환되면 클릭 이벤트가 아닌 것을 의미.

```ts
(e: 'cell-selected', ev: MouseEvent | null, data: { select: boolean; row: DT | undefined; col: StkTableColumn<DT> | undefined }): void;
```

### row-dblclick

행 더블 클릭 이벤트.

```ts
(e: 'row-dblclick', ev: MouseEvent, row: DT, data: { rowIndex: number }): void;
```

### header-row-menu

헤더 우클릭 이벤트.

```ts
(e: 'header-row-menu', ev: MouseEvent): void;
```

### row-menu

본문 행 우클릭 이벤트.

```ts
(e: 'row-menu', ev: MouseEvent, row: DT, data: { rowIndex: number }): void;
```

### cell-click

셀 클릭 이벤트.

```ts
(e: 'cell-click', ev: MouseEvent, row: DT, col: StkTableColumn<DT>, data: { rowIndex: number }): void;
```

### cell-mouseenter

셀 마우스 진입 이벤트.

```ts
(e: 'cell-mouseenter', ev: MouseEvent, row: DT, col: StkTableColumn<DT>): void;
```

### cell-mouseleave

셀 마우스 이탈 이벤트.

```ts
(e: 'cell-mouseleave', ev: MouseEvent, row: DT, col: StkTableColumn<DT>): void;
```

### cell-mouseover

셀 호버 이벤트.

```ts
(e: 'cell-mouseover', ev: MouseEvent, row: DT, col: StkTableColumn<DT>): void;
```

### cell-mousedown

셀 마우스 누름 이벤트.

```ts
(e: 'cell-mousedown', ev: MouseEvent, row: DT, col: StkTableColumn<DT>, data: { rowIndex: number }): void;
```

### header-cell-click

헤더 셀 클릭 이벤트.

```ts
(e: 'header-cell-click', ev: MouseEvent, col: StkTableColumn<DT>): void;
```

### scroll

테이블 스크롤 이벤트.

```ts
(e: 'scroll', ev: Event, data: { startIndex: number; endIndex: number }): void;
```

### scroll-x

테이블 가로 스크롤 이벤트.

```ts
(e: 'scroll-x', ev: Event): void;
```

### col-order-change

헤더 열 드래그 이벤트.

```ts
(e: 'col-order-change', dragStartKey: string, targetColKey: string): void;
```

### th-drag-start

헤더 열 드래그 시작.

```ts
(e: 'th-drag-start', dragStartKey: string): void;
```

### th-drop

헤더 열 드래그 드롭.

```ts
(e: 'th-drop', targetColKey: string): void;
```

### row-order-change

행 드래그 이벤트.

```ts
(e: 'row-order-change', dragStartKey: string, targetRowKey: string): void;
```

### col-resize

열 너비 변경 시トリガー.

```ts
(e: 'col-resize', col: StkTableColumn<DT>): void;
```

### filter-change

필터 상태 변경 시 트리거됩니다. `setFilter` 메서드를 호출하여 필터 상태를 설정할 때만 이 콜백이 트리거됩니다.

```ts
(e: 'filter-change', status: Record<UniqKey, FilterStatus>): void;
```

### toggle-row-expand

확장 행 트리거.

```ts
(e: 'toggle-row-expand', data: { expanded: boolean; row: DT; col: StkTableColumn<DT> | null }): void;
```

### toggle-tree-expand

트리 행 확장 클릭 트리거.

```ts
(e: 'toggle-tree-expand', data: { expanded: boolean; row: DT; col: StkTableColumn<DT> | null }): void;
```

### area-selection-change

셀 선택 영역 변경 이벤트.

```ts
(e: 'area-selection-change', ranges: AreaSelectionRange[]): void;
```

#### AreaSelectionRange

셀 선택 영역 타입. 각 선택 영역은 `index` 필드를 통해 테이블 내에서 덮는 셀 범위를 설명합니다.

```ts
type AreaSelectionRange = {
    index: {
        /** 열 인덱스 범위 [시작 열, 끝 열] (양쪽 끝 포함) @deprecated begin/end를 사용하세요 */
        x: [number, number];
        /** 행 인덱스 범위 [시작 행, 끝 행] (양쪽 끝 포함) @deprecated begin/end를 사용하세요 */
        y: [number, number];
        /** 선택 영역 시작점 인덱스 */
        begin: { row: number; col: number };
        /** 선택 영역 끝점 인덱스 */
        end: { row: number; col: number };
    };
};
```

| 필드 | 타입 | 설명 |
| --- | --- | --- |
| index.x | `[number, number]` | 선택 영역이 덮는 열 인덱스 범위, `[시작 열, 끝 열]`, 양쪽 끝 포함. 사용 중단, begin/end를 사용하세요 |
| index.y | `[number, number]` | 선택 영역이 덮는 행 인덱스 범위, `[시작 행, 끝 행]`, 양쪽 끝 포함. 사용 중단, begin/end를 사용하세요 |
| index.begin | `{ row: number; col: number }` | 선택 영역 시작점 인덱스 |
| index.end | `{ row: number; col: number }` | 선택 영역 끝점 인덱스 |

Ctrl 다중 선택 또는 Shift 범위 선택을 사용할 때 `ranges`에는 여러 선택 영역이 포함될 수 있습니다.

### update:columns

v-model:columns col resize 시 너비 업데이트.

```ts
(e: 'update:columns', cols: StkTableColumn<DT>[]): void;
```

## Web Component 형태의 이벤트 매핑

`stk-table-vue/web-component`(`<stk-table>`)은 위 모든 이벤트를 네이티브 `CustomEvent`로 디스패치합니다.

| 규칙 | 내용 |
| --- | --- |
| 이벤트명 | kebab-case 유지, 이 문서와 동일(`sort-change`, `area-selection-change`) |
| `scroll` / `scroll-x` | 계약명은 `stk-scroll` / `stk-scroll-x`. 네이티브 스크롤 이벤트와 이름이 겹치는 것을 피하기 위한 변경 |
| `event.detail` | **emit 인자를 순서대로 담은 배열**. 이름이 있는 객체가 아닙니다 |
| `bubbles` / `composed` | 모두 `false` → 리스너는 반드시 엘리먼트 자체에 연결해야 하며, 조상에 위임하면 수신되지 않습니다 |

```js
// 等价于 Vue 版 @sort-change="(col, order, data, sortConfig) => ..."
el.addEventListener('sort-change', e => {
    const [col, order, data, sortConfig] = e.detail; // detail.length === 4
});

// 等价于 @row-click="(ev, row, { rowIndex }) => ..."
el.addEventListener('row-click', e => {
    const [mouseEvent, row, { rowIndex }] = e.detail;
});
```

`update:columns` 같은 v-model 계열 이벤트도 동일하게 `detail` 배열로 디스패치됩니다(`detail[0]`이 갱신된 열 배열). DOM 쪽에는 `v-model` 문법 설탕이 없으므로 직접 `el.columns`에 반영해야 합니다.

`detail` 튜플 타입 전체 목록은 `StkTableEventDetails`에, 나머지 규칙과 제약은 [비(非) Vue 통합](/ko/main/other/web-component)에 있습니다.

<!-- TODO: 待确认 —— `stk-scroll` / `stk-scroll-x` 的重命名目前只落在 lib-wc/stk-table-wc.d.ts 契约里，
产物内实际派发的事件名仍是 Vue 侧的 `scroll` / `scroll-x`（src/StkTable/StkTable.vue 的 emits('scroll', ...)）。
在重命名进入运行时之前，监听方请同时绑定两个名字。 -->
