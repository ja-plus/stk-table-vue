import { onBeforeUnmount, onMounted, Ref, watchEffect } from 'vue';

type AttrValue = string | number | boolean | null | undefined;

export interface DomBodyCellContent {
    className: string;
    tabindex?: string;
    title?: string;
    text: string;
}

export interface DomBodyComponentDesc {
    type: any;
    props: Record<string, any>;
    slots?: Record<string, () => any>;
}

export interface DomBodyCellDesc {
    key: string;
    attrs: Record<string, AttrValue>;
    content?: DomBodyCellContent;
    /** 自定义单元格（Vue 组件）：由外部通过 render(vnode, td) 透传挂载/更新 */
    component?: DomBodyComponentDesc;
}

export interface DomBodyTrDesc {
    key: string | number;
    /** 数据行（需要写入 trRef 供 autoRowHeight 测量） */
    kind?: 'data';
    attrs: Record<string, AttrValue>;
    cells: DomBodyCellDesc[];
}

export interface UseDomBodyRendererOptions {
    /** 仅在 DOM 渲染分支渲染的 tbody 元素引用 */
    tbodyRef: Ref<HTMLTableSectionElement | null | undefined>;
    /** 读取响应式数据并生成渲染描述；由 watchEffect 自动收集依赖 */
    getModel: () => DomBodyTrDesc[];
    /** 在 DOM 更新后同步给 useVirtualScroll（autoRowHeight 通过 trRef 测量行高） */
    setTrRef?: (trs: HTMLTableRowElement[]) => void;
    /** Vue 3：把自定义单元格组件挂载/更新到 td 容器 */
    renderComponent?: (container: HTMLTableCellElement, desc: DomBodyComponentDesc) => void;
    /** Vue 3：卸载 td 容器内的自定义单元格组件 */
    unmountComponent?: (container: HTMLTableCellElement) => void;
}

interface CellRecord {
    el: HTMLTableCellElement;
    attrs: Map<string, string>;
    contentEl?: HTMLDivElement;
    contentMeta?: string;
    text?: string;
    component?: boolean;
}

interface RowRecord {
    el: HTMLTableRowElement;
    kind: 'data' | 'static';
    attrs: Map<string, string>;
    cells: Map<string, CellRecord>;
    /** 上次同步使用的行描述引用（命中缓存时跳过整行工作） */
    lastDesc?: DomBodyTrDesc;
    /** 上次同步的单元格描述数组引用（行属性变化时可跳过单元格同步） */
    cellsArr?: DomBodyCellDesc[];
}

function normalizeAttrs(raw: Record<string, AttrValue>): Map<string, string> {
    const map = new Map<string, string>();
    for (const key in raw) {
        const value = raw[key];
        if (value === null || value === undefined || value === false) continue;
        map.set(key, value === true ? '' : String(value));
    }
    return map;
}

function patchAttrs(el: Element, prev: Map<string, string>, raw: Record<string, AttrValue>) {
    const next = normalizeAttrs(raw);
    for (const key of prev.keys()) {
        if (!next.has(key)) {
            if (key === 'class') (el as HTMLElement).className = '';
            else if (key === 'style') (el as HTMLElement).style.cssText = '';
            else el.removeAttribute(key);
            prev.delete(key);
        }
    }
    for (const [key, value] of next) {
        if (prev.get(key) !== value) {
            if (key === 'class') {
                (el as HTMLElement).className = value;
            } else if (key === 'style') {
                (el as HTMLElement).style.cssText = value;
            } else {
                el.setAttribute(key, value);
            }
            prev.set(key, value);
        }
    }
}

function patchContent(
    rec: CellRecord,
    content: DomBodyCellContent | undefined,
    options: Pick<UseDomBodyRendererOptions, 'renderComponent' | 'unmountComponent'>,
    component?: DomBodyComponentDesc,
) {
    if (component) {
        if (rec.contentEl) {
            rec.contentEl.remove();
            rec.contentEl = void 0;
            rec.contentMeta = void 0;
            rec.text = void 0;
        }
        options.renderComponent?.(rec.el, component);
        rec.component = true;
        return;
    }
    if (rec.component) {
        options.unmountComponent?.(rec.el);
        rec.component = false;
    }
    if (!content) {
        if (rec.contentEl) {
            rec.contentEl.remove();
            rec.contentEl = void 0;
            rec.contentMeta = void 0;
            rec.text = void 0;
        }
        return;
    }
    let el = rec.contentEl;
    if (!el) {
        el = document.createElement('div');
        rec.contentEl = el;
        rec.el.appendChild(el);
        rec.contentMeta = void 0;
        rec.text = void 0;
    }
    const meta = `${content.className}|${content.tabindex ?? ''}|${content.title === undefined ? '\u0000' : content.title}`;
    if (rec.contentMeta !== meta) {
        if (content.title === undefined) el.removeAttribute('title');
        else el.setAttribute('title', content.title);
        if (content.tabindex === undefined) el.removeAttribute('tabindex');
        else el.setAttribute('tabindex', content.tabindex);
        el.className = content.className;
        rec.contentMeta = meta;
    }
    if (rec.text !== content.text) {
        el.textContent = content.text;
        rec.text = content.text;
    }
}

function createCell(desc: DomBodyCellDesc, options: UseDomBodyRendererOptions): CellRecord {
    const td = document.createElement('td');
    const record: CellRecord = {
        el: td,
        attrs: new Map(),
    };
    patchAttrs(td, record.attrs, desc.attrs);
    patchContent(record, desc.content, options, desc.component);
    return record;
}

