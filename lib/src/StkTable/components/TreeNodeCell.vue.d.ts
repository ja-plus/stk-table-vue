import { CustomCellProps } from '../types';

declare const _default: import('vue').DefineComponent<import('vue').ExtractPropTypes<__VLS_TypePropsToRuntimeProps<{
    row: CustomCellProps<any>["row"];
    col: CustomCellProps<any>["col"];
    cellValue: any;
    rowIndex: number;
    colIndex: number;
    expanded?: CustomCellProps<any>["expanded"];
    treeExpanded?: boolean;
    level?: number;
    expandable?: boolean;
    treeLoading?: boolean;
    showGuide?: boolean;
    /** 引导线左偏移量，不影响缩进与标签 */
    offset?: string;
}>>, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {}, string, import('vue').PublicProps, Readonly<import('vue').ExtractPropTypes<__VLS_TypePropsToRuntimeProps<{
    row: CustomCellProps<any>["row"];
    col: CustomCellProps<any>["col"];
    cellValue: any;
    rowIndex: number;
    colIndex: number;
    expanded?: CustomCellProps<any>["expanded"];
    treeExpanded?: boolean;
    level?: number;
    expandable?: boolean;
    treeLoading?: boolean;
    showGuide?: boolean;
    /** 引导线左偏移量，不影响缩进与标签 */
    offset?: string;
}>>> & Readonly<{}>, {}, {}, {}, {}, string, import('vue').ComponentProvideOptions, true, {}, any>;
export default _default;
type __VLS_NonUndefinedable<T> = T extends undefined ? never : T;
type __VLS_TypePropsToRuntimeProps<T> = {
    [K in keyof T]-?: {} extends Pick<T, K> ? {
        type: import('vue').PropType<__VLS_NonUndefinedable<T[K]>>;
    } : {
        type: import('vue').PropType<T[K]>;
        required: true;
    };
};
