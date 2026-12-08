/**
 * stk-table-vue Web Component 产物（`stk-table-vue/web-component`）的类型声明。
 *
 * 本文件为**手写**并入库，不是构建生成物（`vite.config.wc.ts` 因此关闭了 `emptyOutDir`）。
 * 依据 openspec design.md D5：`defineCustomElement` 的包装类型推断不可靠，故手写。
 *
 * 语义要点（均为 M0 浏览器实测结论）：
 * - 标量 props 可用 kebab-case attribute 设置，复杂值（数组/对象/函数）只能用 camelCase property 赋值；
 * - property 赋标量值会被 Vue CE 运行时回写为 attribute，数组/对象值不回写；
 * - Vue 的 emit 参数按**顺序打包成数组**放在 `event.detail`，即 `detail[0]` 对应 emit 的第 1 个参数；
 * - CustomEvent 为 `bubbles: false` / `composed: false`，监听必须绑在元素自身；
 * - `defineExpose` 的方法与状态由运行时直接代理到元素上，ref 已解包（`sortCol` 读到的是值而非 ComputedRef）。
 */
import type {
    AreaSelectionRange,
    AreaSelectionSetterOption,
    AreaSelectionSetterRange,
    AreaSelectionConfig,
    AutoRowHeightConfig,
    ColResizableConfig,
    DragRowConfig,
    ExperimentalConfig,
    ExpandConfig,
    FooterConfig,
    HeaderDragConfig,
    HighlightConfig,
    Order,
    RowActiveOption,
    ScrollToOptions,
    SeqConfig,
    SortConfig,
    SortState,
    StkTableColumn,
    TreeConfig,
    UniqKey,
    UniqKeyProp,
} from '../lib/src/StkTable/types/index';
import type { HighlightDimCellOption, HighlightDimRowOption } from '../lib/src/StkTable/types/highlightDimOptions';
import type { ScrollbarOptions } from '../lib/src/StkTable/useScrollbar';
import type { FilterStatus } from '../lib/src/StkTable/custom-cells/FilterCell/types';

/**
 * 表格过渡动画配置。
 *
 * 与 `StkTable` 的 `ViewTransitionConfig` 结构一致，此处**内联而非引用**：
 * 已发布的 `lib/` 产物按版本滞后生成，引用 `ViewTransitionConfig` 会让本声明文件在
 * 未重新构建 `lib/` 的发布物上直接解析失败。注意 WC 形态下 `theme` 开关不生效
 * （View Transitions 的伪元素树无法作用于 shadow root 内的元素），其余三个开关可用。
 */
export interface StkViewTransitionConfig {
    /** 表头拖动交换列时的位移动画。@default false */
    colOrderChange?: boolean;
    /** 拖动交换行时的位移动画。@default false */
    rowOrderChange?: boolean;
    /** 行展开/收起、树形节点开合的动画。@default false */
    rowExpand?: boolean;
    /**
     * 主题切换过渡。
     * Vue 形态下走 CSS `@property` + transition；WC 形态下**默认无效**（shadow 内 @property 不注册），
     * 调用 `enableThemeTransition()` 把注册补到文档级后即可生效。
     * @default false
     */
    theme?: boolean;
    /** 动画时长，单位 ms；非正数禁用。@default 250 */
    duration?: number;
    /** CSS 缓动曲线。@default 'cubic-bezier(0.2, 0, 0.2, 1)' */
    easing?: string;
}

/** 数据行类型。泛型版本见 `StkTableElementLike` */
type AnyRow = Record<string, any>;

/** 带类型的数据行（用于 `setRowExpand` 等接受行对象的入参） */
type RowWithExpandFlag = AnyRow & { __EXP__?: boolean };

/** 排序列信息（`getSortColumns` 返回值） */
type SortColumnInfo = { colKey: string; order: Order };