function createRow(desc: DomBodyTrDesc, options: UseDomBodyRendererOptions): RowRecord {
    const tr = document.createElement('tr');
    const record: RowRecord = {
        el: tr,
        kind: desc.kind === 'data' ? 'data' : 'static',
        attrs: new Map(),
        cells: new Map(),
    };
    patchAttrs(tr, record.attrs, desc.attrs);
    const cells = desc.cells;
    for (let i = 0; i < cells.length; i++) {
        const cell = createCell(cells[i], options);
        record.cells.set(cells[i].key, cell);
        tr.appendChild(cell.el);
    }
    record.lastDesc = desc;
    record.cellsArr = desc.cells;
    return record;
}

function disposeCell(cell: CellRecord, options: UseDomBodyRendererOptions) {
    if (cell.component) {
        options.unmountComponent?.(cell.el);
        cell.component = false;
    }
    cell.el.remove();
}

function disposeRow(record: RowRecord, options: UseDomBodyRendererOptions) {
    for (const cell of record.cells.values()) {
        if (cell.component) {
            options.unmountComponent?.(cell.el);
            cell.component = false;
        }
    }
    record.el.remove();
}

function syncCells(tr: HTMLTableRowElement, record: RowRecord, cells: DomBodyCellDesc[], options: UseDomBodyRendererOptions) {
    const seen = new Set<string>();
    const ordered: CellRecord[] = [];
    for (let i = 0; i < cells.length; i++) {
        const desc = cells[i];
        seen.add(desc.key);
        let cell = record.cells.get(desc.key);
        if (!cell) {
            cell = createCell(desc, options);
            record.cells.set(desc.key, cell);
        } else {
            patchAttrs(cell.el, cell.attrs, desc.attrs);
            patchContent(cell, desc.content, options, desc.component);
        }
        ordered.push(cell);
    }
    // 移除不再存在的单元格
    for (const [key, cell] of record.cells) {
        if (!seen.has(key)) {
            disposeCell(cell, options);
            record.cells.delete(key);
        }
    }
    // 仅移动顺序不一致的节点
    let cursor = tr.firstChild;
    for (let i = 0; i < ordered.length; i++) {
        const el = ordered[i].el;
        if (el === cursor) {
            cursor = cursor.nextSibling;
        } else {
            tr.insertBefore(el, cursor);
        }
    }
}

function arraysEqual(a: HTMLTableRowElement[], b: HTMLTableRowElement[]) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return false;
    }
    return true;
}

/**
 * 命令式 DOM tbody 渲染器（实验）。
 *
 * 不经过 Vue vnode / patch：直接增量维护 tbody 下的 tr/td。
 * - 滚动窗口变化时复用行/单元格节点，仅更新描述发生变化的属性与文本；
 * - 组件模板不再订阅行窗口，窗口变化不触发整表 vnode 重建；
 * - 单元格点击/悬浮等事件仍由 tbody 委托处理器通过 data-row-i/data-col-key 解析，
 *   与模板路径 DOM 契约一致。
 */
export function useDomBodyRenderer(options: UseDomBodyRendererOptions) {
    let rowRecords = new Map<string | number, RowRecord>();
    let lastDataTrs: HTMLTableRowElement[] = [];

    function clear() {
        for (const record of rowRecords.values()) {
            disposeRow(record, options);
        }
        rowRecords = new Map();
        lastDataTrs = [];
    }

    function sync() {
        const tbody = options.tbodyRef.value;
        if (!tbody) {
            clear();
            return;
        }
        const descs = options.getModel();
        const seen = new Set<string | number>();
        const ordered: RowRecord[] = [];
        const dataTrs: HTMLTableRowElement[] = [];

        for (let i = 0; i < descs.length; i++) {
            const desc = descs[i];
            seen.add(desc.key);
            let record = rowRecords.get(desc.key);
            const kind = desc.kind === 'data' ? 'data' : 'static';
            if (!record || record.kind !== kind) {
                if (record) disposeRow(record, options);
                record = createRow(desc, options);
                rowRecords.set(desc.key, record);
            } else if (record.lastDesc !== desc) {
                patchAttrs(record.el, record.attrs, desc.attrs);
                if (record.cellsArr !== desc.cells) {
                    syncCells(record.el, record, desc.cells, options);
                    record.cellsArr = desc.cells;
                }
                record.lastDesc = desc;
            }
            ordered.push(record);
            if (kind === 'data') dataTrs.push(record.el);
        }

        for (const [key, record] of rowRecords) {
            if (!seen.has(key)) {
                disposeRow(record, options);
                rowRecords.delete(key);
            }
        }

        if (!tbody.firstChild) {
            // 首次渲染/整表重建：用 DocumentFragment 一次性插入，避免逐行插入
            const fragment = document.createDocumentFragment();
            for (let i = 0; i < ordered.length; i++) {
                fragment.appendChild(ordered[i].el);
            }
            tbody.appendChild(fragment);
        } else {
            let cursor: ChildNode | null = tbody.firstChild;
            for (let i = 0; i < ordered.length; i++) {
                const el = ordered[i].el;
                if (el === cursor && cursor) {
                    cursor = cursor.nextSibling;
                } else {
                    tbody.insertBefore(el, cursor);
                }
            }
        }

        if (!arraysEqual(lastDataTrs, dataTrs)) {
            lastDataTrs = dataTrs;
            options.setTrRef?.(dataTrs);
        }
    }

    // onMounted 同步完成首次渲染：首屏/DOM 查询不依赖微任务时序；
    // 后续响应式变更由 flush='pre' 的 watchEffect 在渲染前增量同步。
    onMounted(sync);
    onBeforeUnmount(clear);
    watchEffect(sync);
}
