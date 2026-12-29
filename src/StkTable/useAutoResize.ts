import { Ref, onBeforeUnmount, onMounted, watch } from 'vue';

/**
 * 窗口变化自动重置虚拟滚动
 * @param tableContainerRef
 * @param onResize 容器尺寸变化后的重算逻辑（虚拟滚动、固定列等）
 * @param props
 * @param debounceMs
 */
export function useAutoResize(tableContainerRef: Ref<HTMLElement | undefined>, onResize: () => void, props: any, debounceMs: number) {
    let resizeObserver: ResizeObserver | null = null;
    let isObserved = false;
    let debounceTime = 0;
    watch(
        () => props.virtual,
        v => {
            if (v) initResizeObserver();
            else removeResizeObserver();
        },
    );
    watch(
        () => props.virtualX,
        v => {
            if (v) initResizeObserver();
            else removeResizeObserver();
        },
    );

    onMounted(() => {
        if (props.virtual || props.virtualX) {
            initResizeObserver();
        }
    });

    onBeforeUnmount(() => {
        removeResizeObserver();
        // 卸载后 pending 的防抖回调会访问已置空的 tableContainerRef，必须一并清理
        if (debounceTime) {
            window.clearTimeout(debounceTime);
            debounceTime = 0;
        }
    });

    function initResizeObserver() {
        if (isObserved) {
            removeResizeObserver();
        }
        if (window.ResizeObserver) {
            if (!tableContainerRef.value) {
                const watchDom = watch(
                    () => tableContainerRef,
                    () => {
                        initResizeObserver();
                        watchDom();
                    },
                );
                return;
            }
            resizeObserver = new ResizeObserver(resizeCallback);
            resizeObserver.observe(tableContainerRef.value);
        } else {
            window.addEventListener('resize', resizeCallback);
        }
        isObserved = true;
    }

    function removeResizeObserver() {
        if (!isObserved) return;
        if (resizeObserver) {
            resizeObserver.disconnect();
            resizeObserver = null;
        } else {
            window.removeEventListener('resize', resizeCallback);
        }
        isObserved = false;
    }

    function resizeCallback() {
        if (debounceTime) {
            window.clearTimeout(debounceTime);
        }
        debounceTime = window.setTimeout(() => {
            debounceTime = 0;
            // 兜底：组件已卸载（容器 ref 已置空）时不再触发测量/回调
            if (!tableContainerRef.value) return;
            if (props.autoResize) {
                onResize();
                if (typeof props.autoResize === 'function') {
                    props.autoResize();
                }
            }
        }, debounceMs);
    }
}