/**
 * 事件名 → `event.detail`（Vue emit 参数数组，顺序与 Vue 版一致）。
 *
 * 例：`sort-change` 在 Vue 版为 `emit('sort-change', col, order, data, sortConfig)`，
 * 则 WC 版 `event.detail` 为 `[col, order, data, sortConfig]`。
 */
export interface StkTableEventDetails<DT extends AnyRow = AnyRow> {
    'sort-change': [StkTableColumn<DT> | null, Order, DT[], SortConfig<DT>];
    'row-click': [MouseEvent, DT, { rowIndex: number }];
    'row-dblclick': [MouseEvent, DT, { rowIndex: number }];
    'row-menu': [MouseEvent, DT, { rowIndex: number }];
    'current-change': [MouseEvent | null, DT | undefined, { select: boolean }];
    'cell-click': [MouseEvent, DT, StkTableColumn<DT>, { rowIndex: number }];
    'cell-selected': [MouseEvent | null, { select: boolean; row: DT | undefined; col: StkTableColumn<DT> | null }];
    'cell-mousedown': [MouseEvent, DT, StkTableColumn<DT>, { rowIndex: number }];
    'cell-mouseenter': [MouseEvent, DT, StkTableColumn<DT>];
    'cell-mouseleave': [MouseEvent, DT, StkTableColumn<DT>];
    'cell-mouseover': [MouseEvent, DT, StkTableColumn<DT>];
    'header-cell-click': [MouseEvent, StkTableColumn<DT>];
    'header-row-menu': [MouseEvent];
    'col-order-change': [string, string];
    'col-resize': [StkTableColumn<DT>];
    'th-drag-start': [string];
    'th-drop': [string];
    'row-order-change': [string, string];
    'toggle-row-expand': [{ expanded: boolean; row: DT; col: StkTableColumn<DT> }];
    'toggle-tree-expand': [{ expanded: boolean; row: DT; col: StkTableColumn<DT> }];
    'area-selection-change': [AreaSelectionRange[]];
    'filter-change': [Record<UniqKey, FilterStatus>];
    /** 虚拟滚动视口变化。Vue 版事件名 `scroll` 与原生事件重名，WC 版为 `stk-scroll` */
    'stk-scroll': [Event, { startIndex: number; endIndex: number }];
    /** Vue 版事件名 `scroll-x`，WC 版为 `stk-scroll-x` */
    'stk-scroll-x': [Event];
}

/** 携带 detail 的表格事件 */
export type StkTableCustomEvent<D> = CustomEvent<D>;

/** props 的读写面（与 Vue 版 props 同名） */
export interface StkTablePropsLike<DT extends AnyRow = AnyRow> {
    width: string;
    /** @deprecated */
    minWidth: string;
    /** @deprecated */
    maxWidth: string;
    stripe: boolean;
    fixedMode: boolean;
    headless: boolean;
    theme: 'light' | 'dark';
    rowHeight: number;
    autoRowHeight: boolean | AutoRowHeightConfig<DT>;
    rowHover: boolean;
    rowActive: boolean | RowActiveOption<DT>;
    /** @deprecated */
    rowCurrentRevokable: boolean;
    headerRowHeight: number | string;
    footerRowHeight: number | string;
    virtual: boolean;
    virtualX: boolean;
    columns: StkTableColumn<DT>[];
    dataSource: DT[];
    rowKey: UniqKeyProp;
    colKey: UniqKeyProp;
    emptyCellText: string | ((option: { row: DT; col: StkTableColumn<DT> }) => string);
    noDataFull: boolean;
    showNoData: boolean;
    sortRemote: boolean;
    showHeaderOverflow: boolean;
    showOverflow: boolean;
    showTrHoverClass: boolean;
    cellHover: boolean;
    cellActive: boolean;
    selectedCellRevokable: boolean;
    areaSelection: boolean | AreaSelectionConfig;
    headerDrag: boolean | HeaderDragConfig<DT>;
    rowClassName: (row: DT, i: number) => string | undefined;
    colResizable: boolean | ColResizableConfig<DT>;
    colMinWidth: number;
    bordered: boolean | 'h' | 'v' | 'body-v' | 'body-h';
    autoResize: boolean | (() => void);
    fixedColShadow: boolean;
    optimizeVue2Scroll: boolean;
    sortConfig: SortConfig<DT>;
    hideHeaderTitle: boolean | string[];
    highlightConfig: HighlightConfig;
    seqConfig: SeqConfig;
    expandConfig: ExpandConfig;
    dragRowConfig: DragRowConfig;
    treeConfig: TreeConfig;
    viewTransition: boolean | StkViewTransitionConfig;
    cellFixedMode: 'sticky' | 'relative';
    smoothScroll: boolean;
    scrollRowByRow: boolean | 'scrollbar';
    scrollbar: boolean | ScrollbarOptions;
    experimental: ExperimentalConfig;
    footerData: DT[];
    footerConfig: FooterConfig;
}

