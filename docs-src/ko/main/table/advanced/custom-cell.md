# 커스텀 셀

## 열별 컴포넌트 재사용 <Badge type="tip" text="1.4.0" />

[인스턴스 재사용 비교](/ko/demos/reuse-custom-cell) · [기존 슬롯 마이그레이션](/ko/main/api/slots)

```ts
import { reuseCustomCell } from 'stk-table-vue';
import StatusCell from './StatusCell.vue';

const columns = [{ dataIndex: 'status', customCell: reuseCustomCell(StatusCell) }];
```

컴포넌트와 함수 컴포넌트를 사용할 수 있습니다. 가상 스크롤로 행이 바뀌면 props가 갱신되고 로컬 상태는 유지됩니다. 표시 전용 열에 적합합니다. 편집 상태는 행이 바뀔 때 초기화하거나 `rowKey`별로 외부에서 관리하세요. 기본 `customCell: StatusCell`은 행이 바뀌면 다시 마운트됩니다.

## 기본 사용법

* `StkTableColumn['customCell']`를 통해 **테이블 본문** 셀 콘텐츠를 커스텀할 수 있습니다.
* `StkTableColumn['customHeaderCell']`를 통해 **테이블 헤더** 셀 콘텐츠를 커스텀할 수 있습니다.

`customCell`과 `customHeaderCell`의 사용 방식은 기본적으로 동일하며, 아래에서는 `customCell`을 예제로 설명합니다.

::: warning 권장
* `customCell`에는 외부 요소(div, span 등)로 감싸는 것을 권장합니다. 그렇지 않으면 &lt;td&gt; 하위 노드가 `TextNode`여서 레이아웃 문제가 발생할 수 있습니다.
* `customCell`의 루트 요소에는 **신중하게** `inline`/`inline-block`/`inline-flex` 등의 인라인 요소를 설정하지 마세요. 이 레이아웃은 **가상 리스트**에서 행 높이를撑开할 수 있습니다.
* `customCell`은 props나 반응형 의존성이 바뀔 때 업데이트됩니다. `shallowRef` 안의 비반응형 행이나 열을 변경할 때는 해당 객체와 바깥 배열을 모두 교체하세요.
:::

::: tip 트리 노드 열 / 펼침 열
`expand` 열이 하나인 경우: `<StkTreeFoldIcon expandable :expanded="!!expanded" />`

폴더 아이콘 예시: [파일 관리 트리](/ko/demos/file-tree).
:::

### 공개 트리 셀 컴포넌트

패키지 진입점에서 다음 세 가지 재사용 가능한 컴포넌트를 가져올 수 있습니다.

- `StkTreeCell`: `customCell` 컨텍스트로 동작하는 완전한 트리 셀로, `tree-node` 열에 바로 지정할 수 있습니다.
- `StkTreeIndent`: `level`에 따른 들여쓰기와 선택적 가이드선을 렌더링합니다. `offset`(CSS 길이)은 **가이드선만 평행 이동**하여 사용자 펼침 아이콘 중심에 맞춥니다(양쪽 아이콘 너비를 동일하게). 기본 화살표 중심은 셀 안 4px이며 가이드선은 기본적으로 여기에 맞춰집니다. 가운데 정렬한 같은 너비 아이콘은 중심이 `--tree-indent-width`의 절반이 되므로 `offset="4px"`(차이)를 전달합니다.
- `StkTreeFoldIcon`: `expandable`, `loading`, `expanded`에 따라 화살표, 로딩 또는 말단 자리표시자를 렌더링합니다.

::: code-group
```ts [columns.ts]
import { StkTreeCell } from 'stk-table-vue';
import ComposedTreeCell from './ComposedTreeCell.vue';

export const columns = [{
    type: 'tree-node',
    dataIndex: 'name',
    customCell: StkTreeCell,
}];

export const columns2 = [{
    type: 'tree-node',
    dataIndex: 'name',
    customCell: ComposedTreeCell,
}];
```
```vue [ComposedTreeCell.vue]
<script setup lang="ts">
import { StkTreeFoldIcon, StkTreeIndent } from 'stk-table-vue';
import type { CustomCellProps } from 'stk-table-vue/src/StkTable/types/index';

const props = defineProps<CustomCellProps<Record<string, any>>>();
</script>

<template>
    <div class="composed-tree-cell">
        <StkTreeIndent :level="props.level ?? 0" :show-guide="props.showGuide" />
        <StkTreeFoldIcon
            :expandable="props.expandable"
            :loading="props.treeLoading"
            :expanded="props.treeExpanded"
        />
        <span>{{ props.cellValue }}</span>
    </div>
</template>

<style>
.composed-tree-cell {
    height: 100%;
    display: flex;
    align-items: center;
}
</style>
```
:::

`StkTreeFoldIcon`은 외부 상태로 제어되는 시각 컴포넌트입니다. `StkTable` 내부에서는 펼칠 수 있는 상태에 `data-stk-fold`가 자동으로 붙어 위임 방식으로 펼쳐지며, 로딩 상태에는 이 속성이 붙지 않습니다. 스타일은 `--tree-indent-width`, `--tree-guide-color`, `--tree-guide-width`, `--tree-guide-mask`로 덮어쓸 수 있습니다.

