/**
 * WebComponentDemo 私有引导件。
 *
 * 之所以单独成文件（而不是塞进 index.vue）：这里封装的是「Web Component 形态特有的装配契约」，
 * 与 Vue 写法无关，四处复用。按 AGENTS.md，demo 的附属件与 demo 本体同目录。
 *
 * 契约依据（均为浏览器实测，见 openspec/changes/web-component-migration/design.md 的「M0 POC 实测结论」
 * 与 test/wc/{browser.html,wc-browser.mjs}）：
 * 1. 宿主 `<stk-table>` 必须显式拿到宽高，否则 shadow 内滚动容器高度 = 内容高度，虚拟滚动退化为全量渲染；
 * 2. 元素**未连接**时赋值只写入内部 props，不会触发渲染（@vue/runtime-dom 的 `_setProp` 里
 *    `if (shouldUpdate && this._instance)`），连接后每次标量赋值都会同步触发一次更新。
 *    因此统一「先标量/开关 → 再 rowKey → 最后 columns / dataSource」，且整体在 append 之前完成；
 *    `rowKey` 必须早于 `dataSource`，否则行键按当时的默认 rowKey 生成为随机串，
 *    `setCurrentRow` / `setHighlightDimRow` 按真实键取不到行。
 */

/** 文档站直接引本仓库构建产物；业务代码应写 `import 'stk-table-vue/web-component'` */
let bundlePromise: Promise<unknown> | null = null;

/** 幂等地加载 WC 产物（模块加载即注册 `<stk-table>`） */
export function loadWcBundle(): Promise<unknown> {
    if (!bundlePromise) {
        bundlePromise = import('../../../lib-wc/stk-table-wc.js').catch(e => {
            bundlePromise = null; // 允许修好产物后重试，不必刷新页面
            throw e;
        });
    }
    return bundlePromise;
}

export type WcRow = { id: string; name: string; age: number; addr: string };

export const WC_COLUMNS = [
    { title: 'Name', dataIndex: 'name', width: 160, sorter: true },
    { title: 'Age', dataIndex: 'age', width: 100, align: 'right', sorter: true },
    { title: 'Address', dataIndex: 'addr', width: 200 },
];

export function makeRows(count: number): WcRow[] {
    // 行键用字符串：setCurrentRow 的「按行键」分支只认 string（见 StkTable.vue 的 typeof rowKeyOrRow === 'string'）
    return Array.from({ length: count }, (_, i) => ({ id: `r${i}`, name: `name-${i}`, age: i % 99, addr: `addr-${i}` }));
}

export type WcBootOptions = {
    /** 以 attribute 形式设置的开关/标量（presence 即 true，移除即 false） */
    attributes?: Record<string, string | boolean>;
    /** 以 property 形式赋值的标量（boolean / number 更贴近 Vue 的 prop 类型转换） */
    scalars?: Record<string, string | number | boolean>;
    /** 行数 */
    rows: number;
    /** light DOM 静态插槽内容（仅 empty / customBottom 可用，实测结论） */
    slots?: { empty?: string; customBottom?: string };
};

/**
 * 创建一个 `<stk-table>` 并按契约顺序完成装配。
 *
 * @returns 元素本身，供宿主继续 addEventListener / 调用代理方法
 */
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

/**
 * 读取 shadow 内实际渲染的行数 —— 虚拟滚动是否真的生效，只看这个数字。
 * Vue 的 `defineCustomElement` 使用 open shadow root，故可从外部读取。
 */
export function countRenderedRows(el: HTMLElement): number {
    const container = el.shadowRoot?.querySelector('.stk-table');
    return container ? container.querySelectorAll('tbody tr').length : -1;
}

/** 供 index.vue 复用：把 detail 数组按位置解构，语义与 Vue 版 emit 参数一致 */
export function firstNames(detail: unknown[], n = 3): string {
    const data = detail?.[2];
    if (!Array.isArray(data)) return '-';
    return (data as WcRow[]).slice(0, n).map(r => r.name).join(', ');
}

