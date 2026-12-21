import { computed, ComputedRef, Ref, ShallowRef, shallowRef } from 'vue';
import { StkTableColumn, UniqKey } from './types';
import { VirtualScrollXStore } from './useVirtualScroll';
import { getCalculatedColWidth } from './utils/constRefUtils';

/** 无固定列时固定列 class 映射的稳定空 Map，所有 useFixedCol 实例共享同一引用。
 *  当列配置中不存在任何 fixed 列时，fixedColClassMap 返回此常量，从而避免将
 *  fixedShadowCols/fixedCols 加入响应式依赖，防止每次横向滚动帧都重算该 computed。 */
const FIXED_COL_EMPTY_CLASS_MAP = new Map<UniqKey, string>();

/** 无固定列时共享的空列数组，避免每次 reset 分配新数组 */
const EMPTY_FIXED_COLS: StkTableColumn<any>[] = [];

/** 仅在固定列状态变化时通知渲染，按列对象比较以识别列配置替换。 */
function updateFixedColumns<T>(target: ShallowRef<T[]>, columns: T[]) {
    const previous = target.value;
    if (previous.length !== columns.length || columns.some((col, index) => col !== previous[index])) {
        target.value = columns;
    }
}

/**
 * 固定列处理
 * @returns
 */
export function useFixedCol<DT extends Record<string, any>>(
    props: any,
    colKeyGen: ComputedRef<(col: StkTableColumn<DT>) => UniqKey>,
    getFixedColPosition: ComputedRef<(col: StkTableColumn<DT>) => number>,
    tableHeaders: ShallowRef<StkTableColumn<DT>[][]>,
    tableHeadersForCalc: ShallowRef<StkTableColumn<DT>[][]>,
    tableContainerRef: Ref<HTMLDivElement | undefined>,
) {
    /** 保存需要出现阴影的列 */
    const fixedShadowCols = shallowRef<StkTableColumn<DT>[]>([]);

    /** 正在被固定的列 */
    const fixedCols = shallowRef<StkTableColumn<DT>[]>([]);

    /**
     * 需要自行绘制左边框的右固定列。
     * 单元格的左边框由左侧相邻单元格的 border-right 提供，右固定列吸附遮挡内容后两者不再相邻，因此需要自行绘制。
     */
    const fixedBorderLeftCols = shallowRef<StkTableColumn<DT>[]>([]);

    /** 列配置中是否存在任意 fixed 列（只依赖表头配置，跨横向滚动帧稳定） */
    const hasFixedColumn = computed(() => {
        const headers = tableHeaders.value;
        for (let i = 0, len = headers.length; i < len; i++) {
            const cols = headers[i];
            for (let j = 0, colLen = cols.length; j < colLen; j++) {
                if (cols[j].fixed) return true;
            }
        }
        return false;
    });

    /** 固定列的class */
    const fixedColClassMap = computed(() => {
        const headers = tableHeaders.value;

        // 快速路径：列配置中无任何 fixed 列时，返回模块级稳定空 Map。
        // 此时不读取 fixedShadowCols/fixedCols/fixedBorderLeftCols，Vue 不会将其加入依赖，
        // 避免无固定列表格的横向滚动帧因 fixedShadowCols 刷新而重算此 computed。
        if (!hasFixedColumn.value) return FIXED_COL_EMPTY_CLASS_MAP;

        const colMap = new Map();
        const fixedShadowColsValue = fixedShadowCols.value;
        const fixedColsValue = fixedCols.value;
        const fixedBorderLeftColsValue = fixedBorderLeftCols.value;
        const colKeyFn = colKeyGen.value;
        const fixedColShadow = props.fixedColShadow;

        for (let i = 0, len = headers.length; i < len; i++) {
            const cols = headers[i];
            for (let j = 0, colLen = cols.length; j < colLen; j++) {
                const col = cols[j];
                const fixed = col.fixed;
                const showShadow = fixed && fixedColShadow && fixedShadowColsValue.includes(col);
                const classList = [];

                if (fixedColsValue.includes(col)) {
                    // 表示该列正在被固定
                    classList.push('fixed-cell--active');
                }
                if (fixed) {
                    classList.push('fixed-cell');
                    classList.push('fixed-cell--' + fixed);
                }
                if (showShadow) {
                    classList.push('fixed-cell--shadow');
                }
                if (fixed === 'right' && fixedBorderLeftColsValue.includes(col)) {
                    classList.push('fixed-cell--border-left');
                }
                colMap.set(colKeyFn(col), classList.join(' '));
            }
        }
        return colMap;
    });

    /**
     * 返回所有父元素，包括自己
     * @param col
     * @param type 1-shadow（阴影） 2-active(被固定的列)
     *
     */
    // function getColAndParentCols(col: StkTableColumn<DT> | null, type: 1 | 2 = 1) {
    //     if (!col) return [];
    //     const colsTemp: StkTableColumn<DT>[] = [];
    //     let node: any = { __PARENT__: col };
    //     while ((node = node.__PARENT__)) {
    //         if (type === 1 && node.fixed) {
    //             // shadow
    //             colsTemp.push(node);
    //         }
    //         if (type === 2) {
    //             // active
    //             colsTemp.push(node);
    //         }
    //     }
    //     return colsTemp;
    // }

    /** 滚动条变化时，更新需要展示阴影的列 */
    function updateFixedShadow(virtualScrollX?: Ref<VirtualScrollXStore>) {
        // 无固定列：无需关心横向滚动位置，清空一次残留状态后直接返回，
        // 避免每个横向滚动帧遍历全表头、分配临时数组并给响应式 ref 赋新引用。
        if (!hasFixedColumn.value) {
            updateFixedColumns(fixedShadowCols, EMPTY_FIXED_COLS);
            updateFixedColumns(fixedBorderLeftCols, EMPTY_FIXED_COLS);
            updateFixedColumns(fixedCols, EMPTY_FIXED_COLS);
            return;
        }
        const fixedColsTemp: StkTableColumn<DT>[] = [];
        const getFixedColPositionValue = getFixedColPosition.value;
        let clientWidth, scrollLeft;

        if (virtualScrollX?.value) {
            const { containerWidth: cw, scrollLeft: sl } = virtualScrollX.value;
            clientWidth = cw;
            scrollLeft = sl;
        } else {
            const { clientWidth: cw, scrollLeft: sl } = tableContainerRef.value as HTMLDivElement;
            clientWidth = cw;
            scrollLeft = sl;
        }

        /*******
         * 根据横向滚动位置，计算出哪个列需要展示阴影
         *****/
        /** 左侧需要展示阴影的列 */
        const leftShadowCol: StkTableColumn<DT>[] = [];
        /** 右侧展示阴影的列 */
        const rightShadowCol: StkTableColumn<DT>[] = [];
        const len = tableHeadersForCalc.value.length;
        for (let level = 0; level < len; level++) {
            const row = tableHeadersForCalc.value[level];
            /**
             * 左侧第n个fixed:left 计算要加上前面所有left 的列宽。
             */
            let left = 0;
            for (let i = 0, rowLen = row.length; i < rowLen; i++) {
                const col = row[i];
                const position = getFixedColPositionValue(col);
                const isFixedLeft = col.fixed === 'left';
                const isFixedRight = col.fixed === 'right';

                if (isFixedLeft && position + scrollLeft > left) {
                    fixedColsTemp.push(col);
                    leftShadowCol[level] = col;
                }

                left += getCalculatedColWidth(col);

                if (isFixedRight) {
                    /**
                     * 是否需要固定。依赖列声明宽度累加，声明宽度与实际渲染宽度不一致时会失真。
                     * 不可无条件把右侧固定列视为“正在固定”：无横向溢出时 sticky 不生效，该列仍在自然位置，
                     * 列宽拖动需按普通列处理（左侧拖动条调整上一列），fixedCols 会影响该语义。
                     */
                    const needFix = scrollLeft + clientWidth - left < position;
                    if (needFix) {
                        fixedColsTemp.push(col);
                    }
                    // 右固定列阴影，只要第一列。阴影仍按滚动位置判断，避免未遮挡时也显示阴影
                    if (needFix && !rightShadowCol[level]) {
                        rightShadowCol[level] = col;
                    }
                }
            }
        }

        if (props.fixedColShadow) {
            updateFixedColumns(fixedShadowCols, leftShadowCol.concat(rightShadowCol).filter(Boolean));
        } else {
            updateFixedColumns(fixedShadowCols, EMPTY_FIXED_COLS);
        }

        // rightShadowCol 是每层最靠左的、已遮挡内容的右固定列，正是需要绘制左边框的列
        updateFixedColumns(fixedBorderLeftCols, rightShadowCol.filter(Boolean));

        updateFixedColumns(fixedCols, fixedColsTemp);
    }

    return [fixedCols, fixedColClassMap, updateFixedShadow] as const;
}
