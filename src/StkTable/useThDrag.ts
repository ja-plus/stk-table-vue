import { computed } from 'vue';
import { ColKeyGen, StkTableColumn, ViewTransitionRunner } from './types';
import { getClosestTh, isEmptyValue } from './utils';

/**
 * 列顺序拖动
 * @returns
 */
export function useThDrag(props: any, emits: any, colKeyGen: ColKeyGen, runVT: ViewTransitionRunner = (_, fn) => fn()) {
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
    }

    /** th拖动释放时 */
    function onThDrop(e: DragEvent) {
        const th = getClosestTh(e.target as HTMLElement);
        if (!th) return;
        const dragStartKey = e.dataTransfer?.getData('text');
        if (dragStartKey !== th.dataset.colKey) {
            handleColOrderChange(dragStartKey, th.dataset.colKey);
        }
        emits('th-drop', th.dataset.colKey);
    }

    /** 列拖动交换顺序 */
    function handleColOrderChange(dragStartKey: string | undefined, dragEndKey: string | undefined) {
        if (isEmptyValue(dragStartKey) || isEmptyValue(dragEndKey)) return;

        if (dragConfig.value.mode !== 'none') {
            // 列顺序变更整体包进 View Transition（开关关闭时退化为直接执行）
            runVT('colOrderChange', () => {
                const columns: StkTableColumn<any>[] = props.columns.slice();

                const dragStartIndex = columns.findIndex(col => colKeyGen.value(col) === dragStartKey);
                const dragEndIndex = columns.findIndex(col => colKeyGen.value(col) === dragEndKey);

                if (dragStartIndex === -1 || dragEndIndex === -1) return;

                const dragStartCol = columns[dragStartIndex];
                // if mode is none, do nothing
                if (dragConfig.value.mode === 'swap') {
                    columns[dragStartIndex] = columns[dragEndIndex];
                    columns[dragEndIndex] = dragStartCol;
                } else {
                    // default is insert
                    columns.splice(dragStartIndex, 1);
                    columns.splice(dragEndIndex, 0, dragStartCol);
                }
                emits('update:columns', columns);
            });
        }

        emits('col-order-change', dragStartKey, dragEndKey);
    }

    /** 是否可拖拽 */
    function isHeaderDraggable(col: StkTableColumn<any>) {
        return dragConfig.value.draggable && !dragConfig.value.disabled(col);
    }

    return [onThDragStart, onThDragOver, onThDrop, isHeaderDraggable] as const;
}
