/** 表格根节点盒子与视口的交集：未限高的表格盒子即全高，需再按视口裁剪 */
export declare function getVisibleRect(root: HTMLElement): {
    top: number;
    bottom: number;
    left: number;
    right: number;
};
export declare function isRectVisible(rect: DOMRect, clip: ReturnType<typeof getVisibleRect>): boolean;
/**
 * 以给定单元格的可见部分拼一个离屏拖拽影像，返回影像元素及其左上角与尺寸。
 * 单元格没有单一元素可交给 setDragImage（行/列都不是一个盒子），故按实测位置拼装；
 * 影像挂在表格根节点内，使单元格样式与主题变量在克隆体上生效，调用方需在拖动结束时移除。
 */
export declare function createDragGhost(cells: HTMLElement[], root: HTMLElement): {
    ghost: HTMLDivElement;
    left: number;
    top: number;
    width: number;
    height: number;
} | undefined;
