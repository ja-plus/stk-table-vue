/**
 * 简单文本单元格：复用同一个 Text 节点更新 nodeValue，避免 Vue setElementText 每帧替换文本节点
 * 产生 childList mutation 与额外的样式/布局失效。
 * 同时兼容 Vue 3（beforeMount/updated）与 Vue 2.7（bind/update）指令钩子。
 */
type CellTextBinding = { value: unknown; oldValue?: unknown };

export function stringifyCellText(value: unknown): string {
    if (value == null) return '';
    if (typeof value === 'string') return value;
    if (
        Array.isArray(value) ||
        (typeof value === 'object' &&
            (typeof (value as any).toString !== 'function' || (value as any).toString === Object.prototype.toString))
    ) {
        try {
            return JSON.stringify(value, null, 2);
        } catch {
            return String(value);
        }
    }
    return String(value);
}

function mountCellText(el: HTMLElement, binding: CellTextBinding) {
    if ((el as any).__vtTextNode) return;
    const text = stringifyCellText(binding.value);
    // 兼容 SSR hydration：复用服务端已渲染的文本节点，避免重复插入
    const existing = el.firstChild;
    if (existing && existing.nodeType === 3) {
        (existing as Text).nodeValue = text;
        (el as any).__vtTextNode = existing;
        return;
    }
    const node = document.createTextNode(text);
    (el as any).__vtTextNode = node;
    el.appendChild(node);
}

function updateCellText(el: HTMLElement, binding: CellTextBinding) {
    if (binding.value === binding.oldValue) return;
    const text = stringifyCellText(binding.value);
    let node = (el as any).__vtTextNode as Text | undefined;
    if (!node || node.parentNode !== el) {
        el.textContent = '';
        node = document.createTextNode(text);
        (el as any).__vtTextNode = node;
        el.appendChild(node);
        return;
    }
    if (node.nodeValue !== text) node.nodeValue = text;
}

export const vCellText = {
    beforeMount: mountCellText,
    updated: updateCellText,
    // Vue 2.7 指令钩子
    bind: mountCellText,
    update: updateCellText,
};
