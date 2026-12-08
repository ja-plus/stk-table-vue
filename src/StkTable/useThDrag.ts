import { computed } from 'vue';
import { ColKeyGen, FlipRunner, StkTableColumn } from './types';
import { getClosestTh } from './utils';
import { runFlipDirect } from './utils/transition';

const TH_DRAGGING_CLASS = 'th-dragging';
const TH_DRAG_OVER_CLASS = 'th-dragging-over';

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

    /** 正在拖动的表头与当前落点表头，用于在 dragend/drop 时还原 class */
    let draggedTh: HTMLElement | null = null;
    let overTh: HTMLElement | null = null;

    function clearDragClasses() {
        draggedTh?.classList.remove(TH_DRAGGING_CLASS);
        overTh?.classList.remove(TH_DRAG_OVER_CLASS);
        draggedTh = null;
        overTh = null;
    }

    /** 开始拖动记录th位置 */
    function onThDragStart(e: DragEvent) {
        const th = getClosestTh(e.target as HTMLElement);
        if (!th) return;
        const dragStartKey = th.dataset.colKey || '';
        const dt = e.dataTransfer;
        if (dt) {
            dt.effectAllowed = 'move';
            dt.setData('text/plain', dragStartKey);
        }

        clearDragClasses();
        th.classList.add(TH_DRAGGING_CLASS);
        draggedTh = th;
        emits('th-drag-start', dragStartKey);
    }

    function onThDragOver(e: DragEvent) {
        const th = getClosestTh(e.target as HTMLElement);
        if (!th) return;

        const isHeaderDraggable = th.getAttribute('draggable') === 'true';
        if (!isHeaderDraggable) return;

        const dt = e.dataTransfer;
        if (dt) {
            dt.dropEffect = 'move';
        }
        e.preventDefault();
        setOverTh(th);
    }

    /** 标记当前落点表头 */
    function setOverTh(th: HTMLElement) {
        if (!draggedTh || th === draggedTh) {
            // 拖回自身：不显示落点提示
            overTh?.classList.remove(TH_DRAG_OVER_CLASS);
            overTh = null;
            return;
        }
        if (overTh !== th) {
            overTh?.classList.remove(TH_DRAG_OVER_CLASS);
            th.classList.add(TH_DRAG_OVER_CLASS);
            overTh = th;
        }
    }

    /** 拖动结束（无论是否 drop）时还原表头状态 */
    function onThDragEnd() {
        clearDragClasses();
    }

    /** th拖动释放时 */
    function onThDrop(e: DragEvent) {
        const th = getClosestTh(e.target as HTMLElement);
        if (!th) return;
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

    return [onThDragStart, onThDragOver, onThDrop, onThDragEnd, isHeaderDraggable] as const;
}
