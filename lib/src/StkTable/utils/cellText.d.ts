/**
 * 简单文本单元格：复用同一个 Text 节点更新 nodeValue，避免 Vue setElementText 每帧替换文本节点
 * 产生 childList mutation 与额外的样式/布局失效。
 * 同时兼容 Vue 3（beforeMount/updated）与 Vue 2.7（bind/update）指令钩子。
 */
type CellTextBinding = {
    value: unknown;
    oldValue?: unknown;
};
export declare function stringifyCellText(value: unknown): string;
declare function mountCellText(el: HTMLElement, binding: CellTextBinding): void;
declare function updateCellText(el: HTMLElement, binding: CellTextBinding): void;
export declare const vCellText: {
    beforeMount: typeof mountCellText;
    updated: typeof updateCellText;
    bind: typeof mountCellText;
    update: typeof updateCellText;
};
export {};
