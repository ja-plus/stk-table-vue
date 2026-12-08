# 비(非) Vue 통합

`stk-table-vue/web-component`는 테이블을 네이티브 커스텀 엘리먼트 `<stk-table>`로 감싸며 **Vue 런타임을 자체 포함**합니다. 따라서 React, Angular, Svelte 또는 순수 JS 프로젝트에서 브리지 라이브러리 없이 바로 사용할 수 있습니다.

::: info 사전 조건
- **Vue 3** 빌드만 지원: `defineCustomElement`는 Vue 3 API이므로 Vue 2.7에서는 사용할 수 없습니다([능력 차이표](#능력-차이표) 참조).
- 산출물은 자체 완결형 ES Module: `lib-wc/stk-table-wc.js`, 외부 의존성 없음.
- Custom Elements v1 / Shadow DOM 지원이 필요합니다(빌드 타깃 `chrome84`).
:::

## 빠른 시작(순수 JS)

아래 `index.html`은 그대로 저장 후 실행할 수 있습니다. `import` 한 줄의 표기법은 번들러 사용 여부에 따라 달라집니다:

- **Vite / Rollup / esbuild 사용**: 맨 이름 그대로 `import 'stk-table-vue/web-component';`
- **빌드 도구 없음**: `node_modules/stk-table-vue/lib-wc/stk-table-wc.js`를 페이지 옆으로 복사한 뒤 `import './stk-table-wc.js';`로 변경

```html
<!DOCTYPE html>
<html lang="zh">
<head>
<meta charset="utf-8" />
<title>stk-table · 原生 JS</title>
<style>
    /* ★ 尺寸契约：宿主必须显式拿到宽高，否则虚拟滚动退化为全量渲染 */
    stk-table {
        display: block;
        width: 900px;
        height: 460px;
    }
</style>
</head>
<body>
    <!-- 标量/开关写成 kebab-case attribute：天然早于任何 JS 赋值 -->
    <stk-table stripe virtual scrollbar row-height="28" row-key="id">
        <!-- 静态插槽：light DOM 直接可用 -->
        <div slot="empty">暂无数据</div>
    </stk-table>

    <script type="module">
        // 模块加载即注册 <stk-table>（defineStkTable 在入口内幂等执行）
        import 'stk-table-vue/web-component';

        const el = document.querySelector('stk-table');

        // ★ 赋值顺序契约：数组/对象只能用 property 赋值，且放在标量之后
        el.columns = [
            { title: 'Name', dataIndex: 'name', width: 200, sorter: true },
            { title: 'Age', dataIndex: 'age', width: 120, align: 'right', sorter: true },
            { title: 'Address', dataIndex: 'address', width: 300 },
        ];
        el.dataSource = Array.from({ length: 10000 }, (_, i) => ({
            id: i,
            name: 'name-' + i,
            age: i % 99,
            address: 'address-' + i,
        }));

        // ★ 事件：detail 是 Vue emit 的「参数数组」，顺序与 Vue 版完全一致
        el.addEventListener('sort-change', e => {
            const [col, order, data] = e.detail; // [col, order, data, sortConfig]
            console.log('sort-change', col?.dataIndex, order, data.length);
        });

        // ★ 实例方法：defineExpose 的成员已代理到元素上
        el.scrollTo({ top: 3000 });
        console.log('当前渲染行数', el.shadowRoot.querySelectorAll('tbody tr').length);
    </script>
</body>
</html>
```

::: tip TypeScript
타입도 같은 서브패스から 가져옵니다: `import type { StkTableElementLike, StkTableEventDetails } from 'stk-table-vue/web-component';`.
태그가 `HTMLElementTagNameMap`에 등록되어 있으므로 `document.querySelector('stk-table')`은 모든 props / 메서드가 포함된 타입으로 추론됩니다. 자체 행 타입은 `el as StkTableElementLike<MyRow>`를 사용하세요.
:::

라이브 예제(Basic / Sort / VirtualY / Theme, 문서 사이트 자신의 Vue 컴포넌트와 한 페이지에 공존)는 [Web Component 데모](/ko/demos/web-component)에 있습니다.

## 크기와 대입 순서

WC 형태에서 실제로 걸리는 부분은 이 둘뿐이며, 둘 다 **조용히 실패**합니다(에러 없이 느려지거나 동작만 어긋납니다).

### 1. 호스트에 너비/높이를 명시적으로 지정

Vue 형태에서는 컴포넌트 루트 요소에 너비/높이를 씁니다. WC 형태에서 제어할 수 있는 것은 `<stk-table>` 호스트이고, shadow 안의 스크롤 컨테이너는 호스트 크기를 자동으로 상속하지 않습니다. 크기를 주지 않으면 컨테이너 높이는 콘텐츠 높이와 같아져, POC 실측에서 1만 행이 1만 개의 `tr`로 렌더링되었습니다(`clientHeight = scrollHeight = 280028px`). 가상 스크롤은 전혀 작동하지 않습니다.

산출물에 이미 `:host { display: block }`과 `:host > .stk-table { width:100%; height:100% }`이 포함되어 있으므로, 호스트 크기만 지정하면 됩니다:

```css
stk-table { display: block; width: 100%; height: 460px; }
```

크기를 주면 같은 1만 행에서도 윈도우 안의열몇~몇십 행만 렌더링됩니다. 효과 여부는 shadow 안의 행 수로 확인합니다:

```js
el.shadowRoot.querySelectorAll('tbody tr').length; // should be the window size, not dataSource.length
```

::: warning 프레임워크의 scoped 스타일은 동적으로 만든 호스트에 닿지 않는다
`<stk-table>`을 `document.createElement`로 만들면 프레임워크가 템플릿 요소에 부여하는 표식(Vue의 `data-v-*`, Angular의 emulated encapsulation)이 붙지 않아, scoped 스타일에 쓴 크기 규칙이 전혀 적용되지 않습니다 — 높이를 지정했는데도 전량 렌더링이 되는 상태가 됩니다. 크기 규칙은 문서 레벨(비 scoped) 스타일에 두거나, 일반 class를 전역 스타일에서 선택하세요.
:::

::: warning 크기 변경 후
`autoResize`는 기본 `true`로, 컨테이너 크기가 바뀌면 가시 영역을 자동으로 재계산합니다. 브라우저가 `ResizeObserver`를 지원하지 않거나, 컨테이너가 숨겨진 상태에서 크기를 바꾼 경우에는 `el.initVirtualScroll()`을 직접 호출하세요.
:::

### 2. 대입 순서

Vue 커스텀 엘리먼트 런타임은 **property에 대입할 때마다 동기 업데이트**를 유발합니다(`@vue/runtime-dom`의 `_setProp` → `if (shouldUpdate && this._instance) this._update()`). 따라서:

- `dataSource`를 먼저 대입하고 `virtual`을 나중에 주면, 가상 윈도우가 만들어지기 전에 1만 행을 전부 렌더링해 메인 스레드가 멈춥니다;
- `rowKey`를 `dataSource`보다 늦게 대입하면 그때의 `rowKey`(기본 `''`)로 행 키가 생성되어 내부 키가 랜덤 문자열이 됩니다. 이후 `setHighlightDimRow` / `setCurrentRow`에 실제 키를 넘겨도 **조용히 매칭되지 않습니다**.

올바른 표기(attribute는 자동으로 가장 빠르고, 그다음 스칼라 property, 배열은 마지막):

```js
// ✅
el.rowKey = 'id';
el.columns = columns;
el.dataSource = rows;

// ❌ 会先全量渲染一次，且行键变成随机串
el.dataSource = rows;
el.rowKey = 'id';
```

::: tip
엘리먼트가 아직 **문서에 삽입되기 전**에는 대입이 렌더링을 유발하지 않습니다(이때는 `_instance`가 없어 값이 내부 props에만 기록됩니다). 일괄 초기화는 `createElement` → 모든 값 대입 → `appendChild` 순서로 한 번의 마운트로 끝내는 것을 권장합니다.
:::

## attribute와 property

::: warning 이는 Vue 커스텀 엘리먼트 런타임의 동작
아래 의미는 `defineCustomElement`이 제공하는 것으로, 본 라이브러리의 자체 변환이 아닙니다. Vue 업그레이드 시 다시 검증해야 합니다.
:::

| 값의 종류 | attribute | property | 설명 |
| --- | --- | --- | --- |
| string / number / boolean | ✅ kebab-case | ✅ camelCase | `stripe`, `virtual`, `row-height="28"`, `theme="dark"` |
| 배열 / 객체 / 함수 | ❌ | ✅ | `columns`, `dataSource`, `sortConfig`, `rowClassName`, `customCell` |
| boolean | 존재하면 `true`, 제거하면 `false` | `true` 대입 시 빈 값 attribute로 반사 | `<stk-table stripe>` == `el.stripe = true` |

실측으로 확인된 추가 3가지:

- **스칼라 property 대입은 attribute로 반사됩니다**(`el.theme = 'dark'` → `theme="dark"`). 배열/객체는 반사되지 않으므로 **현재 값을 읽을 때 attribute에 의존하지 말고** property를 읽으세요.
- **boolean attribute가 `true`로 변환되는 경우 빈 문자열과 속성명과 같은 값뿐**입니다(Vue props의 boolean 캐스팅). 제거해야 비로소 `false`입니다. `stripe="false"`는 빈 문자열이 아닌 `'false'`이므로 참값으로 동작합니다. 끄려면 `removeAttribute`를 사용하세요.
- **`Number` 타입 prop은 attribute로 넘겨도 숫자로 변환**됩니다: `row-height="28"`은 `'28'`이 아니라 `28`이 됩니다.

```js
el.setAttribute('row-height', '36'); // ✅ 标量
el.setAttribute('data-source', '[]'); // ❌ 数组不能用 attribute
el.dataSource = [];                   // ✅
el.removeAttribute('stripe');         // ✅ 关闭布尔开关（而不是 setAttribute('stripe','false')）
```

## 이벤트 매핑

Vue 측의 모든 `emit`은 `CustomEvent`로 디스패치됩니다:

| 규칙 | 내용 |
| --- | --- |
| 이벤트명 | kebab-case 유지, Vue 버전과 동일(`sort-change`, `area-selection-change`) |
| `scroll` / `scroll-x` | 요소에서는 `stk-scroll` / `stk-scroll-x`로 이름을 바꿔 발행합니다(네이티브 스크롤과의 충돌 방지). 원본 `scroll` CustomEvent는 차단되므로 `scroll`을 수신하면 네이티브 이벤트만 도착합니다 |
| `event.detail` | **Vue emit 인자를 순서대로 담은 배열** |
| `bubbles` / `composed` | 모두 `false` |

### detail은 객체가 아니라 배열

```js
// Vue 版：emit('sort-change', col, order, data, sortConfig)
el.addEventListener('sort-change', e => {
    e.detail.length;              // 4
    const [col, order, data, sortConfig] = e.detail;
});

// Vue 版：emit('row-click', ev, row, { rowIndex })
el.addEventListener('row-click', e => {
    const [mouseEvent, row, { rowIndex }] = e.detail;
});
```

모든 이벤트와 `detail` 튜플 타입은 `StkTableEventDetails`(`stk-table-vue/web-component`가 export)에 정의되어 있습니다. 예:

```ts
'sort-change': [StkTableColumn<DT> | null, Order, DT[], SortConfig<DT>];
'row-click': [MouseEvent, DT, { rowIndex: number }];
'current-change': [MouseEvent | null, DT | undefined, { select: boolean }];
'area-selection-change': [AreaSelectionRange[]];
'stk-scroll': [Event, { startIndex: number; endIndex: number }];
```

::: warning 리스너는 반드시 엘리먼트 자체에 연결
`bubbles: false`이고 `composed: false`이므로, 이벤트는 부모로 버블링되지 않고 Shadow 경계도 넘지 않습니다. `document.addEventListener('sort-change', ...)`나 컨테이너에 위임하는 방식으로는 수신할 수 없습니다.
:::

### v-model 문법 설탕은 없습니다

Vue 버전의 `v-model:columns`에 대응하는 이벤트 `update:columns`는 같은 이름의 `CustomEvent`로 디스패치되며, `detail[0]`이 갱신된 열 배열입니다:

```js
el.addEventListener('update:columns', e => {
    el.columns = e.detail[0]; // 自己写回，等价于 v-model:columns
});
```

## 인스턴스 메서드

`defineExpose`의 메서드와 상태는 런타임에 의해 **엘리먼트에 그대로 프록시**됩니다. ref는 언랩되어(`el.sortCol`은 `ComputedRef`가 아니라 값) `.$`, `.value`, `getInstance()`가 필요 없습니다:

```js
el.scrollTo({ top: 1200 });
el.setSorter('age', 'asc');
el.setCurrentRow(3);                  // 传 rowKey 或行对象均可
el.setHighlightDimRow([1, 2, 3]);
el.getSelectedArea();                 // { rows, cols, ranges }
el.getTableData();                    // 当前工作数据
el.initVirtualScroll();               // 容器尺寸变了之后重算可视区
console.log(el.sortCol, el.sortStates); // 状态是只读语义，请勿直接赋值
```

전체 목록과 인자는 [Expose 인스턴스 메서드](/ko/main/api/expose)를 참고하세요.

::: warning setHighlightDimRow / setCurrentRow가 행을 찾지 못할 때
거의 모두 `rowKey`를 `dataSource`보다 늦게 대입했기 때문입니다. [대입 순서](#2-대입-순서)를 참고하세요.
:::

## 테마

서로 충돌하지 않는 세 가지 경로.

### `theme` attribute

```html
<stk-table theme="dark"></stk-table>
```

Vue 버전과 동일하게 shadow 안의 `.stk-table.dark` / `.stk-table.light`에 대응합니다.

### `--stk-*` CSS 변수

컴포넌트 내부 변수는 원래 shadow 안에서만 선언되므로, 호스트에 `--border-color`를 써도 요소 자신의 같은 이름 선언에 덮어써졌습니다. 그래서 스타일 레이어에 **`--stk-*` 별칭 레이어**(`--stk-border-color`, `--stk-td-bgc`, `--stk-th-bgc`, `--stk-highlight-color`, `--stk-tree-guide-color`, `--stk-row-height` 등)를 추가했습니다. 커스텀 속성은 Shadow 경계를 넘어 상속되므로 호스트나 아무 조상 위에 지정해도 동작합니다:

```css
stk-table {
    --stk-border-color: #2b3a4d;
    --stk-td-bgc: #10161f;
    --stk-th-bgc: #1a2330;
    --stk-th-color: #9fd3ff;
}
```

::: warning 별칭 하나 두 팔레트에 동시에 적용됩니다
별칭은 **단일 진입점**입니다. `--stk-td-bgc`는 라이트와 다크 기본값을 동시에 교체하므로 "라이트는 색 A, 다크는 색 B"를 표현할 수 없습니다. 테마별로 색을 나눠야 한다면 테마 클래스를 가진 바깥 컨테이너에 변수를 두고 클래스를 직접 전환하세요:

```css
.app-dark stk-table { --stk-td-bgc: #10161f; }
.app-light stk-table { --stk-td-bgc: #fff; }
```

:::

사용 가능한 별칭은 산출물 스타일에서 `--stk-` 접두어를 검색하면 확인이며, Vue 버전 변수명과 1:1 입니다(`--stk-xxx` → `--xxx`).

### `::part()`

shadow 밖으로 내보낸 파트: `container`(스크롤 컨테이너 `.stk-table`), `table`(`table.stk-table-main`), `scrollbar` / `scrollbar-vertical` / `scrollbar-horizontal`, `no-data`.

```css
stk-table::part(scrollbar) { background: #ff6b6b; opacity: 1; }
stk-table::part(container) { outline: 2px solid #0a84ff; }
stk-table::part(table) { font-variant-numeric: tabular-nums; }
```

::: tip
`::part()`는 **`part` 속성이 있는 엘리먼트 자신**에만 매칭되며 자식에는 미치지 않습니다. 셀 스타일을 바꿔야 한다면 `--stk-*` 변수를 쓰거나, Vue 버전 + CSS 클래스를 사용하세요.
:::

### 테마 전환 애니메이션(옵트인)

Vue 빌드에서는 테마 전환이 기본 활성화됩니다. `@property`가 `--border-color`, `--td-bgc` 등을 `<color>`로 등록하면 `transition-property`가 보간할 수 있기 때문입니다.

WC 빌드에서는 **기본으로 즉시 전환**됩니다. 원인은 View Transitions가 아닙니다. `@property` 등록 범위가 속한 스타일시트의 tree scope인데, 산물은 스타일을 shadow root에 주입하므로 Chrome에서 그 등록이 적용되지 않습니다. 등록되지 않은 커스텀 속성은 보간될 수 없어 트랜지션이 조용히 사라집니다.

```js
import { enableThemeTransition } from 'stk-table-vue/web-component';

enableThemeTransition(); // 등록을 문서 수준으로 보강 주입
```

같은 요소에서 `background-color`를 촘촘히 샘플링한 실측값: 호출하지 않으면 2가지 값·중간 프레임 0, 호출 후에는 16가지 값·중간 프레임 14입니다.

::: warning 이 스위치에는 전역 대가가 있습니다
등록은 문서 전체에 적용되고 이 라이브러리 변수명에는 접두사가 없습니다(`--border-color`, `--td-bgc` …). 등록되면 이름들이 문서 전체에서 `initial-value`를 가진 `<color>`로 고정되므로, 호스트가 같은 이름을 색 이외(`box-shadow` 전체나 그라디언트 등)로 쓰는 곳이 있으면 조용히 깨집니다. 그 영향을 감수할 때만 호출하세요. 멱등이지만 되돌릴 수는 없습니다.
:::

세 FLIP 스위치(`colOrderChange` / `rowOrderChange` / `rowExpand`)는 Web Animations API를 쓰고 같은 트리에서 동작하므로 WC에서도 별도 조치가 필요 없습니다.
## 슬롯 사용 가능 범위

| 슬롯 | WC 형태 | 설명 |
| --- | --- | --- |
| `empty` | ✅ | light DOM 정적 콘텐츠, `<div slot="empty">…</div>` |
| `customBottom` | ✅ | 동일, 테이블 아래에 렌더링 |
| `tableHeader` | ❌ | 스코프 슬롯(slot props `{col}`) |
| `expand` | ❌ | 스코프 슬롯(slot props `{row, col}`) |

::: warning 스코프 슬롯을 "축소"가 아니라 "무효화"하는 이유
light DOM으로는 slot props를 템플릿에 전달할 수 없지만, 호스트가 쓴 노드는 브라우저에 의해 같은 이름의 `<slot>`에 배정되어 내장 렌더링을 통째로 대체해 버립니다. 결과는 **헤더 제목 / 펼친 행 내용이 조용히 비어 있는 것**이고, 이는 "미지원"을 명시하는 것보다 나쁩니다. 그래서 WC entry는 슬롯 채택 전에 해당 노드의 `slot` 속성을 제거해 내장 렌더링을 지키고, 1회성 `console.warn`을 남깁니다.
:::

대체 방안:

- 헤더 제목 커스텀 → `columns[].title`을 직접 설정(평문 전처리까지). 복잡한 것은 Vue 버전의 `tableHeader` / `customHeaderCell`로.
- 펼친 행 내용 → `expandConfig`의 기존 옵션을 사용. 커스텀 콘텐츠가 필요하면 Vue 버전으로.
- 합계 행 → `footerData` prop 사용(**`footer`라는 슬롯은 없습니다**. Vue 버전에도 없습니다).

## React 래핑

브리지 라이브러리는 필요 없습니다. 핵심은 세 가지: **property는 `useEffect`에서 대입**, **이벤트는 `addEventListener`**, **크기는 CSS**. React의 `onXxx` prop은 CustomEvent를 알지 못해 `detail`에 도달할 수 없고, JSX에 쓴 불리언 플래그는 `virtual="true"` 같은 빈 아닌 문자열이 되므로 property 대입으로 통일하는 것이 가장 안전합니다.

```tsx
import { useEffect, useRef } from 'react';
import type { StkTableElementLike } from 'stk-table-vue/web-component';
import 'stk-table-vue/web-component';
import './table.css';

type Row = { id: number; name: string; age: number };

export function StkTable({
    columns,
    dataSource,
    onSortChange,
}: {
    columns: StkTableElementLike['columns'];
    dataSource: Row[];
    onSortChange?: (detail: [unknown, unknown, Row[], unknown]) => void;
}) {
    const ref = useRef<StkTableElementLike<Row>>(null);

    // 标量 → rowKey → 大数组，顺序即契约
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        el.virtual = true;
        el.rowHeight = 28;
        el.rowKey = 'id'; // 必须先于 dataSource
        el.columns = columns;
        el.dataSource = dataSource;
    }, [columns, dataSource]);

    useEffect(() => {
        const el = ref.current;
        if (!el || !onSortChange) return;
        const handler = (e: CustomEvent) => onSortChange(e.detail as never);
        // bubbles:false —— 只能绑在元素自身
        el.addEventListener('sort-change', handler);
        return () => el.removeEventListener('sort-change', handler);
    }, [onSortChange]);

    return <stk-table ref={ref} />;
}
```

```css
/* table.css —— 尺寸契约；CSS 变量也可以走 React 的 style={{ '--stk-td-bgc': '#10161f' }} */
stk-table {
    display: block;
    width: 100%;
    height: 460px;
}
```

::: tip
- ref를 정확한 타입으로 받고 싶다면 프로젝트에 다음 선언을 추가하세요: `declare global { namespace JSX { interface IntrinsicElements { 'stk-table': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> } } }`(산출물은 `HTMLElementTagNameMap`을 선언하지만 JSX는 이를 읽지 않습니다).
- Angular 템플릿은 알 수 없는 엘리먼트의 property에 대해 `unknown property`를 보고합니다. 대입은 `@ViewChild` + `ngAfterViewInit`에 두거나 `CUSTOM_ELEMENTS_SCHEMA`를 추가하세요.
:::

## 능력 차이표

| 능력 | Vue 버전 | WC 버전 | 원인 | 대체 방안 |
| --- | --- | --- | --- | --- |
| 기본 렌더링 / 가상 스크롤 X·Y / 정렬 / 고정 열 / 트리 / 행 펼침 / 열 너비 조정 / 행·열 드래그 / 영역 선택 / 하이라이트 애니메이션 / 셀 병합 / 테마 / `footerData` / `::part()` | ✅ | ✅ | 컴포넌트 능력 자체가 Vue 템플릿 문법에 의존하지 않습니다. 영역 선택 feature는 WC entry에서 `registerFeature(useAreaSelection)`로 사전 등록되어 호스트 설정이 불필요 | — |
| 정적 슬롯 `empty` / `customBottom` | ✅ | ✅ | 네이티브 slot 배정 | light DOM에 자식 노드를 직접 작성 |
| 스코프 슬롯 `tableHeader` / `expand` | ✅ | ❌ | light DOM은 slot props를 전달할 수 없습니다. entry에서 `slot` 속성을 제거하고 경고해 내장 렌더링을 보호합니다 | `columns[].title` / `expandConfig` 사용, 또는 Vue 버전으로 |
| `VirtualTree` / `VirtualTreeSelect` | ✅(`stk-table-vue/src/*`) | ❌ | WC entry는 `<stk-table>`만 등록합니다. 게다가 `VirtualTreeSelect`의 드롭다운은 `Teleport`로 `body`에 렌더링되는데, 컴포넌트 스타일은 shadow root에만 주입되므로 경계 밖의 패널은 스타일을 잃습니다 | 트리는 `<stk-table>`의 `treeConfig`를 사용. 독립 트리 컨트롤이 필요하면 Vue 버전으로 |
| `createFilterCell` / `createEditableCell` / `createCheckboxCell` / `createNumberCell` / `createChangeCell` | ✅ | ❌ | WC entry는 자체 완결성을 위해 `src/StkTable/index.ts`를 의도적으로 참조하지 않아 커스텀 셀 구현을 포함하지 않습니다 | 표시 문자열은 `dataSource`에서 전처리. 빈 값은 `emptyCellText` 콜백. 필터/편집은 직접 구현하거나 `update:columns`로 동기화 |
| `customCell` / `customHeaderCell` | ✅ | ❌ | Vue 컴포넌트 객체가 필요합니다. 산출물은 `h` 등 Vue 유틸을 export하지 않아 Vue가 아닌 호스트에서는 만들 수 없습니다 | 상동 |
| `viewTransition.theme`(테마 전환 트랜지션) | ✅ 기본 활성 | ⚠️ 명시적 옵트인 필요 | 테마 전환은 순수 CSS입니다. `@property`로 변수를 `<color>`로 등록하면 `transition-property`가 보간할 수 있습니다. 그런데 `@property` 등록 범위는 스타일시트가 속한 tree scope이고, 산물은 shadow root에 스타일을 주입하므로 Chrome에서는 해당 등록이 적용되지 않습니다 → 미등록 변수는 보간되지 않고 테마가 즉시 전환됩니다 | `enableThemeTransition()`을 호출하면 `@property`를 문서 수준으로 보강 주입해 활성화됩니다(실측 14프레임의 중간색). 대가: 등록이 문서 전체에 적용되고 이 라이브러리 변수명에는 접두사가 없으므로, 호스트가 `--border-color` 등을 색 이외로 쓰면 조용히 깨집니다. `colOrderChange` / `rowOrderChange` / `rowExpand`는 WAAPI를 써 같은 트리에서 동작하므로 불필요합니다 |
| `v-model:columns` | ✅ | ⚠️ 문법 설탕 없음 | 템플릿 설탕은 DOM 세계에 존재하지 않음 | `update:columns`를 감지해 직접 `el.columns`에 반영 |
| Vue 2.7 | ✅ | ❌ | `defineCustomElement`는 Vue 3 전용 API | Vue 2.7은 ES 산출물 + 수동 `Vue.component` 유지 |
| 크기 | `vue` 외부 의존(tree-shake 가능) | `lib-wc/stk-table-wc.js` ≈ 449 kB / gzip ≈ 117 kB, **Vue 런타임 포함** | 자체 완결이 필수(호스트에 Vue가 없음) | Vue 호스트는 계속 `stk-table-vue` ES 산출물을 사용 |

## 여러 버전 함께 쓰기

서로 다른 빌드의 WC 산물이 같은 페이지에 불러와지면(예: 기존 1.2.x + 새 1.3.x), `stk-table` 이름은 하나의 구현만 가질 수 있습니다. 먼저 등록한 쪽이 승리하며 나중에 불러온 산물은 덮어쓰지 않습니다.

이 경우 산물은 모듈 로드 시 경고를 출력하며 조용히 실패하지 않습니다:

```
[stk-table] 标签 <stk-table> 已被其他实现（OldFake）注册，本次加载的产物未生效。
```

이 경고를 보면 `<stk-table>`에 `columns` / `dataSource`를 대입해도 의도한 대로 렌더링되지 않습니다(이름을 선점한 쪽이 렌더링됩니다). 실제로 병행하려면 새 쪽에 다른 태그명을 지정하세요:

```js
import { defineStkTable } from 'stk-table-vue/web-component';

defineStkTable('stk-table-v2'); // 기존 <stk-table>과 병행
```

참고:

- 커스텀 엘리먼트 명세상 **생성자는 한 번만 `define`**할 수 있으므로, 별칭마다 새 엘리먼트 클래스가 생성됩니다(동작은 동일).
- 수작업 d.ts가 `HTMLElementTagNameMap`을 확장하는 기본 이름은 `stk-table`뿐입니다. 별칭은 직접 단언하세요: `document.createElement('stk-table-v2') as StkTableElement`.
- 하나의 Vue 앱에서는 형태를 하나로 정하세요. Vue 호스트는 `stk-table-vue`를 쓰고 `stk-table-vue/web-component`를 병용하지 마십시오. 그러면 페이지에 Vue 런타임이 두 개 생깁니다.

## 빌드와 크기

산출물은 npm 패키지에 이미 포함되어 있어 **통상은 빌드가 필요 없습니다**. 소스 변경이나 커스텀 번들링을 할 때만 사용합니다:

```sh
$ npm run build:wc   # vite build --config vite.config.wc.ts → lib-wc/stk-table-wc.js
```

Vue 빌드와의 세 가지 차이:

1. **`vue`를 external로 두지 않음**: Vue 런타임을 번들에 포함시켜, Vue가 아닌 호스트에서도 의존성 없이 `<stk-table>`이 동작합니다;
2. **독립 CSS 파일 없음**: 스타일은 entry에서 `?inline`으로 문자열 변환 후 `defineCustomElement({ styles })`로 shadow root에 주입하므로, 가져올 `style.css`가 **존재하지 않습니다**;
3. **`process.env.NODE_ENV`를 `define`해야 함**: Vite는 lib 모드에서 이 식을 의도적으로 남겨 소비측 번들러가 치환하도록 합니다. 브라우저에는 `process`가 없으므로 이 소스를 직접 번들링하면 `process is not defined`가 발생합니다. 커스텀 번들링 시 명시적으로 채워 넣으세요:

```ts
// 自行二次打包 / 走 CDN 构建时的必需项
define: { 'process.env.NODE_ENV': JSON.stringify('production') }
```

타입 선언 `lib-wc/stk-table-wc.d.ts`는 **수기 작성되어 저장소에 포함**됩니다(`defineCustomElement` 래퍼 타입 추론이 신뢰할 수 없기 때문). 그래서 `build:wc`는 `emptyOutDir: false`입니다.

::: tip 혼용
한 페이지에 Vue 컴포넌트와 `<stk-table>`을 함께 두는 것은 가능합니다(이 사이트의 데모 페이지가 바로 그 혼용입니다). 다만 각각 Vue 런타임을 갖으므로 크기는 합산됩니다. 운영 환경에서는 페이지 단위로 분리하는 것을 권장합니다.
:::

## 관련 문서

- [Web Component 데모](/ko/demos/web-component)
- [Expose 인스턴스 메서드](/ko/main/api/expose)
- [Emits 이벤트](/ko/main/api/emits)
- [Slots 슬롯](/ko/main/api/slots)
- [빠른 시작](/ko/main/start/start)