/** `defineExpose` 代理到元素上的方法与状态（ref 已解包） */
export interface StkTableMethodsLike<DT extends AnyRow = AnyRow> {
    /** 重新计算虚拟列表宽高 */
    initVirtualScroll(height?: number | null): void;
    /** 重新计算虚拟列表宽度 */
    initVirtualScrollX(): void;
    /** 重新计算虚拟列表高度 */
    initVirtualScrollY(height?: number | null): void;
    /** 清空单元格合并缓存 */
    clearMergeCellsCache(): void;
    /** 设置当前行（rowActive） */
    setCurrentRow(rowKeyOrRow?: UniqKey | DT | null, option?: { silent?: boolean; revoke?: boolean }): void;
    /** 设置选中单元格（cellActive） */
    setSelectedCell(row?: DT, col?: StkTableColumn<DT> | null, option?: { silent?: boolean; revoke?: boolean }): void;
    /** 单元格高亮淡出动画 */
    setHighlightDimCell(rowKeyValue: UniqKey, colKeyValue: string, option?: HighlightDimCellOption): void;
    /** 行高亮淡出动画 */
    setHighlightDimRow(rowKeyValues: UniqKey[], option?: HighlightDimRowOption): void;
    /** 当前排序列的 colKey（只读语义，请勿直接赋值） */
    readonly sortCol: UniqKey | undefined;
    /** 多列排序状态 */
    readonly sortStates: SortState<DT>[];
    /** 获取参与排序的列 */
    getSortColumns(): SortColumnInfo[];
    /** 设置排序 */
    setSorter(colKey: string, order: Order, option?: { silent?: boolean }): void;
    /** 重置排序 */
    resetSorter(): void;
    /** 滚动到指定位置 */
    scrollTo(top?: number | null, left?: number | null): void;
    scrollTo(options: ScrollToOptions): void;
    /** 获取表格数据 */
    getTableData(): DT[];
    /** 行索引 */
    getRowIndex(row: DT): number;
    /** 列索引 */
    getColumnIndex(column: StkTableColumn<DT>): number;
    /** 设置展开行（expand 列） */
    setRowExpand(rowKeyOrRow: UniqKey | RowWithExpandFlag, expand?: boolean | null, data?: { col?: StkTableColumn<DT>; silent?: boolean }): void;
    /** 设置行高（autoRowHeight） */
    setAutoHeight(rowKey: UniqKey, height?: number | null): void;
    /** 清除所有自适应行高缓存 */
    clearAllAutoHeight(): void;
    /** 设置树节点展开（懒加载时为 async） */
    setTreeExpand(
        row: UniqKey | DT | (UniqKey | DT)[],
        option?: { expand?: boolean; all?: boolean; level?: number; parents?: boolean },
    ): void | Promise<void>;
    /** 强制重载树节点子节点（treeConfig.lazy） */
    reloadTreeNode(rowKeyOrRow: UniqKey | DT): Promise<void>;
    /** 获取区域选取结果 */
    getSelectedArea(): { rows: DT[]; cols: StkTableColumn<DT>[]; ranges: AreaSelectionRange[] };
    /** 设置区域选取 */
    setAreaSelection(ranges?: AreaSelectionSetterRange<DT>, option?: AreaSelectionSetterOption): AreaSelectionRange[];
    /** 清空区域选取 */
    clearSelectedArea(): void;
    /** 复制区域选取内容为 TSV 文本 */
    copySelectedArea(): string;
    /** 设置筛选状态（FilterCell） */
    setFilter(status: Record<UniqKey, FilterStatus> | null, option?: { silent?: boolean }): void;
}

