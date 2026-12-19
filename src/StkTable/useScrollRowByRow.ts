import { computed, onMounted, onUnmounted, ref, Ref, watch } from 'vue';

export function useScrollRowByRow(
    props: any,
    tableContainerRef: Ref<HTMLElement | undefined>,
    onDragStart: (container: HTMLElement) => void,
    onDragEnd: (container: HTMLElement) => void,
) {
    const isDragScroll = ref(false);
    let releaseTimer: number | undefined;
    const onlyDragScroll = computed(() => props.scrollRowByRow === 'scrollbar');

    /** is ScrollRowByRow active */
    const isSRBRActive = computed(() => {
        if (onlyDragScroll.value) {
            return isDragScroll.value;
        }
        return props.scrollRowByRow;
    });

    watch(onlyDragScroll, v => {
        if (v) {
            addEventListener();
        } else {
            removeEventListener();
        }
    });

    onMounted(() => {
        addEventListener();
    });

    onUnmounted(() => {
        removeEventListener();
    });

    function addEventListener() {
        if (!onlyDragScroll.value) return;
        tableContainerRef.value?.addEventListener('mousedown', handleMouseDown);
    }

    function removeEventListener() {
        tableContainerRef.value?.removeEventListener('mousedown', handleMouseDown);
        window.removeEventListener('mouseup', handleMouseUp, true);
        window.clearTimeout(releaseTimer);
        isDragScroll.value = false;
    }

    function handleMouseDown(e: MouseEvent) {
        const container = tableContainerRef.value;
        if (!container || e.target !== container || e.button !== 0) return;
        if (e.clientY >= container.getBoundingClientRect().top + container.clientTop + container.clientHeight) return;
        window.clearTimeout(releaseTimer);
        onDragStart(container);
        isDragScroll.value = true;
        window.addEventListener('mouseup', handleMouseUp, { capture: true, once: true });
    }

    function handleMouseUp() {
        releaseTimer = window.setTimeout(() => {
            const container = tableContainerRef.value;
            if (container) onDragEnd(container);
            isDragScroll.value = false;
        }, 300);
    }

    return [isSRBRActive] as const;
}
