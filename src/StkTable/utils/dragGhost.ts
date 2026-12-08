const DRAG_GHOST_CLASS = 'stk-drag-ghost';

/** 表格根节点盒子与视口的交集：未限高的表格盒子即全高，需再按视口裁剪 */
export function getVisibleRect(root: HTMLElement) {
    const view = root.getBoundingClientRect();
    return {
        top: Math.max(view.top, 0),
        bottom: Math.min(view.bottom, document.documentElement.clientHeight || view.bottom),
        left: Math.max(view.left, 0),
        right: Math.min(view.right, document.documentElement.clientWidth || view.right),
    };
}

export function isRectVisible(rect: DOMRect, clip: ReturnType<typeof getVisibleRect>) {
    return rect.bottom > clip.top && rect.top < clip.bottom && rect.right > clip.left && rect.left < clip.right;
}

/**
 * 以给定单元格的可见部分拼一个离屏拖拽影像，返回影像元素及其左上角与尺寸。
 * 单元格没有单一元素可交给 setDragImage（行/列都不是一个盒子），故按实测位置拼装；
 * 影像挂在表格根节点内，使单元格样式与主题变量在克隆体上生效，调用方需在拖动结束时移除。
 */
export function createDragGhost(cells: HTMLElement[], root: HTMLElement) {
    if (!cells.length) return;
    // 先完成全部读取（位置 + 计算样式），再统一写 DOM，避免读写交替触发反复样式重算
    const measured = cells.map(el => {
        const computed = getComputedStyle(el);
        return { el, rect: el.getBoundingClientRect(), backgroundColor: computed.backgroundColor, color: computed.color };
    });
    const left = Math.min(...measured.map(m => m.rect.left));
    const top = Math.min(...measured.map(m => m.rect.top));
    const width = Math.max(...measured.map(m => m.rect.right)) - left;
    const height = Math.max(...measured.map(m => m.rect.bottom)) - top;
    if (width <= 0 || height <= 0) return;

    const ghost = document.createElement('div');
    ghost.className = DRAG_GHOST_CLASS;
    ghost.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:${height}px;pointer-events:none;`;
    for (const { el, rect, backgroundColor, color } of measured) {
        const clone = el.cloneNode(true) as HTMLElement;
        // 单元格背景与文字色继承自 tr，克隆体脱离 tr 后需显式写入实测值
        clone.style.position = 'absolute';
        clone.style.left = `${rect.left - left}px`;
        clone.style.top = `${rect.top - top}px`;
        clone.style.width = `${rect.width}px`;
        clone.style.height = `${rect.height}px`;
        clone.style.margin = '0';
        clone.style.backgroundColor = backgroundColor;
        clone.style.color = color;
        ghost.appendChild(clone);
    }
    root.appendChild(ghost);
    return { ghost, left, top, width, height };
}
