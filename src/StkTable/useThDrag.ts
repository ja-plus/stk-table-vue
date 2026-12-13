import { computed } from 'vue';
import { ColKeyGen, FlipRunner, StkTableColumn } from './types';
import { getClosestTh } from './utils';
import { createDragGhost, getVisibleRect, isRectVisible } from './utils/dragGhost';
import { runFlipDirect } from './utils/transition';

const COL_DRAGGING_CLASS = 'col-dragging';
const COL_DRAG_OVER_CLASS = 'col-dragging-over';

/**
 * 列顺序拖动
 * @returns
 */
export function useThDrag(props: any, emits: any, colKeyGen: ColKeyGen, runFlip: FlipRunner = runFlipDirect) {
    const dragConfig = computed(() => {
        const headerDrag = props.headerDrag;
        const draggable = headerDrag !== false; // true or object
        return {
            draggable,
            mode: 'insert',
            disabled: () => false,
            ...headerDrag,
        };
    });

    /** 正在拖动的表头、落点表头及各自的整列单元格，用于在 dragend/drop 时还原 class */
    let draggedTh: HTMLElement | null = null;
    let overTh: HTMLElement | null = null;
    let draggedCells: HTMLElement[] = [];
    let overCells: HTMLElement[] = [];
    /** 整列拖拽影像，拖动结束即移除 */
    let dragGhost: HTMLElement | null = null;

    /** 取某列表头及其已渲染的单元格 */
    function getColumnCells(th: HTMLElement): HTMLElement[] {
        const table = th.closest('table');
        const colKey = th.dataset.colKey;
        if (!table || !colKey) return [th];
        const cells: HTMLElement[] = [th];
        table.querySelectorAll<HTMLElement>('td[data-col-key]').forEach(td => {
            if (td.dataset.colKey === colKey) cells.push(td);
        });
        return cells;
    }

    function clearDragClasses() {
        draggedCells.forEach(el => el.classList.remove(COL_DRAGGING_CLASS));
        overCells.forEach(el => el.classList.remove(COL_DRAG_OVER_CLASS));
        dragGhost?.remove();
        draggedTh = null;
        overTh = null;
        draggedCells = [];
        overCells = [];
        dragGhost = null;
    }

    /**
     * 以整列（表头 + 可视区内的单元格）为拖拽影像，让拖动时看起来抓起整列。
     */
    function setColumnDragImage(dt: DataTransfer, th: HTMLElement, e: DragEvent) {
        const root = th.closest<HTMLElement>('.stk-table');
        const table = th.closest('table');
        const colKey = th.dataset.colKey;
        if (!root || !table || !colKey) return;

        const clip = getVisibleRect(root);
        const cells: HTMLElement[] = [th];
        table.querySelectorAll<HTMLElement>('td[data-col-key]').forEach(td => {
            if (td.dataset.colKey === colKey && isRectVisible(td.getBoundingClientRect(), clip)) cells.push(td);
        });

        const created = createDragGhost(cells, root);
        if (!created) return;
        dragGhost = created.ghost;
        dt.setDragImage(created.ghost, e.clientX - created.left, e.clientY - created.top);
    }

    /** 开始拖动记录th位置 */
    function onThDragStart(e: DragEvent) {
        const th = getClosestTh(e.target as HTMLElement);
        if (!th) return;
        // dragstart 会从自定义表头内的嵌套 draggable 元素冒泡上来，不能当作整列拖动
        if (e.target !== th) return;
        // 列不可拖拽时不启动列拖动
        if (th.getAttribute('draggable') !== 'true') return;
        const dragStartKey = th.dataset.colKey || '';
        const dt = e.dataTransfer;
        if (dt) {
            dt.effectAllowed = 'move';
            dt.setData('text/plain', dragStartKey);
        }

        clearDragClasses();
        draggedTh = th;
        draggedCells = getColumnCells(th);
        draggedCells.forEach(el => el.classList.add(COL_DRAGGING_CLASS));
        if (dt) setColumnDragImage(dt, th, e);
        emits('th-drag-start', dragStartKey);
    }

    function onThDragOver(e: DragEvent) {
        const th = getClosestTh(e.target as HTMLElement);
        if (!th) return;

        const isHeaderDraggable = th.getAttribute('draggable') === 'true';
        if (!isHeaderDraggable) {
            // 不可拖拽的表头不接收 drop，也不应保留落点高亮
            clearOverCells();
            return;
        }

        const dt = e.dataTransfer;
        if (dt) {
            dt.dropEffect = 'move';
        }
        e.preventDefault();
        setOverTh(th);
    }

    /** 清除落点列高亮 */
    function clearOverCells() {
        overCells.forEach(el => el.classList.remove(COL_DRAG_OVER_CLASS));
        overCells = [];
        overTh = null;
    }

    /** 指针离开表头区域（进入表体或移出表格）时清除落点高亮 */
    function onThDragLeave(e: DragEvent) {
        if (!draggedTh) return;
        const thead = e.currentTarget as HTMLElement | null;
        const next = e.relatedTarget as Node | null;
        if (thead && next && thead.contains(next)) return;
        clearOverCells();
    }

    /** 标记当前落点列（表头 + 已渲染单元格） */
    function setOverTh(th: HTMLElement) {
        if (!draggedTh || th === draggedTh) {
            // 拖回自身：不显示落点提示
            clearOverCells();
            return;
        }
        if (overTh === th) return;
        overCells.forEach(el => el.classList.remove(COL_DRAG_OVER_CLASS));
        overTh = th;
        overCells = getColumnCells(th);
        overCells.forEach(el => el.classList.add(COL_DRAG_OVER_CLASS));
    }

    /** 拖动结束（无论是否 drop）时还原列状态 */
    function onThDragEnd() {
        clearDragClasses();
    }

    /** th拖动释放时 */
    function onThDrop(e: DragEvent) {
        const th = getClosestTh(e.target as HTMLElement);
        if (!th) return;
        if (!draggedTh) return; // 非列拖拽（如行拖拽落到表头）不处理
        const dragStartKey = e.dataTransfer?.getData('text');
        clearDragClasses();
        if (dragStartKey !== th.dataset.colKey) {
            handleColOrderChange(dragStartKey, th.dataset.colKey);
        }
        emits('th-drop', th.dataset.colKey);
    }

    /** 列拖动交换顺序 */
    function handleColOrderChange(dragStartKey: string | undefined, dragEndKey: string | undefined) {
        if (dragStartKey === undefined || dragEndKey === undefined) return;

        if (dragConfig.value.mode !== 'none') {
            const columns: StkTableColumn<any>[] = props.columns.slice();
            const dragStartIndex = columns.findIndex(col => colKeyGen.value(col) === dragStartKey);
            const dragEndIndex = columns.findIndex(col => colKeyGen.value(col) === dragEndKey);
            if (dragStartIndex !== -1 && dragEndIndex !== -1) {
                const draggedColumn = columns[dragStartIndex];
                if (dragConfig.value.mode === 'swap') {
                    columns[dragStartIndex] = columns[dragEndIndex];
                    columns[dragEndIndex] = draggedColumn;
                } else {
                    columns.splice(dragStartIndex, 1);
                    columns.splice(dragEndIndex, 0, draggedColumn);
                }
                runFlip('colOrderChange', () => emits('update:columns', columns), {
                    key: dragStartKey,
                    direction: dragStartIndex < dragEndIndex ? 1 : -1,
                });
            }
        }

        emits('col-order-change', dragStartKey, dragEndKey);
    }

    /** 是否可拖拽 */
    function isHeaderDraggable(col: StkTableColumn<any>) {
        return dragConfig.value.draggable && !dragConfig.value.disabled(col);
    }

    return [onThDragStart, onThDragOver, onThDrop, onThDragEnd, onThDragLeave, isHeaderDraggable] as const;
}