type StkTableEventApi<DT extends AnyRow> = {
    addEventListener<K extends keyof StkTableEventDetails<DT>>(
        type: K,
        listener: (evt: StkTableCustomEvent<StkTableEventDetails<DT>[K]>) => void,
        options?: boolean | AddEventListenerOptions,
    ): void;
    removeEventListener<K extends keyof StkTableEventDetails<DT>>(
        type: K,
        listener: (evt: StkTableCustomEvent<StkTableEventDetails<DT>[K]>) => void,
        options?: boolean | EventListenerOptions,
    ): void;
};

/** 泛型形态：自定义行类型时使用 `document.createElement('stk-table') as StkTableElementLike<MyRow>` */
/**
 * 交集顺序有意义：TS 对交叉类型的同名成员按声明顺序生成重载并取首个匹配的签名。
 * 若 `HTMLElement` 排在前面，DOM 自带的 `scrollTo(options: ScrollToOptions)`（number 型 top/left）
 * 与 `addEventListener(type: string, ...)` 会先命中，导致本库的重载与具名事件 detail 类型失效。
 */
export type StkTableElementLike<DT extends AnyRow = AnyRow> = StkTableEventApi<DT> & StkTableMethodsLike<DT> & StkTablePropsLike<DT> & HTMLElement;

/** `<stk-table>` 元素 */
export type StkTableElement = StkTableElementLike<AnyRow>;

declare global {
    interface HTMLElementTagNameMap {
        'stk-table': StkTableElement;
    }
}

/** `defineCustomElement` 产出的基础自定义元素类 */
export declare const StkTableCE: CustomElementConstructor;

/** 实际注册的元素类（承担作用域插槽防护与事件改名） */
export declare const StkTableElement: new () => StkTableElement;

/** 默认标签名 */
export declare const DEFAULT_TAG = 'stk-table';

/**
 * 注册自定义元素；模块加载时已按默认名自动调用一次。
 *
 * 幂等：同一份产物重复加载静默跳过。若标签名已被**其它构建**占用（页面同时引入两个版本），
 * 本次不生效并输出一条告警——不会抛错，也不会影响已挂载元素。
 * 传入其它含连字符的名字可与已存在的版本并行注册（类型增强只覆盖默认名，别名需自行断言）。
 *
 * @returns 该标签当前实际对应的元素类
 */
export declare function defineStkTable(tag?: string): CustomElementConstructor;

/**
 * 让主题切换动画在 Shadow DOM 下生效（默认不调用 = 主题切换硬切）。
 *
 * 原因：`@property` 的注册作用域是样式表所在的 tree scope，产物把样式注入 shadow root，
 * 其中的 `@property` 在 Chrome 下不会生效；而主题过渡依赖已注册的自定义属性才可插值。
 * 本函数把组件样式里的 `@property` 块补注入文档级。
 *
 * 代价（因此默认关闭）：注册作用于整个文档，而本库属性名不带前缀
 * （`--border-color`、`--td-bgc` …），注册后它们在全页面被固定为 `<color>` 类型并带上
 * `initial-value`；若宿主页面把同名变量用作非颜色值会静默失效。
 * 仅在你接受这一全局影响时调用。幂等。
 */
export declare function enableThemeTransition(): boolean;

export default StkTableElement;
