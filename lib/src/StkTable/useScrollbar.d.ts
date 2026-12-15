import { Ref } from 'vue';
import { ScrollbarOptions } from './types';
import { VirtualScrollStore, VirtualScrollXStore } from './useVirtualScroll';

/**
 * 自定义滚动条hooks
 * @param containerRef 滚动容器的ref
 * @param options 滚动条配置选项
 * @returns 滚动条相关状态和方法
 */
export declare function useScrollbar(props: any, containerRef: Ref<HTMLDivElement | undefined>, virtualScroll: Ref<VirtualScrollStore>, virtualScrollX: Ref<VirtualScrollXStore>, updateVirtualScrollY: (sTop?: number) => void, scrollbarOptions: Ref<Required<ScrollbarOptions>>, isExperimentalScrollY: Ref<boolean | undefined>, updateVirtualScrollX: (sLeft?: number) => void): readonly [Ref<{
    h: number;
    w: number;
    t: number;
    l: number;
}, {
    h: number;
    w: number;
    t: number;
    l: number;
} | {
    h: number;
    w: number;
    t: number;
    l: number;
}>, Ref<{
    x: boolean;
    y: boolean;
}, {
    x: boolean;
    y: boolean;
} | {
    x: boolean;
    y: boolean;
}>, (e: MouseEvent | TouchEvent) => void, (e: MouseEvent | TouchEvent) => void, () => void, Ref<HTMLDivElement | undefined, HTMLDivElement | undefined>, Ref<HTMLDivElement | undefined, HTMLDivElement | undefined>, Ref<{
    x: number;
    y: number;
    height: number;
    verticalSize: number;
    horizontalSize: number;
}, {
    x: number;
    y: number;
    height: number;
    verticalSize: number;
    horizontalSize: number;
} | {
    x: number;
    y: number;
    height: number;
    verticalSize: number;
    horizontalSize: number;
}>, (e: Event, axis: "x" | "y") => void];
