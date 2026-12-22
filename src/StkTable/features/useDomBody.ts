import { computed, getCurrentInstance, h, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import * as VueRuntime from 'vue';
import DragHandle from '../components/DragHandle.vue';
import TreeFoldIcon from '../components/TreeFoldIcon.vue';
import TreeIndent from '../components/TreeIndent.vue';
import { STK_TABLE_INSTANCE_KEY } from '../context';
import type { PrivateRowDT, PrivateStkTableColumn } from '../types';
import { MY_FN_NAME } from './const';

type AttrValue = string | number | boolean | null | undefined;

export type DomBodyRenderItem =
    | { type: 'row'; row: any; rowIndex: number; key: string | number }
    | { type: 'above-ph'; count: number; key: string }
    | { type: 'below-ph'; count: number; key: string };

interface DomBodyCellContent {
    className: string;
    tabindex?: string;
    title?: string;
    text: string;
}

interface DomBodyComponentDesc {
    type: any;
    props: Record<string, any>;
    slots?: Record<string, () => any>;
}

interface DomBodyCellDesc {
    key: string;
    attrs: Record<string, AttrValue>;
    content?: DomBodyCellContent;
    /** 自定义单元格（Vue 组件）：通过 render(vnode, td) 透传挂载/更新 */
    component?: DomBodyComponentDesc;
}

interface DomBodyTrDesc {
    key: string | number;
    /** 数据行（需要写入 trRef 供 autoRowHeight 测量） */
    kind?: 'data';
    attrs: Record<string, AttrValue>;
    cells: DomBodyCellDesc[];
}

interface DomBodyRendererOptions {
    tbodyRef: Ref<HTMLTableSectionElement | null | undefined>;
    getModel: () => DomBodyTrDesc[];
    setTrRef?: (trs: HTMLTableRowElement[]) => void;
    renderComponent?: (container: HTMLTableCellElement, desc: DomBodyComponentDesc) => void;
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

export interface UseDomBodyContext {
    props: any;
    trRef: Ref<HTMLTableRowElement[] | undefined>;
    tableHeaderLast: Ref<any[]>;
    bodyRenderItems: ComputedRef<DomBodyRenderItem[]>;
    virtual_on: ComputedRef<boolean>;
    virtualX_on: ComputedRef<boolean>;
    isExperimentalScrollY: ComputedRef<boolean | undefined>;
    isSRBRActive: ComputedRef<boolean>;
    paddingTopStyle: ComputedRef<string>;
    offsetBottomStyle: ComputedRef<string>;
    SRBRBottomHeight: ComputedRef<number>;
    SRBRBottomStyle: ComputedRef<string>;
    maxRowSpan: Map<any, any>;
    colKeyGen: ComputedRef<(col: any) => string>;
    cellStyleMap: ComputedRef<any>;
    fixedColClassMap: ComputedRef<Map<any, string>>;
    currentSelectedCellKey: Ref<string | undefined>;
    getTRProps: (row: any, rowIndex: number) => Record<string, any>;
    getTDProps: (row: any, col: any, rowIndex: number, colIndex: number) => Record<string, any>;
    getBodyColumns: (row: any, rowIndex: number) => any[];
    shouldHideCell: (row: any, col: any) => boolean | undefined;
    getEmptyCellText: ComputedRef<(col: any, row: any) => string>;
    getAbsoluteRowIndex: (rowIndex: number) => number;
    isTreeExpandable: (row: any) => boolean;
    onTrDragStart: (e: any, rowIndex: number) => void;
}

export interface UseDomBodyResult {
    enabled: ComputedRef<boolean>;
    tbodyRef: Ref<HTMLTableSectionElement | undefined>;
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
    options: Pick<DomBodyRendererOptions, 'renderComponent' | 'unmountComponent'>,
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

function createCell(desc: DomBodyCellDesc, options: DomBodyRendererOptions): CellRecord {
    const td = document.createElement('td');
    const record: CellRecord = {
        el: td,
        attrs: new Map(),
    };
    patchAttrs(td, record.attrs, desc.attrs);
    patchContent(record, desc.content, options, desc.component);
    return record;
}

function createRow(desc: DomBodyTrDesc, options: DomBodyRendererOptions): RowRecord {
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

function disposeCell(cell: CellRecord, options: DomBodyRendererOptions) {
    if (cell.component) {
        options.unmountComponent?.(cell.el);
        cell.component = false;
    }
    cell.el.remove();
}

function disposeRow(record: RowRecord, options: DomBodyRendererOptions) {
    for (const cell of record.cells.values()) {
        if (cell.component) {
            options.unmountComponent?.(cell.el);
            cell.component = false;
        }
    }
    record.el.remove();
}

function syncCells(tr: HTMLTableRowElement, record: RowRecord, cells: DomBodyCellDesc[], options: DomBodyRendererOptions) {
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
 * 命令式 DOM tbody 渲染器内核。
 * - 滚动窗口变化时复用行/单元格节点，仅更新描述发生变化的属性与文本；
 * - 组件模板不再订阅行窗口，窗口变化不触发整表 vnode 重建；
 * - 单元格事件仍由 tbody 委托处理器通过 data-row-i / data-col-key 解析，与模板路径 DOM 契约一致。
 */
function createDomBodyRenderer(options: DomBodyRendererOptions) {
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

interface DomRowCacheEntry {
    row: any;
    colsRef: any[];
    absIndex: number;
    csm: any;
    fixedCls: any;
    selectedKey: any;
    cellActive: boolean;
    emptyFn: any;
    seqStart: any;
    colKeyFn: any;
    values: any[];
    valueCols: any[];
    cells: DomBodyCellDesc[];
    trAttrs: any;
    trDesc: DomBodyTrDesc;
}

function domDisplayText(value: any) {
    if (typeof value === 'string') return value;
    if (value == null) return '';
    if (Array.isArray(value) || (typeof value === 'object' && (typeof value.toString !== 'function' || value.toString === Object.prototype.toString))) {
        try {
            return JSON.stringify(value, null, 2);
        } catch {
            return String(value);
        }
    }
    return String(value);
}

function trAttrsEqual(a: any, b: any) {
    return (
        a.id === b.id &&
        a.class === b.class &&
        a.style === b.style &&
        a['data-row-key'] === b['data-row-key'] &&
        a['data-row-i'] === b['data-row-i']
    );
}

/**
 * useDomBody：DOM tbody 渲染 feature（可选注册）。
 *
 * 默认不启用：需要 registerFeature(useDomBody) 且传入 props.domBody=true。
 * 保持原有 Vue 模板（vnode）tbody 路径不变；支持纯文本 / seq / Vue 3 customCell 列，
 * 树形、展开、拖拽行、scrollRowByRow 等其余特性自动回退模板路径。
 */
function useDomBodyImpl(ctx: UseDomBodyContext): UseDomBodyResult {
    const tbodyRef = ref<HTMLTableSectionElement>();
    const instance = getCurrentInstance();
    const vueRender = (VueRuntime as any).render;
    const canRenderCustomCell = typeof vueRender === 'function';

    // 命令式挂载的自定义单元格没有 Vue 父组件链：复制 appContext 并在 provides 上注入 StkTable 实例
    const domCellAppContext = (() => {
        const appContext = instance?.appContext;
        if (!appContext) return void 0;
        const provides = Object.create(appContext.provides || {});
        provides[STK_TABLE_INSTANCE_KEY as any] = instance;
        return { ...appContext, provides };
    })();

    const enabled = computed(() => {
        if (!ctx.props.domBody) return false;
        const cols = ctx.tableHeaderLast.value;
        for (let i = 0; i < cols.length; i++) {
            const col = cols[i];
            // 自定义单元格通过 Vue render 挂载到 td；Vue 2.7 无 render API，回退模板
            if (col.customCell && !canRenderCustomCell) return false;
            if (col.type && col.type !== 'seq') return false;
        }
        if (ctx.isSRBRActive.value) return false;
        // 固定模式 + 无表头时 padding-top 行需要真实 td 撑列宽，交回模板处理
        if (ctx.props.fixedMode && ctx.props.headless && ctx.virtual_on.value && !ctx.isExperimentalScrollY.value) return false;
        return true;
    });

    const domRowCache = new Map<string | number, DomRowCacheEntry>();
    let domStaticCache = new Map<string | number, DomBodyTrDesc>();

    function buildDomCells(row: any, rowIndex: number, cols: any[], canCacheRows: boolean) {
        const cells: DomBodyCellDesc[] = [];
        const values: any[] = [];
        const valueCols: any[] = [];
        const virtualX = ctx.virtualX_on.value;
        const seqStart = ctx.props.seqConfig?.startIndex || 0;
        const absIndex = ctx.getAbsoluteRowIndex(rowIndex);
        if (virtualX) {
            cells.push({ key: '__dom_vt_x_left__', attrs: { class: 'vt-x-left' } });
        }
        const colKeyFn = ctx.colKeyGen.value;
        const emptyFn = ctx.getEmptyCellText.value;
        const treeExpandable = ctx.isTreeExpandable(row);
        for (let c = 0; c < cols.length; c++) {
            const col = cols[c] as PrivateStkTableColumn<PrivateRowDT>;
            if (col.__VT_C_SP__) {
                cells.push({ key: `spacer-${c}`, attrs: { class: 'vt-x-spacer', colspan: col.__VT_C_SP__ } });
                continue;
            }
            if (col.__VT_PH__) {
                cells.push({ key: `ph-${c}`, attrs: { class: 'vt-above-viewport-ph', colspan: col.__VT_PH__ } });
                continue;
            }
            if (!canCacheRows && ctx.shouldHideCell(row, col)) continue;
            const attrs = ctx.getTDProps(row, col, rowIndex, col.__LF_S__ ?? 0);
            if (col.customCell) {
                const value = row[col.dataIndex];
                values.push(value);
                valueCols.push(col);
                const colIndex = col.__LF_S__ ?? 0;
                const expanded = row.__EXP__;
                const treeExpanded = Boolean(row.__T_EXP__);
                const component: DomBodyComponentDesc = {
                    type: col.customCell,
                    props: {
                        class: 'table-cell-wrapper',
                        tabindex: '-1',
                        col,
                        colIndex,
                        row,
                        rowIndex: absIndex,
                        cellValue: value,
                        expanded,
                        'tree-expanded': row.__T_EXP__,
                        level: row.__T_LV__ || 0,
                        expandable: treeExpandable,
                        'tree-loading': Boolean(row.__T_LOADING__),
                        'show-guide': col.type === 'tree-node' ? ctx.props.treeConfig?.showGuide : void 0,
                    },
                    slots: {
                        stkFoldIcon: () =>
                            h(TreeFoldIcon, {
                                expandable: col.type === 'expand' || treeExpandable,
                                loading: col.type === 'tree-node' && Boolean(row.__T_LOADING__),
                                expanded: col.type === 'tree-node' ? treeExpanded : Boolean(expanded),
                            }),
                        stkTreeIndent: () => h(TreeIndent, { level: row.__T_LV__ || 0, showGuide: ctx.props.treeConfig?.showGuide }),
                        stkDragIcon: () => h(DragHandle, { onDragstart: (e: any) => ctx.onTrDragStart(e, absIndex) }),
                    },
                };
                cells.push({ key: colKeyFn(col), attrs, component });
                continue;
            }
            let content: DomBodyCellContent;
            if (!col.type) {
                const value = row[col.dataIndex];
                values.push(value);
                valueCols.push(col);
                content = {
                    className: 'table-cell-wrapper',
                    tabindex: '-1',
                    title: value ? String(value) : '',
                    text: value != null ? domDisplayText(value) : domDisplayText(emptyFn(col, row)),
                };
            } else {
                content = {
                    className: 'table-cell-wrapper',
                    tabindex: '-1',
                    text: String(seqStart + absIndex + 1),
                };
            }
            cells.push({ key: colKeyFn(col), attrs, content });
        }
        if (virtualX) {
            cells.push({ key: '__dom_vt_x_right__', attrs: { class: 'vt-x-right' } });
        }
        return { cells, values, valueCols };
    }

    function buildDomBodyModel(): DomBodyTrDesc[] {
        const rows: DomBodyTrDesc[] = [];
        const experimentalY = ctx.isExperimentalScrollY.value;
        const items = ctx.bodyRenderItems.value;

        // 合并列/树形占位场景涉及 hiddenCellMap、aboveViewportColumnMap 等动态结构，走无缓存路径
        let canCacheRows = ctx.maxRowSpan.size === 0;
        if (canCacheRows) {
            const lastHeaders = ctx.tableHeaderLast.value;
            for (let i = 0; i < lastHeaders.length; i++) {
                if (lastHeaders[i].mergeCells) {
                    canCacheRows = false;
                    break;
                }
            }
        }
        if (!canCacheRows) {
            domRowCache.clear();
        }

        const nextStaticCache = new Map<string | number, DomBodyTrDesc>();
        const pushStatic = (key: string | number, attrs: Record<string, any>) => {
            let desc = domStaticCache.get(key);
            if (!desc || !trAttrsEqual(desc.attrs, attrs)) {
                desc = { key, attrs, cells: [] };
            }
            nextStaticCache.set(key, desc);
            rows.push(desc);
        };
        if (!experimentalY && ctx.virtual_on.value && !ctx.isSRBRActive.value) {
            pushStatic('__dom_padding_top__', { class: 'padding-top-tr', style: ctx.paddingTopStyle.value });
        }

        // 全局单元格属性依赖快照：任一变化则重建所有行的单元格描述
        const csm = ctx.cellStyleMap.value;
        const fixedCls = ctx.fixedColClassMap.value;
        const selectedKey = ctx.currentSelectedCellKey.value;
        const cellActive = ctx.props.cellActive;
        const emptyFn = ctx.getEmptyCellText.value;
        const seqStart = ctx.props.seqConfig?.startIndex || 0;
        const colKeyFn = ctx.colKeyGen.value;
        const seenRowKeys = new Set<string | number>();

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (item.type === 'row') {
                const row = item.row as any;
                const rowIndex = item.rowIndex;
                const absIndex = ctx.getAbsoluteRowIndex(rowIndex);
                const cols = ctx.getBodyColumns(row, rowIndex);
                const trAttrs = ctx.getTRProps(row, rowIndex);
                const key = item.key;
                if (canCacheRows) seenRowKeys.add(key);

                if (canCacheRows) {
                    let entry = domRowCache.get(key);
                    if (entry && entry.row === row) {
                        // 仍读取行/单元格值以维持响应式依赖
                        let cellsDirty =
                            entry.colsRef !== cols ||
                            entry.absIndex !== absIndex ||
                            entry.csm !== csm ||
                            entry.fixedCls !== fixedCls ||
                            entry.selectedKey !== selectedKey ||
                            entry.cellActive !== cellActive ||
                            entry.emptyFn !== emptyFn ||
                            entry.seqStart !== seqStart ||
                            entry.colKeyFn !== colKeyFn ||
                            entry.trAttrs === void 0;
                        if (!cellsDirty && entry.valueCols.length) {
                            const values = entry.values;
                            for (let v = 0; v < entry.valueCols.length; v++) {
                                const nextValue = row[entry.valueCols[v].dataIndex];
                                if (nextValue !== values[v]) {
                                    cellsDirty = true;
                                    break;
                                }
                            }
                        }
                        if (!cellsDirty) {
                            if (trAttrsEqual(entry.trAttrs, trAttrs)) {
                                rows.push(entry.trDesc);
                            } else {
                                entry.trAttrs = trAttrs;
                                entry.trDesc = { key, kind: 'data', attrs: trAttrs, cells: entry.cells };
                                rows.push(entry.trDesc);
                            }
                            continue;
                        }
                        // 单元格内容/属性变化：重建该行
                        const built = buildDomCells(row, rowIndex, cols, true);
                        entry.colsRef = cols;
                        entry.absIndex = absIndex;
                        entry.csm = csm;
                        entry.fixedCls = fixedCls;
                        entry.selectedKey = selectedKey;
                        entry.cellActive = cellActive;
                        entry.emptyFn = emptyFn;
                        entry.seqStart = seqStart;
                        entry.colKeyFn = colKeyFn;
                        entry.values = built.values;
                        entry.valueCols = built.valueCols;
                        entry.cells = built.cells;
                        entry.trAttrs = trAttrs;
                        entry.trDesc = { key, kind: 'data', attrs: trAttrs, cells: built.cells };
                        rows.push(entry.trDesc);
                    } else {
                        const built = buildDomCells(row, rowIndex, cols, true);
                        const desc: DomBodyTrDesc = { key, kind: 'data', attrs: trAttrs, cells: built.cells };
                        entry = {
                            row,
                            colsRef: cols,
                            absIndex,
                            csm,
                            fixedCls,
                            selectedKey,
                            cellActive,
                            emptyFn,
                            seqStart,
                            colKeyFn,
                            values: built.values,
                            valueCols: built.valueCols,
                            cells: built.cells,
                            trAttrs,
                            trDesc: desc,
                        };
                        domRowCache.set(key, entry);
                        rows.push(desc);
                    }
                } else {
                    const built = buildDomCells(row, rowIndex, cols, false);
                    rows.push({ key, kind: 'data', attrs: trAttrs, cells: built.cells });
                }
            } else if (item.type === 'above-ph') {
                pushStatic(item.key, {
                    class: 'vt-above-viewport-ph-row',
                    'data-above-count': item.count,
                    style: `height: calc(var(--row-height) * ${item.count})`,
                });
            } else {
                pushStatic(item.key, {
                    class: 'vt-below-viewport-ph',
                    'data-below-count': item.count,
                    style: `height: calc(var(--row-height) * ${item.count})`,
                });
            }
        }
        if (canCacheRows) {
            // 清理离开窗口的行缓存
            for (const key of domRowCache.keys()) {
                if (!seenRowKeys.has(key)) domRowCache.delete(key);
            }
        }
        if (!experimentalY) {
            if (ctx.virtual_on.value && !ctx.isSRBRActive.value) {
                pushStatic('__dom_offset_bottom__', { style: ctx.offsetBottomStyle.value });
            }
            if (ctx.SRBRBottomHeight.value) {
                pushStatic('__dom_srbr_bottom__', { style: ctx.SRBRBottomStyle.value });
            }
        }
        domStaticCache = nextStaticCache;
        return rows;
    }

    createDomBodyRenderer({
        tbodyRef,
        getModel: buildDomBodyModel,
        setTrRef: trs => {
            ctx.trRef.value = trs;
        },
        renderComponent: (container, desc) => {
            const vnode = h(desc.type, desc.props, desc.slots);
            if (domCellAppContext) vnode.appContext = domCellAppContext as any;
            vueRender(vnode, container);
        },
        unmountComponent: container => {
            vueRender(null, container);
        },
    });

    return { enabled, tbodyRef };
}

export const useDomBodyName = 'useDomBody';

// 挂载特性名供 registerFeature 识别（与 useAreaSelection 相同的 @__PURE__ 约定，便于未注册时摇树）
export const useDomBody: (ctx: UseDomBodyContext) => UseDomBodyResult = /* @__PURE__ */ Object.assign(useDomBodyImpl, {
    [MY_FN_NAME]: useDomBodyName,
});
