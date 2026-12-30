import { Component, ComputedRef, ConcreteComponent } from 'vue';

/** 排序方式，asc-正序，desc-倒序，null-默认顺序 */
export type Order = null | 'asc' | 'desc';

/** 主表原生滚动条、DOM 滑块或独立的原生滚动条代理。 */
export type ScrollbarMode = 'native' | 'dom' | 'native-proxy';

export type ScrollbarOptions = {
    /** 设为 false 时使用主表原生滚动条。 */
    enabled?: boolean;
    /** 配置对象不指定 mode 时使用 DOM 滑块。 */
    mode?: ScrollbarMode;
    /** DOM 模式的垂直滚动条宽度，默认 8px。 */
    width?: number;
    /** DOM 模式的水平滚动条高度，默认 8px。 */
    height?: number;
    /** DOM 模式下水平滑块的最小宽度，默认 20px。 */
    minWidth?: number;
    /** DOM 模式下垂直滑块的最小高度，默认 20px。 */
    minHeight?: number;
};

type Sorter<T> = boolean | ((data: T[], option: { order: Order; column: any }) => T[]);

export type CustomCellProps<T extends Record<string, any>> = {
    row: T;
    col: StkTableColumn<T>;
    /** row[col.dataIndex] 的值 */
    cellValue: any;
    rowIndex: number;
    colIndex: number;
    /**
     * 当前行是否展开
     * - 不展开: null
     * - 展开: 返回column配置
     */
    expanded?: PrivateRowDT['__EXP__'];
    /** if tree expanded */
    treeExpanded?: PrivateRowDT['__T_EXP__'];
    /**
     * 该行在树中的层级（根为 0）。非树形数据恒为 `0`。
     * 自定义树单元格可据此换算缩进：`width: calc(var(--tree-indent-width) * level)`。
     *
     * en: Tree level of the row (root is 0). Always `0` for non-tree data.
     * @version 1.2.7
     */
    level?: number;
    /**
     * 该行是否可展开（口径与内置一致：`children` 已存在或懒加载标记有子节点）。非树形数据恒为 `false`。
     * 叶子行应为假，此时内置展开控件位渲染占位格。
     *
     * en: Whether the row is expandable (same rule as built-in). Always `false` for non-tree data.
     * @version 1.2.7
     */
    expandable?: boolean;
    /**
     * 该行子节点是否正在懒加载。非树形数据与非懒加载模式恒为 `false`。
     *
     * en: Whether the row's children are being lazy-loaded. Always `false` for non-tree data and non-lazy modes.
     * @version 1.2.7
     */
    treeLoading?: boolean;
    /**
     * 是否按 `treeConfig.showGuide` 绘制层级引导线。仅 `tree-node` 列有值。
     *
     * en: Whether to draw level guide lines per `treeConfig.showGuide`. Only set for `tree-node` columns.
     * @version 1.2.7
     */
    showGuide?: boolean;
};

export type CustomHeaderCellProps<T extends Record<string, any>> = {
    col: StkTableColumn<T>;
    rowIndex: number;
    colIndex: number;
};

export type CustomFooterCellProps<T extends Record<string, any>> = {
    col: StkTableColumn<T>;
    row: T;
    cellValue: any;
    rowIndex: number;
    colIndex: number;
};

export type MergeCellsParam<T extends Record<string, any>> = {
    row: T;
    col: StkTableColumn<T>;
    rowIndex: number;
    colIndex: number;
};

export type MergeCellsFn<T extends Record<string, any>> = (data: MergeCellsParam<T>) => { rowspan?: number; colspan?: number } | undefined;

/**
 * 自定义渲染单元格
 *
 * `StkTableColumn.customCell` 类型直接定义 `Component<Props>` 如果 Props 属性为必选，则 通过`defineComponent` 创建的组件必须要定义所有的Prop，否则就不适配。但是在函数式组件中是正常使用的。customCell: (props) => {}。
 *
 * 如果定义 Props 所有属性均为可选时。`defineComponent` 定义的组件仅需实现个别的 Prop 即可。但是函数式组件的入参props就需要额外判断是否存在。这增加了使用成本。
 *
 * 因此这里重新组合了Component类型
 */
