import { computed, onBeforeUnmount, onUpdated, ShallowRef } from 'vue';
import { DragRowConfig, FlipRunner } from './types';
import { getClosestTr } from './utils';
import { createDragGhost, getVisibleRect, isRectVisible } from './utils/dragGhost';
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
    /** 拖拽源行业务 key：滚动复用 tr 槽位后 dataset.rowKey 会变化，必须在 dragstart 时锁定 */
    let draggedRowKey: string | undefined;
    /** 整行拖拽影像，拖动结束即移除 */
    let dragGhost: HTMLElement | null = null;

    const dragRowConfig = computed<DragRowConfig>(() => {
        return { mode: 'insert', ...props.dragRowConfig };
    });

    /**
     * 以整行（可视区内的单元格）为拖拽影像。列数多时整行会很宽，故按可视区裁剪。
     */
    function setRowDragImage(dt: DataTransfer, tr: HTMLElement, e: DragEvent) {
        const root = tr.closest<HTMLElement>('.stk-table');
        if (!root) return;
        const clip = getVisibleRect(root);
        const cells: HTMLElement[] = [];
        tr.querySelectorAll<HTMLElement>('td').forEach(td => {
            if (isRectVisible(td.getBoundingClientRect(), clip)) cells.push(td);
        });
        const created = createDragGhost(cells, root);
        if (!created) return;
        dragGhost = created.ghost;
        // 抓取点保持在指针所在的横向位置，行高方向取影像中线
        dt.setDragImage(created.ghost, e.clientX - created.left, created.height / 2);
    }

    function onTrDragStart(e: DragEvent) {
        // 仅处理本表内标记的把手，避免接管业务自己的拖拽或嵌套表格。
        const handle = (e.target as Element).closest('[data-stk-drag]');
        const tr = getClosestTr(e.target as HTMLElement);
        const dt = e.dataTransfer;
        if (!handle || !tr || tr.parentElement !== e.currentTarget || !tr.contains(handle) || !dt || e.defaultPrevented) return;
        const rowIndex = Number(tr.dataset.rowI);
        if (!Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex >= dataSourceCopy.value.length) return;
        onTrDragEnd();
        dt.effectAllowed = 'move';
        dt.setData(DATA_TRANSFER_FORMAT, String(rowIndex));
        tr.classList.add(TR_DRAGGING_CLASS);
        draggedRow = tr;
        draggedRowKey = tr.dataset.rowKey;
        setRowDragImage(dt, tr, e);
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
    let targetKey: string | undefined;
    // 滚动换窗会把原 tr 交给另一行。只清掉旧样式，保留拖拽源供 drop 使用。
    onUpdated(() => {
        if (!draggedRow) return;
        draggedRow.classList.toggle(TR_DRAGGING_CLASS, draggedRow.dataset.rowKey === draggedRowKey);
        if (oldTr && oldTr.dataset.rowKey !== targetKey) {
            oldTr.classList.remove(TR_DRAG_OVER_CLASS);
            oldTr = null;
        }
    });
    onBeforeUnmount(onTrDragEnd);

    function onTrDragEnter(e: DragEvent) {
        if (!draggedRow) return;
        e.preventDefault();
        const tr = getClosestTr(e.target as HTMLElement);
        const thead = tr?.closest('thead') ?? null;
        // 拖到表头区域：不高亮，只清除之前的数据行高亮
        if (thead) {
            if (oldTr) {
                oldTr.classList.remove(TR_DRAG_OVER_CLASS);
                oldTr = null;
            }
            return;
        }
        if (oldTr && oldTr !== tr) {
            oldTr.classList.remove(TR_DRAG_OVER_CLASS);
        }
        if (tr) {
            oldTr = tr;
            targetKey = tr.dataset.rowKey;
            tr.classList.add(TR_DRAG_OVER_CLASS);
        }
    }

    function onTrDragEnd() {
        draggedRow?.classList.remove(TR_DRAGGING_CLASS);
        oldTr?.classList.remove(TR_DRAG_OVER_CLASS);
        dragGhost?.remove();
        draggedRow = null;
        draggedRowKey = void 0;
        oldTr = null;
        dragGhost = null;
    }

    function onTrDrop(e: DragEvent, rowIndex: number) {
        if (!draggedRow) return;
        const key = draggedRowKey;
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
            runFlip('rowOrderChange', reorder, key === void 0 ? void 0 : { key, direction: sourceIndex < endIndex ? 1 : -1 });
        }
        emits('row-order-change', sourceIndex, endIndex);
    }

    return [onTrDragStart, onTrDragEnter, onTrDragOver, onTrDrop, onTrDragEnd] as const;
}
