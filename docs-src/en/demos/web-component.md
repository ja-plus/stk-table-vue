# Web Component (Non-Vue)

These tables are rendered by the `<stk-table>` custom element from `stk-table-vue/web-component`, living on the same page as the docs site's own Vue components — a live proof that mixing the two does not conflict.

What each group covers:

| Group | Covers |
| --- | --- |
| Basic | scalars as attributes, arrays as properties; the `empty` / `customBottom` static slots; `setCurrentRow(rowKey)` |
| Sort | listening to `sort-change`, where `e.detail` is the array of Vue emit arguments; sorting programmatically with `setSorter` |
| VirtualY | 10,000 rows + `scrollbar`, with the **actually rendered row count** inside the shadow root, proving the host sizing contract |
| Theme | the `theme` attribute + `--stk-*` CSS variables on the host + `::part(scrollbar)` |

<demo vue="demos/WebComponentDemo/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/demos/WebComponentDemo/index.vue"></demo>

## Boot code

All four tables are assembled by one helper that follows the contract (see `docs-demo/demos/WebComponentDemo/useWcTable.ts`):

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

Listening and calling the proxied methods:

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

::: tip Notes
1. Inside the docs site the demo imports the locally built bundle `lib-wc/stk-table-wc.js` by relative path, because the `node_modules` copy of this package is an older published version. In application code write `import 'stk-table-vue/web-component'`.
2. Run `npm run build:wc` first to generate the bundle, otherwise the four areas show a load-failure notice.
:::

## Related

- [Non-Vue Integration](/en/main/other/web-component)