export type CustomCell<T extends CustomCellProps<U> | CustomHeaderCellProps<U>, U extends Record<string, any>> =
    | ConcreteComponent<T>
    | Exclude<Component<Partial<T>>, ConcreteComponent>
    | string;

/** 由 reuseCustomCell 创建的表体组件复用描述，同一槽位换行时保留组件实例。 */
export type ReusableCustomCell<T extends Record<string, any>> = {
    /** @private */
    readonly __reuseCustomCell: Exclude<CustomCell<CustomCellProps<T>, T>, string>;
};

/** 表格列配置 */
export type StkTableColumn<T extends Record<string, any>> = {
    /**
     * 列唯一键，(可选)，不传则默认取dataIndex 字段作为列唯一键。
     */
    key?: any;
    /**
     * 列类型
     * - seq 序号列
     * - expand 展开列
     * - dragRow 拖拽列(使用sktTableRef.getTableData 获取改变后的顺序)
     * - tree-node 树节点列，这一列前面有展开收起箭头
     */
    type?: 'seq' | 'expand' | 'dragRow' | 'tree-node';
    /** 取值id */
    dataIndex: keyof T & string;
    /** 表头文字 */
    title?: string;
    /** 列内容对齐方式 */
    align?: 'right' | 'left' | 'center';
    /** 表头内容对齐方式 */
    headerAlign?: 'right' | 'left' | 'center';
    /** 筛选 */
    sorter?: Sorter<T>;
    /** 列宽。横向虚拟滚动时必须设置。 */
    width?: string | number;
    /** 最小列宽。非x虚拟滚动生效。 */
    minWidth?: string | number;
    /** 最大列宽。非x虚拟滚动生效。 */
    maxWidth?: string | number;
    /**th class */
    headerClassName?: string;
    /** td class */
    className?: string;
    /** 排序字段。default: dataIndex */
    sortField?: keyof T;
    /** 排序方式。按数字/字符串 */
    sortType?: 'number' | 'string';
    /** 配置当前列的排序规则 */
    sortConfig?: Omit<SortConfig<T>, 'defaultSort'>;
    /** 固定列 */
    fixed?: 'left' | 'right' | null;
    /** 是否隐藏列 */
    hidden?: boolean;
    /**
     * 自定义 td 渲染内容。
     * 可用 reuseCustomCell(Component) 复用实例；换行时组件需根据 props 更新或重置本地状态。
     * 整格由组件渲染。树列可组合 StkTreeIndent、StkTreeFoldIcon，自绘展开控件需标记 data-stk-fold。
     * 行拖拽把手使用 StkDragHandle，或在自绘元素上设置 data-stk-drag 和 draggable="true"。
     * 修改非响应式行或列时，请同时替换变更的对象和外层数组。
     *
     * 组件prop入参:
     * @param props.row 一行的记录。
     * @param props.col 列配置
     * @param props.cellValue row[col.dataIndex] 的值
     * @param props.rowIndex 行索引
     * @param props.colIndex 列索引
     */
    customCell?: CustomCell<CustomCellProps<T>, T> | ReusableCustomCell<T>;
    /**
     * 自定义 th 渲染内容
     *
     * 组件prop入参:
     * @param props.col 列配置
     * @param props.rowIndex 行索引
     * @param props.colIndex 列索引
     */
    customHeaderCell?: CustomCell<CustomHeaderCellProps<T>, T>;
    /**
     * 自定义 tfoot td 渲染内容
     *
     * 组件prop入参:
     * @param props.row tfoot行的记录。
     * @param props.col 列配置
     * @param props.cellValue row[col.dataIndex] 的值
     * @param props.rowIndex tfoot行索引（从0开始）
     * @param props.colIndex 列索引
     */
    customFooterCell?: CustomCell<CustomFooterCellProps<T>, T>;
    /** 二级表头 */
    children?: StkTableColumn<T>[];
    /** 单元格合并 */
    mergeCells?: MergeCellsFn<T>;
};

