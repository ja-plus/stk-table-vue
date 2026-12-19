declare const _default: import('vue').DefineComponent<import('vue').ExtractPropTypes<__VLS_TypePropsToRuntimeProps<{
    /** 滑块方向 */
    direction: "vertical" | "horizontal";
    /** 滑块几何：h/w 为长度，t/l 为偏移 */
    state: {
        h: number;
        w: number;
        t: number;
        l: number;
    };
}>>, {}, {}, {}, {}, import('vue').ComponentOptionsMixin, import('vue').ComponentOptionsMixin, {
    "drag-start": (ev: MouseEvent | TouchEvent) => void;
}, string, import('vue').PublicProps, Readonly<import('vue').ExtractPropTypes<__VLS_TypePropsToRuntimeProps<{
    /** 滑块方向 */
    direction: "vertical" | "horizontal";
    /** 滑块几何：h/w 为长度，t/l 为偏移 */
    state: {
        h: number;
        w: number;
        t: number;
        l: number;
    };
}>>> & Readonly<{
    "onDrag-start"?: ((ev: MouseEvent | TouchEvent) => any) | undefined;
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
