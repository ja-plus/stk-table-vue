import { ComputedRef, Ref } from 'vue';

export type FlashRenderItem = {
    type: 'row';
    row: any;
    rowIndex: number;
    key: string | number;
} | {
    type: 'above-ph';
    count: number;
    key: string;
} | {
    type: 'below-ph';
    count: number;
    key: string;
};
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
export declare const useFlashName = "useFlash";
export declare const useFlash: (ctx: UseFlashContext) => UseFlashResult;