/** private StkTableColumn type. Add some private key */
export type PrivateStkTableColumn<T extends Record<string, any>> = StkTableColumn<T> & {
    /** header rowSpan */
    __R_SP__?: number;
    /** header colSpan */
    __C_SP__?: number;
    /**
     * parent not ref
     * @private
     */
    __P__?: StkTableColumn<T> | null;
    /**
     * Save the calculated width. Used for horizontal virtual scrolling.
     * @private
     */
    __W__?: number;
    /**
     * 当前列在 tableHeaderLast 中的起始叶子索引（含）。用于多级表头横向虚拟滚动。
     * @private
     */
    __LF_S__?: number;
    /**
     * 当前列在 tableHeaderLast 中的结束叶子索引（不含）。用于多级表头横向虚拟滚动。
     * @private
     */
    __LF_E__?: number;
    /**
     * 虚拟滚动右侧 spacer 占用的列数。仅用于内部 spacer 标记列。
     * @private
     */
    __VT_C_SP__?: number;
    /**
     * Above-viewport placeholder colspan. Marks a placeholder td for rows
     * above the viewport that only need structural colspan, not real content.
     * @private
     */
    __VT_PH__?: number;
};
/** private row keys */
export type PrivateRowDT = {
    /**
     * Only expanded row will add this key
     *
     * If user define the `__R_K__` in table data, this value will be used as the row key
     * @private
     */
    __R_K__?: string;
    /**
     * if row expanded
     * @private
     */
    __EXP__?: StkTableColumn<any>;
    /**
     * if tree node row expanded
     * @private
     */
    __T_EXP__?: boolean;
    /**
     * tree parent key
     * @private
     */
    __T_P_K__?: UniqKey;
    /**
     * tree level
     * @private
     */
    __T_LV__?: number;
    /**
     * 树形懒加载：该节点子节点是否正在加载中（由组件注入，对外不可见）
     * en: tree lazy load: whether the children of this node are loading (injected by component, not for external use)
     * @private
     */
    __T_LOADING__?: boolean;
    /**
     * 树形懒加载：该节点子节点是否已成功加载（由组件注入，对外不可见；置 true 后再次展开不重复请求）
     * en: tree lazy load: whether the children have been loaded (injected by component; no re-request when true)
     * @private
     */
    __T_LOADED__?: boolean;
    /** expanded row */
    __EXP_R__?: any;
    /** expanded col */
    __EXP_C__?: StkTableColumn<any>;
    children?: any[];
};

export type SortOption<T extends Record<string, any>> = Pick<StkTableColumn<T>, 'sorter' | 'dataIndex' | 'sortField' | 'sortType'>;

/**
 * 单列排序状态
 */
export type SortState<T extends Record<string, any>> = Pick<StkTableColumn<T>, 'key' | 'dataIndex' | 'sortField' | 'sortType'> & {
    order: Order;
};

export type UniqKey = string | number;
export type UniqKeyFun = (param: any) => UniqKey;
export type UniqKeyProp = UniqKey | UniqKeyFun;

/**
 * 默认排序配置
 */
export type DefaultSortConfig<T extends Record<string, any>> = {
    /**
     * colKey
     *
     * if set `props.colKey`
     *
     * default: StkTableColumn<T>['dataIndex']
     */
    key?: StkTableColumn<T>['key'];
    dataIndex: StkTableColumn<T>['dataIndex'];
    order: Order;
    sortField?: StkTableColumn<T>['sortField'];
    sortType?: StkTableColumn<T>['sortType'];
    sorter?: StkTableColumn<T>['sorter'];
    /**
     * whether to disable trigger`sort-change` event. default: false
     */
    silent?: boolean;
};

export type SortConfig<T extends Record<string, any>> = {
    /**
     * TODO: Sort icon display strategy
     * - only-sort[default]: Only show sort icon in sorted column
     * - always
     * - none
     */
    // showIcon?: "always" | 'only-sort' | 'none';
    /**
     * 1. trigger when init
     * 2. trigger when sort direction is null
     */
    defaultSort?: DefaultSortConfig<T>;
    /** empty value always sort to bottom */
    emptyToBottom?: boolean;
    /**
     * string sort if use `String.prototype.localCompare`
     * default: false
     */
    stringLocaleCompare?: boolean;
    /**
     * whether to sort children when sort current column. default: false
     */
    sortChildren?: boolean;
    /**
     * 是否启用多列排序
     * - false (default): 单列排序，点击新列会取消之前列的排序
     * - true: 多列排序，支持同时按多列排序，通过点击顺序决定优先级
     */
    multiSort?: boolean;
    /**
     * 多列排序时的最大列数限制
     * default: 3
     */
    multiSortLimit?: number;
};

