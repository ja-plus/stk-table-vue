import { Ref } from 'vue';

export declare function useScrollRowByRow(props: any, tableContainerRef: Ref<HTMLElement | undefined>, onDragStart: (container: HTMLElement) => void, onDragEnd: (container: HTMLElement) => void): readonly [import('vue').ComputedRef<any>];
