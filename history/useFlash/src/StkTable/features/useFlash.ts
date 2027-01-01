import { computed, getCurrentInstance, h, isReactive, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import * as VueRuntime from 'vue';
import { STK_TABLE_INSTANCE_KEY } from '../context';
import { reusableComponent } from '../reuseCustomCell';
import type { PrivateRowDT, PrivateStkTableColumn } from '../types';
import { stringifyCellText } from '../utils/cellText';
import { MY_FN_NAME } from './const';

type AttrValue = string | number | boolean | null | undefined;

export type FlashRenderItem =
    | { type: 'row'; row: any; rowIndex: number; key: string | number }
    | { type: 'above-ph'; count: number; key: string }
    | { type: 'below-ph'; count: number; key: string };

interface FlashCellContent {
    className: string;
    tabindex?: string;
    title?: string;
    text: string;
}

interface FlashComponentDesc {
    reusable: boolean;
    type: any;
    props: Record<string, any>;
}

interface FlashCellDesc {
    key: string;
    attrs: Record<string, AttrValue>;
    content?: FlashCellContent;
    /** 自定义单元格（Vue 组件）：通过 render(vnode, td) 透传挂载/更新 */
    component?: FlashComponentDesc;
}

interface FlashTrDesc {
    key: string | number;
    /** 数据行（需要写入 trRef 供 autoRowHeight 测量） */
    kind?: 'data';
    attrs: Record<string, AttrValue>;
    cells: FlashCellDesc[];
}

interface FlashRendererOptions {
    tbodyRef: Ref<HTMLTableSectionElement | null | undefined>;
    getModel: () => FlashTrDesc[];
    setTrRef?: (trs: HTMLTableRowElement[]) => void;
    renderComponent?: (container: HTMLTableCellElement, desc: FlashComponentDesc) => void;
    unmountComponent?: (container: HTMLTableCellElement) => void;
}

interface CellRecord {
    el: HTMLTableCellElement;
    attrs: Map<string, string>;
    contentEl?: HTMLDivElement;
    contentMeta?: string;
    textNode?: Text;
    text?: string;
    component?: 'normal' | 'reusable';
}

interface RowRecord {
    el: HTMLTableRowElement;
    kind: 'data' | 'static';
    attrs: Map<string, string>;
    cells: Map<string, CellRecord>;
    /** 上次同步使用的行描述引用（命中缓存时跳过整行工作） */
    lastDesc?: FlashTrDesc;
    /** 上次同步的单元格描述数组引用（行属性变化时可跳过单元格同步） */
    cellsArr?: FlashCellDesc[];
}

export interface UseFlashContext {
    props: any;
    trRef: Ref<HTMLTableRowElement[] | undefined>;
    tableHeaderLast: Ref<any[]>;
    /** 当前表格数据源副本：行内容 computed 读取它以在外部替换 dataSource 时重新校验非响应式行 */
    dataSourceCopy: Ref<any[]>;
    bodyRenderItems: ComputedRef<FlashRenderItem[]>;
    virtual_on: ComputedRef<boolean>;
    virtualX_on: ComputedRef<boolean>;
    /** 横向虚拟滚动左侧占位宽度（与表头 th.vt-x-left 保持一致，供 flex 行布局使用） */
    virtualX_offsetLeft: ComputedRef<number>;
    virtualX_offsetRight: ComputedRef<number>;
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
}

export interface UseFlashResult {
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
    content: FlashCellContent | undefined,
    options: Pick<FlashRendererOptions, 'renderComponent' | 'unmountComponent'>,
    component?: FlashComponentDesc,
) {
    if (component) {
        if (rec.contentEl) {
            rec.contentEl.remove();
            rec.contentEl = void 0;
            rec.contentMeta = void 0;
            rec.textNode = void 0;
            rec.text = void 0;
        }
        options.renderComponent?.(rec.el, component);
        rec.component = component.reusable ? 'reusable' : 'normal';
        return;
    }
    if (rec.component) {
        options.unmountComponent?.(rec.el);
        rec.component = undefined;
    }
    if (!content) {
        if (rec.contentEl) {
            rec.contentEl.remove();
            rec.contentEl = void 0;
            rec.contentMeta = void 0;
            rec.textNode = void 0;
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
        rec.textNode = void 0;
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
        let textNode = rec.textNode;
        if (!textNode || textNode.parentNode !== el) {
            const first = el.firstChild;
            if (first && first.nodeType === 3) {
                textNode = first as Text;
            } else {
                el.textContent = '';
                textNode = document.createTextNode('');
                el.appendChild(textNode);
            }
            rec.textNode = textNode;
        }
        if (textNode.nodeValue !== content.text) textNode.nodeValue = content.text;
        rec.text = content.text;
    }
}

function createCell(desc: FlashCellDesc, options: FlashRendererOptions): CellRecord {
    const td = document.createElement('td');
    const record: CellRecord = {
        el: td,
        attrs: new Map(),
    };
    patchAttrs(td, record.attrs, desc.attrs);
    patchContent(record, desc.content, options, desc.component);
    return record;
}

function createRow(desc: FlashTrDesc, options: FlashRendererOptions): RowRecord {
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

function disposeCell(cell: CellRecord, options: FlashRendererOptions) {
    if (cell.component) {
        options.unmountComponent?.(cell.el);
        cell.component = undefined;
    }
    cell.el.remove();
}

function unmountRowComponents(record: RowRecord, options: FlashRendererOptions, recycling = false) {
    for (const cell of record.cells.values()) {
        if (cell.component && !(recycling && cell.component === 'reusable')) {
            options.unmountComponent?.(cell.el);
            cell.component = undefined;
        }
    }
}

function disposeRow(record: RowRecord, options: FlashRendererOptions) {
    unmountRowComponents(record, options);
    record.el.remove();
}

/** 把一个已退出视口的行槽位原地复用给新行：复用 tr/td，只更新属性与单元格内容 */
function reuseRow(record: RowRecord, desc: FlashTrDesc, options: FlashRendererOptions) {
    record.kind = desc.kind === 'data' ? 'data' : 'static';
    patchAttrs(record.el, record.attrs, desc.attrs);
    // 悬浮时按需写入的 title 不在描述模型里：仅在有 title 属性时失效 contentMeta，
    // 让 patchContent 按新内容清理/重写，避免对未 hover 的单元格重复写属性
    for (const cell of record.cells.values()) {
        if (cell.contentEl?.hasAttribute('title')) {
            cell.contentMeta = void 0;
        }
    }
    syncCells(record.el, record, desc.cells, options);
    record.lastDesc = desc;
    record.cellsArr = desc.cells;
    return record;
}

function takeRowFromPool(pool: RowRecord[], kind: RowRecord['kind']) {
    // FIFO：按旧 DOM 顺序复用槽位，避免新行逆序复用导致每帧大量 insertBefore 搬移
    for (let i = 0; i < pool.length; i++) {
        if (pool[i].kind === kind) {
            return pool.splice(i, 1)[0];
        }
    }
    return void 0;
}

function syncCells(tr: HTMLTableRowElement, record: RowRecord, cells: FlashCellDesc[], options: FlashRendererOptions) {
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
function createFlashRenderer(options: FlashRendererOptions) {
    let rowRecords = new Map<string | number, RowRecord>();
    let lastDataTrs: HTMLTableRowElement[] = [];
    /**
     * 已退出窗口但 DOM 节点仍保留的行槽位池。
     * 先在首轮回收行槽位，再让新进入窗口的行从池中取用，避免滚动换窗时创建/销毁 tr、td。
     * 仅显式复用的组件在回收时保留；未被使用的槽位在本轮结束时完整卸载。
     */
    let rowPool: RowRecord[] = [];

    function clear() {
        for (const record of rowRecords.values()) {
            disposeRow(record, options);
        }
        rowPool = [];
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
        for (let i = 0; i < descs.length; i++) seen.add(descs[i].key);

        // 先回收本轮消失的行槽位：卸载组件并暂存到池中；同时移出 DOM，
        // 避免后续 cursor 重排时把保留行逐个 insertBefore 到旧槽位前
        for (const [key, record] of rowRecords) {
            if (!seen.has(key)) {
                rowRecords.delete(key);
                unmountRowComponents(record, options, true);
                record.el.remove();
                rowPool.push(record);
            }
        }

        const ordered: RowRecord[] = [];
        const dataTrs: HTMLTableRowElement[] = [];

        for (let i = 0; i < descs.length; i++) {
            const desc = descs[i];
            const kind = desc.kind === 'data' ? 'data' : 'static';
            let record = rowRecords.get(desc.key);
            if (record && record.kind !== kind) {
                disposeRow(record, options);
                rowRecords.delete(desc.key);
                record = void 0;
            }
            if (!record) {
                record = takeRowFromPool(rowPool, kind);
                if (record) {
                    reuseRow(record, desc, options);
                } else {
                    record = createRow(desc, options);
                }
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
        // 本轮没有复用掉的旧行槽位（行数变少/占位行消失）最后再移出 DOM
        if (rowPool.length) {
            for (let i = 0; i < rowPool.length; i++) disposeRow(rowPool[i], options);
            rowPool = [];
        }

        if (!arraysEqual(lastDataTrs, dataTrs)) {
            lastDataTrs = dataTrs;
            options.setTrRef?.(dataTrs);
        }

        // 未被新行复用的旧槽位已在回收时移出 DOM，这里只释放引用
        if (rowPool.length) rowPool = [];
    }

    // onMounted 同步完成首次渲染：首屏/DOM 查询不依赖微任务时序；
    // 后续响应式变更由 flush='pre' 的 watchEffect 在渲染前增量同步。
    onMounted(sync);
    onBeforeUnmount(clear);
    watchEffect(sync);
}

type FlashRowScope = { stop(): void };
type FlashEffectScopeFactory = () => FlashRowScope & {
    run<T>(fn: () => T): T | undefined;
};

/** Vue 3 / Vue 2.7 兼容：无 effectScope 时退回全量构建路径（不使用行内容 computed 缓存） */
const createFlashEffectScope: FlashEffectScopeFactory | undefined = (VueRuntime as any).effectScope;

interface FlashBuiltCells {
    cells: FlashCellDesc[];
    values: any[];
    valueCols: any[];
    /** 非响应式行替换 dataSource 时的值快照：对象/数组保存序列化结果，用于识别就地嵌套修改；undefined 表示该列不做快照比对 */
    valueSnapshots: (string | null | undefined)[];
}

interface FlashRowCacheEntry {
    row: any;
    reactive: boolean;
    colsRef: any[];
    absIndex: number;
    /** 当前相对行号，只在同步时更新；不参与行内容 computed 的响应式依赖 */
    rowIndex: number;
    scope: FlashRowScope;
    /** 行内容 computed：只在单元格值、列配置或全局单元格样式等依赖变化时重新生成整行单元格描述 */
    content: ComputedRef<FlashBuiltCells>;
    built: FlashBuiltCells;
    trAttrs: any;
    trDesc: FlashTrDesc;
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
 * useFlash：DOM tbody 渲染 feature（可选注册）。
 *
 * 默认不启用：需要 registerFeature(useFlash) 且传入 props.flash=true。
 * 保持原有 Vue 模板（vnode）tbody 路径不变；支持纯文本 / seq / customCell 列，
 * 树形、展开、拖拽行、scrollRowByRow 等其余特性自动回退模板路径。
 * 仅支持 Vue 3：缺少 render API（Vue 2.7）时整体回退模板路径。
 */
function useFlashImpl(ctx: UseFlashContext): UseFlashResult {
    const tbodyRef = ref<HTMLTableSectionElement>();
    const instance = getCurrentInstance();
    const vueRender = (VueRuntime as any).render;
    const canRenderCustomCell = typeof vueRender === 'function';

    // 命令式挂载的自定义单元格没有 Vue 父组件链：复制 appContext 并在 provides 上注入 StkTable 实例。
    // 以当前实例的 provides 为原型，保留祖先组件级 provide 与 StkTable 自身 provide。
    const flashCellAppContext = (() => {
        const appContext = instance?.appContext;
        if (!appContext) return void 0;
        const baseProvides = (instance as any)?.provides || appContext.provides || {};
        const provides = Object.create(baseProvides);
        provides[STK_TABLE_INSTANCE_KEY as any] = instance;
        return { ...appContext, provides };
    })();

    const enabled = computed(() => {
        // Flash 依赖 Vue 3 的 render API；Vue 2.7 整体回退模板路径
        if (!ctx.props.flash || !canRenderCustomCell) return false;
        const cols = ctx.tableHeaderLast.value;
        for (let i = 0; i < cols.length; i++) {
            const col = cols[i];
            if (col.type && col.type !== 'seq') return false;
        }
        if (ctx.props.scrollRowByRow) return false;
        if (ctx.isSRBRActive.value) return false;
        // 固定模式 + 无表头时 padding-top 行需要真实 td 撑列宽，交回模板处理
        if (ctx.props.fixedMode && ctx.props.headless && ctx.virtual_on.value && !ctx.isExperimentalScrollY.value) return false;
        return true;
    });

    const flashRowCache = new Map<string | number, FlashRowCacheEntry>();
    let flashStaticCache = new Map<string | number, FlashTrDesc>();
    let lastDataSourceCopy: any;

    function clearFlashRowCache() {
        for (const entry of flashRowCache.values()) entry.scope.stop();
        flashRowCache.clear();
    }

    function clearFlashCaches() {
        clearFlashRowCache();
        flashStaticCache.clear();
        lastDataSourceCopy = void 0;
    }

    watch(enabled, value => {
        if (!value) clearFlashCaches();
    });

    function buildFlashCells(
        row: any,
        rowIndex: number,
        absIndex: number,
        cols: any[],
        canCacheRows: boolean,
    ): FlashBuiltCells {
        const cells: FlashCellDesc[] = [];
        const values: any[] = [];
        const valueCols: any[] = [];
        const valueSnapshots: (string | null | undefined)[] = [];
        const virtualX = ctx.virtualX_on.value;
        const seqStart = ctx.props.seqConfig?.startIndex || 0;
        if (virtualX) {
            const offsetLeft = ctx.virtualX_offsetLeft.value;
            cells.push({
                key: '__dom_vt_x_left__',
                attrs: { class: 'vt-x-left', style: `min-width:${offsetLeft}px;width:${offsetLeft}px` },
            });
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
                valueSnapshots.push(void 0);
                const colIndex = col.__LF_S__ ?? 0;
                const expanded = row.__EXP__;
                const reusable = reusableComponent(col.customCell);
                const component: FlashComponentDesc = {
                    reusable: !!reusable,
                    type: reusable || col.customCell,
                    props: {
                        // 切换复用策略时即使组件类型相同也要重建。
                        key: reusable ? 0 : undefined,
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
                };
                cells.push({ key: colKeyFn(col), attrs, component });
                continue;
            }
            let content: FlashCellContent;
            if (!col.type) {
                const value = row[col.dataIndex];
                const text = value != null ? stringifyCellText(value) : stringifyCellText(emptyFn(col, row));
                values.push(value);
                valueCols.push(col);
                // 复用已序列化的文本作为对象快照，避免对象单元格再次 stringify
                valueSnapshots.push(value !== null && typeof value === 'object' ? text : null);
                content = {
                    className: 'table-cell-wrapper',
                    tabindex: '-1',
                    // 虚拟滚动下 title 由悬浮事件按需写入，避免复用行滚动时每帧改写 title 触发 style recalc
                    title: ctx.virtual_on.value ? void 0 : value ? String(value) : '',
                    text,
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
            // 空行（如视口上方保留行）不保留左右占位 td，避免占错列槽位撑宽表格
            if (cells.length > 1) {
                const offsetRight = ctx.virtualX_offsetRight.value;
                cells.push({
                    key: '__dom_vt_x_right__',
                    attrs: { class: 'vt-x-right', style: `min-width:${offsetRight}px;width:${offsetRight}px` },
                });
            } else {
                cells.length = 0;
            }
        }
        return { cells, values, valueCols, valueSnapshots };
    }

    function buildFlashModel(): FlashTrDesc[] {
        const rows: FlashTrDesc[] = [];
        const experimentalY = ctx.isExperimentalScrollY.value;
        const items = ctx.bodyRenderItems.value;
        const dataSource = ctx.dataSourceCopy.value;
        const dataSourceChanged = dataSource !== lastDataSourceCopy;
        lastDataSourceCopy = dataSource;

        // 合并列/树形占位场景涉及 hiddenCellMap、aboveViewportColumnMap 等动态结构，走无缓存路径
        let canCacheRows = !!createFlashEffectScope && ctx.maxRowSpan.size === 0;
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
            clearFlashRowCache();
        }

        const nextStaticCache = new Map<string | number, FlashTrDesc>();
        const pushStatic = (key: string | number, attrs: Record<string, any>) => {
            let desc = flashStaticCache.get(key);
            if (!desc || !trAttrsEqual(desc.attrs, attrs)) {
                desc = { key, attrs, cells: [] };
            }
            nextStaticCache.set(key, desc);
            rows.push(desc);
        };
        if (!experimentalY && ctx.virtual_on.value && !ctx.isSRBRActive.value) {
            pushStatic('__dom_padding_top__', { class: 'padding-top-tr', style: ctx.paddingTopStyle.value });
        }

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

                if (canCacheRows) {
                    seenRowKeys.add(key);
                    const rowReactive = isReactive(row);
                    let entry = flashRowCache.get(key);
                    if (
                        entry &&
                        (entry.row !== row || entry.reactive !== rowReactive || entry.colsRef !== cols || entry.absIndex !== absIndex)
                    ) {
                        entry.scope.stop();
                        flashRowCache.delete(key);
                        entry = void 0;
                    }
                    // 非响应式行对象无法自动追踪原地修改；外部替换 dataSource 时按原始值校验并仅重建变化的行
                    if (entry && dataSourceChanged && !rowReactive) {
                        const values = entry.built.values;
                        const valueCols = entry.built.valueCols;
                        const valueSnapshots = entry.built.valueSnapshots;
                        let changed = false;
                        for (let v = 0; v < valueCols.length; v++) {
                            const value = row[valueCols[v].dataIndex];
                            const snapshot = valueSnapshots[v];
                            if (
                                value !== values[v] ||
                                (snapshot !== void 0 &&
                                    value !== null &&
                                    typeof value === 'object' &&
                                    stringifyCellText(value) !== snapshot)
                            ) {
                                changed = true;
                                break;
                            }
                        }
                        if (changed) {
                            entry.scope.stop();
                            flashRowCache.delete(key);
                            entry = void 0;
                        }
                    }
                    if (entry) {
                        entry.rowIndex = rowIndex;
                        // 读取行内容 computed：未变化时直接命中缓存，不重新读取该行所有单元格值
                        const built = entry.content.value;
                        const contentChanged = built !== entry.built;
                        if (contentChanged) entry.built = built;
                        let trChanged = false;
                        if (!trAttrsEqual(entry.trAttrs, trAttrs)) {
                            entry.trAttrs = trAttrs;
                            trChanged = true;
                        }
                        if (contentChanged || trChanged) {
                            entry.trDesc = { key, kind: 'data', attrs: entry.trAttrs, cells: entry.built.cells };
                        }
                        rows.push(entry.trDesc);
                    } else {
                        const scope = createFlashEffectScope!();
                        let newEntry!: FlashRowCacheEntry;
                        const content = scope.run(() =>
                            computed(() => buildFlashCells(row, newEntry.rowIndex, absIndex, cols, true)),
                        )!;
                        newEntry = {
                            row,
                            reactive: rowReactive,
                            colsRef: cols,
                            absIndex,
                            rowIndex,
                            scope,
                            content,
                            built: void 0 as any,
                            trAttrs,
                            trDesc: void 0 as any,
                        };
                        const built = content.value;
                        newEntry.built = built;
                        newEntry.trDesc = { key, kind: 'data', attrs: trAttrs, cells: built.cells };
                        flashRowCache.set(key, newEntry);
                        rows.push(newEntry.trDesc);
                    }
                } else {
                    const built = buildFlashCells(row, rowIndex, absIndex, cols, false);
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
            // 清理离开窗口的行缓存，并停止对应行内容 computed 的响应式订阅
            for (const [key, entry] of flashRowCache) {
                if (!seenRowKeys.has(key)) {
                    entry.scope.stop();
                    flashRowCache.delete(key);
                }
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
        flashStaticCache = nextStaticCache;
        return rows;
    }

    createFlashRenderer({
        tbodyRef,
        getModel: buildFlashModel,
        setTrRef: trs => {
            ctx.trRef.value = trs;
        },
        renderComponent: (container, desc) => {
            // 与模板路径一致，不注入旧插槽，让 Vue 跳过 props 未变的组件更新。
            const vnode = h(desc.type, desc.props);
            if (flashCellAppContext) vnode.appContext = flashCellAppContext as any;
            vueRender(vnode, container);
        },
        unmountComponent: container => {
            vueRender(null, container);
        },
    });

    onBeforeUnmount(() => {
        clearFlashCaches();
    });

    return { enabled, tbodyRef };
}

export const useFlashName = 'useFlash';

// 挂载特性名供 registerFeature 识别（与 useAreaSelection 相同的 @__PURE__ 约定，便于未注册时摇树）
export const useFlash: (ctx: UseFlashContext) => UseFlashResult = /* @__PURE__ */ Object.assign(useFlashImpl, {
    [MY_FN_NAME]: useFlashName,
});