/** th td type */
export const TagType = {
    TH: 0,
    TD: 1,
    /** tfoot */
    TF: 2,
} as const;

export type TagType = (typeof TagType)[keyof typeof TagType];

export type HighlightConfig = {
    /** Duration of the highlight in seconds */
    duration?: number;
    /** Frame rate of the highlight */
    fps?: number;
};

/**
 * Configuration options for the sequence column.
 */
export type SeqConfig = {
    /** The initial subscript of the sequence number column is used to adapt the paging. */
    startIndex?: number;
};

/** Configuration options for the expand column  */
export type ExpandConfig = {
    /**
     * worked in virtual mode
     * 展开行的行高，支持动态修改（修改后行高累计与虚拟滚动会一同重算）
     */
    height?: number;
};

/** drag row config */
export type DragRowConfig = {
    mode?: 'none' | 'insert' | 'swap';
    // disabled?: (row: T, rowIndex: number) => boolean;
};

export type TreeConfig<T extends Record<string, any> = any> = {
    // childrenField?: string;
    defaultExpandAll?: boolean;
    defaultExpandKeys?: UniqKey[];
    defaultExpandLevel?: number;
    /**
     * 是否开启子节点懒加载。开启后展开“标记有子节点但尚未加载”的行时调用 `loadMethod` 拉取子节点。
     * 默认 `false`，关闭时既有“数据自带完整 children”的树形行为保持不变。
     * 注意：`lazy` 为真时 `defaultExpandAll` / `defaultExpandLevel` / `setTreeExpand(..., { all: true } / { level })`
     * 遇到未加载分支即停止展开，不会隐式发起链式加载。
     *
     * en: Enable lazy load of tree children. When enabled, expanding a row which is marked has children but not yet
     * loaded will call `loadMethod`. Default `false`; legacy full-children tree behavior is unchanged when disabled.
     * @version 1.2.7
     */
    lazy?: boolean;
    /**
     * 懒加载取数函数，返回 resolve 为子行数组的 Promise。resolve 后组件将结果挂到该行 `children` 并并入展平数据。
     * 仅在 `lazy` 为真时生效；失败（reject）则该行保持折叠且可重试。
     *
     * en: Lazy load function returning a Promise which resolves to child rows. Only works when `lazy` is true.
     * @version 1.2.7
     */
    loadMethod?: (row: T, col: StkTableColumn<T>) => Promise<T[]>;
    /**
     * 懒加载模式下判定“行是否有子节点”的数据字段名，默认 `'hasChildren'`。
     * 行 `children` 已存在或该字段为真时显示展开箭头，两者皆无视为叶子节点。
     *
     * en: Field name which marks a row has children in lazy mode. Default `'hasChildren'`.
     * @version 1.2.7
     */
    hasChildField?: string;
    /**
     * 懒加载 `loadMethod` 失败（Promise reject）时的回调。组件会中止该次展开、清除加载态，该行下次展开可重试。
     *
     * en: Callback when `loadMethod` rejects. The expand is aborted and the row can be retried on next expand.
     * @version 1.2.7
     */
    onLoadError?: (error: unknown, row: T, col: StkTableColumn<T>) => void;
    /**
     * 是否在 `tree-node` 列的缩进区域按层级绘制竖向引导线，帮助识别行所属层级。
     * 默认 `false`；关闭时 tree-node 单元格保持既有纯缩进（padding-left）行为，不渲染任何引导线。
     * 只覆盖祖先格（0..level-1）：行自身的控件格（箭头 / 占位格）一律不画线，故第 0 层无引导线。引导线为“每层级一根贯穿竖线”风格（非精确的 last-child 截断/T 型连接线），
     * 颜色/线宽可通过 CSS 变量 `--tree-guide-color` / `--tree-guide-width` 覆盖；
     * 虚线通过 `--tree-guide-mask` 覆盖（默认 `none` 即实线，设为纵向 repeating 渐变取交集，如
     * `repeating-linear-gradient(to bottom, #000 0 4px, transparent 4px 8px)`）。
     *
     * en: Draw vertical indent guide lines per level in the `tree-node` column. Default `false`; when disabled the
     * cell keeps its legacy padding-only indentation with no guide lines. Expandable rows draw ancestor slots
     * (0..level-1) only: a row never draws a line through its own control slot (arrow / placeholder), so level 0
     * has no guide line. Style via `--tree-guide-color` /
     * `--tree-guide-width` CSS variables; dashed lines via `--tree-guide-mask` (default `none` = solid; set a
     * vertical repeating gradient to intersect, e.g. `repeating-linear-gradient(to bottom, #000 0 4px, transparent 4px 8px)`).
     * @version 1.2.7
     */
    showGuide?: boolean;
};

