# Web Component（非 Vue）

演示 `stk-table-vue/web-component` 产物渲染的 `<stk-table>` 自定义元素，与文档站自身的 Vue 组件同页共存——这也是「混用无冲突」的现场证明。

四个表格分别覆盖：

| 分组 | 覆盖点 |
| --- | --- |
| Basic | 标量走 attribute、数组走 property；`empty` / `customBottom` 静态插槽；`setCurrentRow(rowKey)` |
| Sort | 监听 `sort-change`，`e.detail` 是 Vue emit 的参数数组；`setSorter` 主动排序 |
| VirtualY | 1 万行 + `scrollbar`，实时显示 shadow 内**实际渲染行数**，验证宿主尺寸契约 |
| Theme | `theme` attribute 切换 + 宿主上的 `--stk-*` CSS 变量 + `::part(scrollbar)` |

<demo vue="demos/WebComponentDemo/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/demos/WebComponentDemo/index.vue"></demo>

## 装配代码

四个表格都由同一个引导函数按契约顺序装配（`docs-demo/demos/WebComponentDemo/useWcTable.ts`）：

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

监听与实例方法的调用方式：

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

::: tip 说明
1. 文档站内的 demo 直接引本仓库构建产物 `lib-wc/stk-table-wc.js`（相对路径），因为站点 `node_modules` 里装的是已发布的旧版本包。业务代码请写 `import 'stk-table-vue/web-component'`。
2. 运行前需先执行 `npm run build:wc` 生成产物，否则四个表格区域会显示加载失败提示。
:::

## 相关

- [非 Vue 集成](/main/other/web-component)
