# Web Component(비(非) Vue)

여기 있는 네 개의 표는 모두 `stk-table-vue/web-component` 산출물의 `<stk-table>` 커스텀 엘리먼트로 렌더링되며, 문서 사이트 자신의 Vue 컴포넌트와 한 페이지에 함께 있습니다 — 「혼용해도 충돌이 없다」는 것의 현장 증거입니다.

각 그룹이 다루는 내용:

| 그룹 | 내용 |
| --- | --- |
| Basic | 스칼라는 attribute, 배열은 property로 지정. `empty` / `customBottom` 정적 슬롯. `setCurrentRow(rowKey)` |
| Sort | `sort-change`를 감지해 `e.detail`이 Vue emit 인자 배열임을 확인. `setSorter`로 직접 정렬 |
| VirtualY | 1만 행 + `scrollbar`. shadow 안의 **실제 렌더링 행 수**를 항상 표시해 호스트 크기 계약을 검증 |
| Theme | `theme` attribute + 호스트의 `--stk-*` CSS 변수 + `::part(scrollbar)` |

<demo vue="demos/WebComponentDemo/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/demos/WebComponentDemo/index.vue"></demo>

## 조립 코드

네 개의 표 모두 계약 순서를 지키는 공통 헬퍼로 생성됩니다(`docs-demo/demos/WebComponentDemo/useWcTable.ts`):

```typescript
export function bootWcTable(host: HTMLElement, options: WcBootOptions): HTMLElement {
    const el = document.createElement('stk-table');

    // 静态插槽：必须在元素连接（append）之前放好，才会被分配进同名 <slot>
    for (const [slotName, text] of Object.entries(options.slots || {})) {
        const node = document.createElement('div');
        node.setAttribute('slot', slotName);
        node.textContent = text;
        el.appendChild(node);
    }

    for (const [k, v] of Object.entries(options.attributes || {})) {
        if (v === false) continue;
        el.setAttribute(k, v === true ? '' : String(v));
    }
    // 标量在前、大数组在后；此时元素尚未 append，不会产生中间态渲染
    for (const [k, v] of Object.entries(options.scalars || {})) {
        (el as unknown as Record<string, unknown>)[k] = v;
    }
    (el as unknown as Record<string, unknown>).rowKey = 'id'; // 行键必须早于 dataSource
    (el as unknown as Record<string, unknown>).columns = WC_COLUMNS;
    (el as unknown as Record<string, unknown>).dataSource = makeRows(options.rows);

    host.appendChild(el);
    return el;
}
```

이벤트 감지와 프록시된 메서드 호출:

```typescript
// 事件必须绑在元素自身：CustomEvent 的 bubbles / composed 都是 false
el.addEventListener('sort-change', e => {
    const [col, order, data, sortConfig] = e.detail;
});

// defineExpose 的成员已代理到元素上，ref 已解包
el.setSorter('age', 'asc');
el.scrollTo({ top: 100000 });
el.setCurrentRow(2);
el.shadowRoot?.querySelectorAll('tbody tr').length; // 实际渲染行数
```

::: tip 참고
1. 문서 사이트 안의 demo는 이 저장소에서 빌드한 산출물 `lib-wc/stk-table-wc.js`를 상대 경로로 직접 불러옵니다. `node_modules`에 설치된 것은 이미 공개된 구버전이어서입니다. 업무 코드에서는 `import 'stk-table-vue/web-component'`를 사용하세요.
2. 실행 전에 `npm run build:wc`로 산출물을 생성해야 합니다. 없으면 네 영역에 로드 실패 안내가 표시됩니다.
:::

## 관련 문서

- [비(非) Vue 통합](/ko/main/other/web-component)