/**
 * 表格过渡动画配置。重排、展开与列宽调整使用 Web Animations API（FLIP 位移），
 * 主题切换由 CSS 完成（`@property` 注册颜色变量 + transition）。
 * - 各开关默认开启（`viewTransition` 默认为 `true`，`colResize` 除外）；浏览器不支持或系统开启「减少动态效果」时自动降级为无动画。
 * - 主题过渡的时长与缓动通过 CSS 变量 `--stk-theme-duration` / `--stk-theme-easing` 调整，`duration` / `easing` 只作用于 FLIP。
 * @version 1.3.0
 */
export type ViewTransitionConfig = {
    /**
     * 表头拖动交换列时的过渡动画
     * @default true
     */
    colOrderChange?: boolean;
    /**
     * 拖动交换行时的过渡动画
     * @default true
     */
    rowOrderChange?: boolean;
    /**
     * 行展开/收起、树形节点开合时的过渡动画
     * @default true
     */
    rowExpand?: boolean;
    /**
     * 列宽调整松手后，被推移的列滑向新位置。默认关闭，需显式开启
     * @default false
     */
    colResize?: boolean;
    /**
     * props.theme 切换时的过渡动画（CSS 实现）
     * @default true
     */
    theme?: boolean;
    /**
     * 过渡动画时长，单位 ms。非正数或非有限数禁用动画
     * @default 250
     */
    duration?: number;
    /**
     * 动画缓动曲线（CSS timing function）。作用于 FLIP 位移
     * @default 'cubic-bezier(0.2, 0, 0.2, 1)'
     * @version 1.3.0
     */
    easing?: string;
};

/**
 * 表格过渡动画属性。默认 `true`（`colOrderChange` / `rowOrderChange` / `rowExpand` / `theme` 全开，`colResize` 关闭）；
 * 传 `false` 关闭全部；传入配置对象时为白名单，只有显式为 `true` 的项会播放。
 * @see ViewTransitionConfig
 */
export type ViewTransitionProps = { viewTransition?: boolean | ViewTransitionConfig };

/** FLIP 位移动画可开关的动画类型 @private */
export type FlipKind = 'colOrderChange' | 'rowOrderChange' | 'rowExpand' | 'colResize';

/**
 * 以 FLIP 位移执行一次状态变更的内部函数类型。mutate 需为同步函数（变更前测量、变更后动画）。
 * 关闭/不支持环境时退化为直接调用 mutate。
 * draggedItem 记录被拖动行或列及其移动方向，用于跨虚拟窗口入场。
 * @private
 */
export type FlipRunner = (kind: FlipKind, mutate: () => void, draggedItem?: { key: string; direction: -1 | 1 }) => void;

/** header drag config */
export type HeaderDragConfig<DT extends Record<string, any> = any> = {
    /**
     * col switch mode
     * - none
     * - insert - (default)
     * - swap
     */
    mode?: 'none' | 'insert' | 'swap';
    /** disabled drag col */
    disabled?: (col: StkTableColumn<DT>) => boolean;
};

export type AutoRowHeightConfig<DT> = {
    /** Estimated row height */
    expectedHeight?: number | ((row: DT) => number);
};

export type ColResizableConfig<DT extends Record<string, any>> = {
    disabled: (col: StkTableColumn<DT>) => boolean;
};

export type RowKeyGen = (row: any) => UniqKey;

export type ColKeyGen = ComputedRef<(col: StkTableColumn<any>) => UniqKey>;

export type CellKeyGen = (row: any, col: StkTableColumn<any>) => string;

export type RowActiveOption<DT> = {
    enabled?: boolean;
    /** disabled row active */
    disabled?: (row: DT) => boolean;
    /** current row again click can revoke active */
    revokable?: boolean;
};

