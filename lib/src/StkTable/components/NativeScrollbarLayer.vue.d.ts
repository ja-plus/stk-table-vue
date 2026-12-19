declare const _default: import('vue').DefineComponent<import('vue').ExtractPropTypes<__VLS_TypePropsToRuntimeProps<{
    /** 代理滚动区的可滚动范围与尺寸 */
    range: {
        x: number;
        y: number;
        height: number;
        verticalSize: number;
        horizontalSize: number;
    };
}>>, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {
    scroll: (ev: Event, axis: "x" | "y") => void;
    "native-refs": (refs: {
        x?: HTMLDivElement;
        y?: HTMLDivElement;
    }) => void;
}, string, import('vue').PublicProps, Readonly<import('vue').ExtractPropTypes<__VLS_TypePropsToRuntimeProps<{
    /** 代理滚动区的可滚动范围与尺寸 */
    range: {
        x: number;
        y: number;
        height: number;
        verticalSize: number;
        horizontalSize: number;
    };
}>>> & Readonly<{
    onScroll?: ((ev: Event, axis: "x" | "y") => any) | undefined;
    "onNative-refs"?: ((refs: {
        x?: HTMLDivElement;
        y?: HTMLDivElement;
    }) => any) | undefined;
}>, {}, {}, {}, {}, string, import('vue').ComponentProvideOptions, true, {}, any>;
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