### vue SFC를 사용하여
vue SFC 컴포넌트를 전달하는 것을 지원하며, vue 컴포넌트의 props는 `CustomCellProps` 타입으로 특별히 정의해야 합니다.

::: tip 모범 사례
columns를 별도의 파일에 작성하여 내보내서 사용하세요.
:::

::: code-group
```ts [column.ts]
import { StkTableColumn } from 'stk-table-vue/src/StkTable/index';
import type { DataType } from './types';
import YieldCell from './YieldCell.vue';
export const columns: StkTableColumn<DataType>[] = [{
    title: '수익률',
    dataIndex: 'yield',
    customCell: YieldCell
}]
```
```vue [YieldCell.vue]
<script lang="ts" setup>
import { computed } from 'vue';
import { DataType } from './types';
import { CustomCellProps } from 'stk-table-vue/src/StkTable/types/index';

const props = defineProps<CustomCellProps<DataType>>();
const className = computed(() => {
    let name = '';
    if (props.cellValue > 0) {
        name = 'color-up';
    } else if (props.cellValue < 0) {
        name = 'color-down';
    }
    return name;
});
</script>
<template>
    <span :class="className">{{ props.cellValue > 0 ? '+' : '' }}{{ (props.cellValue * 100).toFixed(4) }}%</span>
</template>
<style>
.color-up {
    color: #2fc87b;
}
.color-down {
    color: #ff2b48;
}
</style>
```
```ts [types.ts]
export type DataType = {
    name: string;
    yield: number;
};

```
:::

<demo vue="advanced/custom-cell/CustomCell/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/custom-cell/CustomCell/index.vue"></demo>

<demo vue="advanced/custom-cell/PublicTreeCell/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/custom-cell/PublicTreeCell/index.vue"></demo>

### 렌더링 함수 h를 사용하여
간단한 수정은 직접 렌더링 함수를 사용하는 것이 더 편리합니다.

예를 들어 수치에 **100을 곱하고** **단위**를 추가합니다.
```ts
import { h } from 'vue';
import { StkTableColumn } from 'stk-table-vue/src/StkTable/index';
const columns: StkTableColumn<any>[] = [
    {
        title: '수익률',
        dataIndex: 'yield',
        customCell: ({ cellValue }) => h('span', cellValue * 100 + '%'),
    },
]
```

### jsx를 사용하여
jsx를 사용하려면 jsx 환경을 설치해야 합니다.

| 빌드 도구 | 플러그인 |
|---|---|
| vite | @vitejs/plugin-vue-jsx |
| webpack + babel | @vue/babel-plugin-jsx |
| webpack + swc | swc-plugin-vue-jsx |
| rspack | swc-plugin-vue-jsx |

```tsx
import { StkTableColumn } from 'stk-table-vue/src/StkTable/index';

const columns:StkTableColumn<any>[] = [
    {
        title: '이름',
        dataIndex: 'name',
        customCell: ({ row, col, cellValue }) => {
            return <span style="color: red">{cellValue}</span>;
        },
    },
]
```




## API
| 속성 | props | 기본값 | 설명 |
|---|---|---|---|
| customCell | `StkTableColumn<T>['customCell']` | - | 컴포넌트, 함수형 컴포넌트, 등록 이름 또는 `reuseCustomCell` 반환값 |
| customHeaderCell | `StkTableColumn<T>['customHeaderCell']` | - | 헤더 컴포넌트, 함수형 컴포넌트 또는 등록 이름 |

### types
customCell props 타입
```ts
export type CustomCellProps<T extends Record<string, any>> = {
    row: T;
    col: StkTableColumn<T>;
    /** row[col.dataIndex]의 값 */
    cellValue: any;
    rowIndex: number;
    /** 
     * 열 인덱스(0부터 시작).
     * 
     * 주의:
     * virtual-x에서, 그렇지 않으면 가상 리스트 내의 열 인덱스를 나타냅니다
     */
    colIndex: number;
    /**
     * 현재 행이 전개되었는지 여부
     * - 미전개: null
     * - 전개됨: 열 설정 반환
     */
    expanded?: StkTableColumn<any>;
    /** 트리 노드 현재 행이 전개되었는지 여부 */
    treeExpanded?: boolean;
    /** 트리 단계(루트는 0). 비트리 데이터에서는 항상 0 */
    level?: number;
    /** 펼침 가능 여부(children 이미 있음, 또는 지연 모드에서 자식 표시). 비트리 데이터에서는 항상 false */
    expandable?: boolean;
    /** 자식 노드 지연 로딩 중 여부. 비트리 데이터와 비지연 모드에서는 항상 false */
    treeLoading?: boolean;
    /** `treeConfig.showGuide`에 따라 단계 가이드선을 그릴지 여부. `tree-node` 열에서만 값이 있음 */
    showGuide?: boolean;
};

export type CustomHeaderCellProps<T extends Record<string, any>> = {
    col: StkTableColumn<T>;
    rowIndex: number;
    /** 
     * 열 인덱스(0부터 시작).
     * 
     * 주의:
     * virtual-x에서, 그렇지 않으면 가상 리스트 내의 열 인덱스를 나타냅니다
     */
    colIndex: number;
};
