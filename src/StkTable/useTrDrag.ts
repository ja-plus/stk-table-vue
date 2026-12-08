import { computed, ShallowRef } from 'vue';
import { DragRowConfig, FlipRunner } from './types';
import { getClosestTr } from './utils';
import { runFlipDirect } from './utils/transition';

const TR_DRAGGING_CLASS = 'tr-dragging';
const TR_DRAG_OVER_CLASS = 'tr-dragging-over';
const DATA_TRANSFER_FORMAT = 'text/plain';

/**
 * 拖拽行
 * TODO: 不在虚拟滚动的情况下，从上面拖拽到下面，跨页的时候，滚动条会自适应位置。没有顶上去
 */
export function useTrDrag(props: any, emits: any, dataSourceCopy: ShallowRef<any[]>, runFlip: FlipRunner = runFlipDirect) {
    let draggedRow: HTMLElement | null = null;

    const dragRowConfig = computed<DragRowConfig>(() => {
        return { mode: 'insert', ...props.dragRowConfig };
    });

    function onTrDragStart(e: DragEvent, rowIndex: number) {
        const tr = getClosestTr(e.target as HTMLElement);
        const dt = e.dataTransfer;
        if (!tr || !dt) return;
        onTrDragEnd();
        const { left, height } = tr.getBoundingClientRect();
        dt.setDragImage(tr, e.clientX - left, height / 2);
        dt.effectAllowed = 'move';
        dt.setData(DATA_TRANSFER_FORMAT, String(rowIndex));
        tr.classList.add(TR_DRAGGING_CLASS);
        draggedRow = tr;
    }

    function onTrDragOver(e: DragEvent) {
        if (!draggedRow) return;
        e.preventDefault(); // 阻止默认行为，否则不会触发 drop 事件

        const dt = e.dataTransfer;
        if (dt) {
            dt.dropEffect = 'move';
        }
    }

    let oldTr: HTMLElement | null = null;
    function onTrDragEnter(e: DragEvent) {
        if (!draggedRow) return;
        e.preventDefault();
        const tr = getClosestTr(e.target as HTMLElement);
        if (oldTr && oldTr !== tr) {
            // 两个tr不一样说明移动到了另一个tr中
            oldTr.classList.remove(TR_DRAG_OVER_CLASS);
        }
        if (tr) {
            oldTr = tr;
            tr.classList.add(TR_DRAG_OVER_CLASS);
        }
    }

    function onTrDragEnd() {
        draggedRow?.classList.remove(TR_DRAGGING_CLASS);
        oldTr?.classList.remove(TR_DRAG_OVER_CLASS);
        draggedRow = null;
        oldTr = null;
    }

    function onTrDrop(e: DragEvent, rowIndex: number) {
        if (!draggedRow) return;
        const key = draggedRow.dataset.rowKey;
        onTrDragEnd();
        const source = e.dataTransfer?.getData(DATA_TRANSFER_FORMAT);
        if (!source) return;
        const mode = dragRowConfig.value.mode;
        const sourceIndex = Number(source);
        const endIndex = rowIndex;
        if (sourceIndex === endIndex) return;
        const rowCount = dataSourceCopy.value.length;
        if (!Number.isInteger(sourceIndex) || sourceIndex < 0 || sourceIndex >= rowCount) return;
        if (!Number.isInteger(endIndex) || endIndex < 0 || endIndex >= rowCount) return;

        if (mode !== 'none') {
            // 行顺序变更走 FLIP 位移动画（开关关闭/不支持环境时直接执行）
            const reorder = () => {
                const dataSourceTemp = dataSourceCopy.value.slice();
                const sourceRow = dataSourceTemp[sourceIndex];
                if (mode === 'swap') {
                    dataSourceTemp[sourceIndex] = dataSourceTemp[endIndex];
                    dataSourceTemp[endIndex] = sourceRow;
                } else {
                    dataSourceTemp.splice(sourceIndex, 1);
                    dataSourceTemp.splice(endIndex, 0, sourceRow);
                }
                dataSourceCopy.value = dataSourceTemp;
            };
            runFlip('rowOrderChange', reorder, key === undefined ? undefined : { key, direction: sourceIndex < endIndex ? 1 : -1 });
        }
        emits('row-order-change', sourceIndex, endIndex);
    }

    return [onTrDragStart, onTrDragEnter, onTrDragOver, onTrDrop, onTrDragEnd] as const;
}
