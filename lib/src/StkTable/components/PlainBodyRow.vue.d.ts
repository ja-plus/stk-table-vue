import { PrivateRowDT, StkTableColumn } from '../types';

declare const _default: import('vue').DefineComponent<import('vue').ExtractPropTypes<__VLS_TypePropsToRuntimeProps<{
    row: PrivateRowDT;
    cells: {
        col: StkTableColumn<PrivateRowDT>;
        key: string;
        className: string;
        style: string | undefined;
    }[];
    getEmptyCellText: (col: StkTableColumn<PrivateRowDT>, row: PrivateRowDT) => string;
    /** 数据源刷新时，即使复用了同一个行对象，也要重新读取行内数据。 */
    dataSourceVersion: readonly unknown[];
}>>, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {}, string, import('vue').PublicProps, Readonly<import('vue').ExtractPropTypes<__VLS_TypePropsToRuntimeProps<{
    row: PrivateRowDT;
    cells: {
        col: StkTableColumn<PrivateRowDT>;
        key: string;
        className: string;
        style: string | undefined;
    }[];
    getEmptyCellText: (col: StkTableColumn<PrivateRowDT>, row: PrivateRowDT) => string;
    /** 数据源刷新时，即使复用了同一个行对象，也要重新读取行内数据。 */
    dataSourceVersion: readonly unknown[];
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
