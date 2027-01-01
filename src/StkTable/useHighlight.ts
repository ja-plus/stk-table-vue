import { Ref, computed, onBeforeUnmount, onUpdated } from 'vue';
import { HIGHLIGHT_CELL_CLASS, HIGHLIGHT_COLOR, HIGHLIGHT_DURATION, HIGHLIGHT_ROW_CLASS } from './const';
import { HighlightConfig, UniqKey } from './types';
import { HighlightDimCellOption, HighlightDimRowOption } from './types/highlightDimOptions';

/** 存放高亮行信息 */
type HighlightDimRowStore = {
    /** 动画开始时间戳 */
    readonly ts: number;
    /** 行是否可见 */
    visible: boolean;
    /** 动画关键帧 */
    keyframe: Parameters<Animatable['animate']>['0'];
    /** 动画初始持续时间 */
    readonly duration: number;
    /** 忽略不可见元素：获取不到dom时直接丢弃，不再循环计算 */
    ignoreInvisible?: boolean;
};

/**
 * 高亮单元格，行
 */
export function useHighlight(props: any, stkTableId: string, tableContainerRef: Ref<HTMLDivElement | undefined>) {
    const config: HighlightConfig = props.highlightConfig;

    /** 高亮颜色 */
    const highlightColor = {
        light: HIGHLIGHT_COLOR.light,
        dark: HIGHLIGHT_COLOR.dark,
    };
    /** 持续时间 */
    const highlightDuration = computed(() => (config.duration ? config.duration * 1000 : HIGHLIGHT_DURATION));
    /** 高亮频率*/
    const highlightFrequency = computed(() => (config.fps && config.fps > 0 ? 1000 / config.fps : null));
    /** 高亮帧数（非帧率），用于 timing-function: steps() */
    const highlightSteps = computed(() => (highlightFrequency.value ? Math.round(highlightDuration.value / highlightFrequency.value) : null));
    /** 高亮开始 */
    const highlightFrom = computed(() => highlightColor[props.theme as 'light' | 'dark'].from);

    /**
     * 存放高亮行的状态-使用animation api实现
     * @key 行唯一键
     * @value 记录高亮配置
     */
    const highlightDimRowsAnimation = new Map<UniqKey, HighlightDimRowStore>();
    /** 是否正在计算高亮行的循环-使用animation api实现 */
    let calcHighlightDimLoopAnimation = false;

    // 只跟踪本表创建的高亮。滚动换行后 DOM 仍在，但不能把动画带给另一条数据。
    const active = new Map<HTMLElement, { row: HTMLElement; key: string; animations: Set<Animation>; classes: Map<string, number> }>();

    function track(el: HTMLElement) {
        let state = active.get(el);
        if (!state) {
            const row = el.closest<HTMLElement>('tr[data-row-key]')!;
            state = { row, key: row.dataset.rowKey!, animations: new Set(), classes: new Map() };
            active.set(el, state);
        }
        return state;
    }

    function animate(el: HTMLElement, frames: HighlightDimRowStore['keyframe'], options: number | KeyframeAnimationOptions) {
        const animation = el.animate(frames, options);
        if (!animation) return;
        const state = track(el);
        state.animations.add(animation);
        animation.onfinish = animation.oncancel = () => {
            state.animations.delete(animation);
            if (!state.animations.size && !state.classes.size && active.get(el) === state) active.delete(el);
        };
    }

    function scheduleRemoval(el: HTMLElement, name: string, duration: number) {
        const state = track(el);
        window.clearTimeout(state.classes.get(name));
        // 单元格 duration=0 时保持原有常驻样式，直至节点换行或卸载。
        if (!duration && el !== state.row) {
            state.classes.set(name, 0);
            return;
        }
        const timer = window.setTimeout(() => {
            el.classList.remove(name);
            state.classes.delete(name);
            if (!state.classes.size && !state.animations.size) active.delete(el);
        }, duration);
        state.classes.set(name, timer);
    }

    function clearHighlight(el: HTMLElement) {
        const state = active.get(el)!;
        active.delete(el);
        state.animations.forEach(animation => animation.cancel());
        state.classes.forEach((timer, name) => {
            window.clearTimeout(timer);
            el.classList.remove(name);
        });
    }

    onUpdated(() => {
        active.forEach(({ row, key }, el) => {
            if (row.dataset.rowKey !== key || !tableContainerRef.value?.contains(el)) clearHighlight(el);
        });
    });
    onBeforeUnmount(() => {
        active.forEach((_, el) => clearHighlight(el));
        highlightDimRowsAnimation.clear();
    });

    /** 高亮函数的默认参数 */
    const defaultHighlightDimOption = computed(() => {
        const keyframe: PropertyIndexedKeyframes = { backgroundColor: [highlightFrom.value, ''] };
        if (highlightSteps.value) {
            keyframe.easing = `steps(${highlightSteps.value})`;
        }
        return { duration: highlightDuration.value, keyframe };
    });

    /**
     * 计算高亮渐暗颜色的循环
     */
    function calcRowHighlightLoop() {
        if (calcHighlightDimLoopAnimation) return;
        calcHighlightDimLoopAnimation = true;
        const recursion = () => {
            window.requestAnimationFrame(
                () => {
                    const nowTs = performance.now();
                    const keysToDelete: UniqKey[] = [];
                    highlightDimRowsAnimation.forEach((store, rowKeyValue) => {
                        const { ts, duration } = store;
                        const timeOffset = nowTs - ts;
                        if (timeOffset < duration) {
                            const shouldDelete = updateRowAnimation(rowKeyValue, store, timeOffset);
                            if (shouldDelete) {
                                keysToDelete.push(rowKeyValue);
                            }
                        } else {
                            keysToDelete.push(rowKeyValue);
                        }
                    });
                    keysToDelete.forEach(key => highlightDimRowsAnimation.delete(key));

                    if (highlightDimRowsAnimation.size) {
                        recursion();
                    } else {
                        // 没有则停止循环
                        calcHighlightDimLoopAnimation = false;
                        highlightDimRowsAnimation.clear();
                    }
                } /* , highlightFrequency */,
            );
        };
        recursion();
    }

    /**
     * 高亮一个单元格。暂不支持虚拟滚动高亮状态记忆。
     * @param rowKeyValue 一行的key
     * @param colKeyValue 列key
     * @param options.method css-使用css渲染，animation-使用animation api。默认animation;
     * @param option.className 自定义css动画的class。
     * @param option.keyframe 如果自定义keyframe，则 highlightConfig.fps 将会失效。Keyframe：https://developer.mozilla.org/zh-CN/docs/Web/API/Web_Animations_API/Keyframe_Formats
     * @param option.duration 动画时长。method='css'状态下，用于移除class，如果传入了className则需要与自定义的动画时间一致。
     */
    function setHighlightDimCell(rowKeyValue: UniqKey, colKeyValue: string, option: HighlightDimCellOption = {}) {
        const cellEl = tableContainerRef.value?.querySelector<HTMLElement>(`[data-row-key="${rowKeyValue}"] [data-col-key="${colKeyValue}"]`);
        if (!cellEl) return;
        const { className, method, duration, keyframe } = {
            className: HIGHLIGHT_CELL_CLASS,
            method: 'animation',
            ...defaultHighlightDimOption.value,
            ...option,
        };
        if (method === 'animation') {
            animate(cellEl, keyframe, duration);
        } else {
            highlightCellsInCssKeyFrame(cellEl, className, duration);
        }
    }

    /**
     * 高亮一行
     * @param rowKeyValues 行唯一键的数组
     * @param option.method css-使用css渲染，animation-使用animation api，js-使用js计算颜色。默认animation
     * @param option.className 自定义css动画的class。
     * @param option.keyframe 如果自定义keyframe，则 highlightConfig.fps 将会失效。Keyframe：https://developer.mozilla.org/zh-CN/docs/Web/API/Web_Animations_API/Keyframe_Formats。
     * @param option.duration 动画时长。method='css'状态下，用于移除class，如果传入了className则需要与自定义的动画时间一致。。
     */
    function setHighlightDimRow(rowKeyValues: UniqKey[], option: HighlightDimRowOption = {}) {
        if (!Array.isArray(rowKeyValues)) rowKeyValues = [rowKeyValues];
        if (!rowKeyValues.length) return;
        const { className, method, keyframe, duration } = {
            className: HIGHLIGHT_ROW_CLASS,
            method: 'animation',
            ...defaultHighlightDimOption.value,
            ...option,
        };

        const ignoreInvisible = Boolean(option.ignoreInvisible);
        if (method === 'animation') {
            if (props.virtual) {
                // -------- 用animation 接口实现动画
                const nowTs = performance.now();
                for (let i = 0; i < rowKeyValues.length; i++) {
                    const rowKeyValue = rowKeyValues[i];
                    const store: HighlightDimRowStore = { ts: nowTs, visible: false, keyframe, duration, ignoreInvisible };
                    const shouldDelete = updateRowAnimation(rowKeyValue, store, 0);
                    // ignoreInvisible: 获取不到dom则直接丢弃，不放入store；已存在也删除
                    if (ignoreInvisible && shouldDelete) {
                        highlightDimRowsAnimation.delete(rowKeyValue);
                    } else {
                        highlightDimRowsAnimation.set(rowKeyValue, store);
                    }
                }
                calcRowHighlightLoop();
            } else {
                // -------- use Element.animate
                for (let i = 0; i < rowKeyValues.length; i++) {
                    const rowEl = document.getElementById(stkTableId + '-' + String(rowKeyValues[i])) as HTMLTableRowElement | null;
                    if (!rowEl) continue;
                    animate(rowEl, keyframe, duration);
                }
            }
        } else {
            // -------- use css keyframe
            highlightRowsInCssKeyframe(rowKeyValues, className, duration);
        }
    }

    /**
     * 使用css @keyframes动画，实现高亮行动画
     * 此方案作为兼容方式。v0.3.4 将使用Element.animate 接口实现动画。
     */
    function highlightRowsInCssKeyframe(rowKeyValues: UniqKey[], className: string, duration: number) {
        /**是否需要重绘 */
        let needRepaint = false;
        const rowElTemp: HTMLTableRowElement[] = [];
        for (let i = 0; i < rowKeyValues.length; i++) {
            const rowKeyValue = rowKeyValues[i];
            const rowEl = document.getElementById(stkTableId + '-' + String(rowKeyValue)) as HTMLTableRowElement | null;
            if (!rowEl) continue;
            if (rowEl.classList.contains(className)) {
                rowEl.classList.remove(className);
                needRepaint = true;
            }
            rowElTemp.push(rowEl);
            scheduleRemoval(rowEl, className, duration);
        }
        if (needRepaint) {
            void tableContainerRef.value?.offsetWidth; //强制浏览器重绘
        }
        rowElTemp.forEach(el => el.classList.add(className)); // 统一添加动画
    }

    /**
     * 使用css @keyframes动画，实现高亮单元格动画
     * 此方案作为兼容方式。v0.3.4 将使用Element.animate 接口实现动画。
     */
    function highlightCellsInCssKeyFrame(cellEl: HTMLElement, className: string, duration: number) {
        if (cellEl.classList.contains(className)) {
            cellEl.classList.remove(className);
            void cellEl.offsetHeight; // 通知浏览器重绘
        }
        cellEl.classList.add(className);
        scheduleRemoval(cellEl, className, duration);
    }

    /**
     *  更新行状态
     * @param rowKeyValue 行唯一键
     * @param store highlightDimRowStore 的引用对象
     * @param timeOffset 距动画开始经过的时长
     * @returns 是否应该从store中删除（ignoreInvisible为true且DOM不存在时返回true）
     */
    function updateRowAnimation(rowKeyValue: UniqKey, store: HighlightDimRowStore, timeOffset: number): boolean {
        const rowEl = document.getElementById(stkTableId + '-' + String(rowKeyValue));
        const { visible, ignoreInvisible } = store;
        if (!rowEl) {
            // ignoreInvisible: 获取不到dom则直接丢弃，不再循环计算
            if (ignoreInvisible) {
                return true;
            }
            if (visible) {
                store.visible = false; // 标记为不可见
            }
            return false;
        }
        const { keyframe, duration: initialDuration } = store;
        // 只有元素 不可见 -> 可见 时才需要更新
        if (!visible) {
            store.visible = true; // 标记为可见
            /** 经过的时间 ÷ 高亮持续时间 计算出 颜色过渡进度 (0-1) */
            const iterationStart = timeOffset / initialDuration;
            animate(rowEl, keyframe, {
                duration: initialDuration - timeOffset,
                /** 从什么时候开始，0-1 */
                iterationStart,
                /** 持续多久 0-1 */
                iterations: 1 - iterationStart,
            });
        }
        return false;
    }

    return [highlightSteps, setHighlightDimRow, setHighlightDimCell] as const;
}