/** 单元格选区范围 */
export type AreaSelectionRange = {
    index: {
        /** column index range @deprecated */
        x: [number, number];
        /** row index range @deprecated */
        y: [number, number];
        /** start point index*/
        begin: { row: number; col: number };
        /** end point index */
        end: { row: number; col: number };
    };
};

/** 单元格选区配置 */
export type AreaSelectionConfig<T extends Record<string, any> = any> = {
    /** default: true */
    enabled?: boolean;
    /**
     * 复制时的单元格文本格式化回调。
     * 如果你使用了 customCell 自定义渲染，应该提供此回调以确保复制内容与展示内容一致。
     * @param row 行数据
     * @param col 列配置
     * @param rawValue row[col.dataIndex] 的原始值
     * @returns 复制到剪贴板的文本
     */
    formatCellForClipboard?: (row: T, col: StkTableColumn<T>, rawValue: any) => string;
    /**
     * 是否启用键盘控制选区移动。
     * 启用后，方向键/Tab/Shift+Tab 可控制选区移动，类似 Excel 行为。
     * 启用此功能后，原有的键盘滚动行为将失效。
     * @default false
     */
    keyboard?: boolean;
    /**
     * 是否启用 Ctrl 多选功能。
     * 启用后，按住 Ctrl/Cmd 键点击可以选择多个不连续的区域。
     * @default true
     */
    ctrl?: boolean;
    /**
     * 是否启用 Shift 扩选功能。
     * 启用后，按住 Shift 键点击可以从锚点扩展到当前位置。
     * @default true
     */
    shift?: boolean;
    /**
     * 高亮配置
     */
    highlight?: {
        /**
         * 是否启用单元格高亮与选中边框。
         * @default true
         */
        cell?: boolean;
        /**
         * 是否启用行高亮（单元格跨越的整行都会高亮）。
         * @default false
         */
        row?: boolean;
    };
};

/** 获取选中的单元格信息 */
export type AreaSelectionSetterRange<DT extends Record<string, any>> = {
    begin: { row: number | DT; col?: number | StkTableColumn<DT> };
    end?: { row: number | DT; col?: number | StkTableColumn<DT> };
};

export type AreaSelectionSetterOption = {
    silent?: boolean;
    scrollToView?: boolean;
};

/** 实验性功能配置 */
export type ExperimentalConfig = {
    /** use transform to simulate scroll */
    scrollY?: boolean;
};

/** 表格底部配置 */
export type FooterConfig = {
    /**
     * 表格底部吸附位置
     * - bottom: 吸附在表格底部（默认）
     * - top: 吸附在表格顶部
     */
    position?: 'bottom' | 'top';
};

/**
 * scrollTo options 重载中单个滚动轴的定位目标。
 * 最终坐标 = `index` 或 `key` 解析出的基准偏移 + `px` 附加偏移。
 */
export interface ScrollAxisTarget {
    /**
     * 目标索引（0 起始）
     * - `top` 轴：当前展示顺序（排序/筛选/树展开后）的行索引
     * - `left` 轴：叶子列（最深层表头列）索引
     * 与 `key` 同时给出时 `index` 优先
     */
    index?: number;
    /**
     * 目标键值
     * - `top` 轴：`props.rowKey` 对应的行键值
     * - `left` 轴：列的 `dataIndex`
     */
    key?: string | number;
    /** 在基准偏移之上叠加的像素偏移，可为负值。仅传 `px` 时基准为 0 */
    px?: number;
}

/** scrollTo 实例方法 options 重载的参数 */
export interface ScrollToOptions {
    /** 纵向目标：像素坐标或行定位目标。省略表示不改变纵向位置 */
    top?: number | ScrollAxisTarget;
    /** 横向目标：像素坐标或列定位目标。省略表示不改变横向位置 */
    left?: number | ScrollAxisTarget;
    /** 滚动行为，同原生 ScrollToOptions.behavior，默认 'auto'（立即跳转） */
    behavior?: ScrollBehavior;
}

/**
 * scrollTo 实例方法的函数签名（数字重载 + options 重载）。
 * - 数字重载中 `null` 表示不改变对应轴，省略默认 0
 * - options 重载中省略的轴表示不改变位置
 */
export interface ScrollToFn {
    (top?: number | null, left?: number | null): void;
    (options: ScrollToOptions): void;
}
