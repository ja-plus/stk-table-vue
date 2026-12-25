import { PrivateRowDT, StkTableColumn } from '../types';

declare const _default: import('vue').DefineComponent<import('vue').ExtractPropTypes<__VLS_WithDefaults<__VLS_TypePropsToRuntimeProps<{
    cell: NonNullable<StkTableColumn<any>["customCell"]>;
    col: StkTableColumn<any>;
    row: PrivateRowDT;
    rowIndex: number;
    colIndex: number;
    cellValue: any;
    expanded: PrivateRowDT["__EXP__"];
    treeExpanded?: boolean;
    level: number;
    expandable: boolean;
    treeLoading: boolean;
    treeGuide?: boolean;
    startRowDrag: (event: DragEvent, rowIndex: number) => void;
}>, {
    treeExpanded: undefined;
    treeGuide: undefined;
}>>, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {}, string, import('vue').PublicProps, Readonly<import('vue').ExtractPropTypes<__VLS_WithDefaults<__VLS_TypePropsToRuntimeProps<{
    cell: NonNullable<StkTableColumn<any>["customCell"]>;
    col: StkTableColumn<any>;
    row: PrivateRowDT;
    rowIndex: number;
    colIndex: number;
    cellValue: any;
    expanded: PrivateRowDT["__EXP__"];
    treeExpanded?: boolean;
    level: number;
    expandable: boolean;
    treeLoading: boolean;
    treeGuide?: boolean;
    startRowDrag: (event: DragEvent, rowIndex: number) => void;
}>, {
    treeExpanded: undefined;
    treeGuide: undefined;
}>>> & Readonly<{}>, {
    treeExpanded: boolean;
    treeGuide: boolean;
}, {}, {}, {}, string, import('vue').ComponentProvideOptions, true, {}, any>;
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
type __VLS_WithDefaults<P, D> = {
    [K in keyof Pick<P, keyof P>]: K extends keyof D ? __VLS_Prettify<P[K] & {
        default: D[K];
    }> : P[K];
};
type __VLS_Prettify<T> = {
    [K in keyof T]: T[K];
} & {};
