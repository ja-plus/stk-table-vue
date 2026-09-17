import { computed, nextTick, onBeforeUnmount, Ref, shallowRef, watch } from 'vue';
import { ViewTransitionConfig, ViewTransitionKey, ViewTransitionRunner } from './types';

/** 过渡类型标识。CSS 侧通过 :active-view-transition-type(stk-vt) 将规则限定在本组件的过渡，不污染页面的其他 View Transition */
export const VT_TYPE = 'stk-vt';

/**
 * <html> 上的时长变量引用计数。
 * ::view-transition-* 伪元素树挂在根元素下并继承其自定义属性，所以 --stk-vt-duration 必须写在 <html>。
 * 多过渡并行时按引用计数设置与移除，避免互相误清。
 */
const durationVarState = { count: 0 };
function retainDurationVar(ms: number, easing: string) {
    durationVarState.count++;
    const html = document.documentElement.style;
    html.setProperty('--stk-vt-duration', ms + 'ms');
    html.setProperty('--stk-vt-easing', easing);
}
function releaseDurationVar() {
    durationVarState.count = Math.max(0, durationVarState.count - 1);
    if (durationVarState.count === 0) {
        const html = document.documentElement.style;
        html.removeProperty('--stk-vt-duration');
        html.removeProperty('--stk-vt-easing');
    }
}

/**
 * View Transitions 动画支持
 * - 实现方式：过渡期间给根容器 .stk-table 临时设置唯一 view-transition-name，使表格整体以独立分组做交叉淡化，
 *   页面其余部分（root 分组）在 CSS 中被静默（见 style.less），四种交互共用同一 withVT 封装。
 * - 全程 opt-in：未开启对应开关时不调用 startViewTransition、不产生任何命名，行为与无动画完全一致。
 * - 降级：浏览器不支持 / prefers-reduced-motion / 无根元素时直接同步执行更新。
 *
 * @param props 组件 props（读取 viewTransition / theme）
 * @param rootRef 根容器 .stk-table 元素引用
 * @param instanceId 组件实例唯一 id，用于命名隔离，防多实例重名
 */
export function useViewTransition(props: any, rootRef: Ref<HTMLElement | undefined>, instanceId: string) {
    /** 归一化配置：boolean | ViewTransitionConfig -> 全字段对象 */
    const vtConfig = computed<ViewTransitionConfig & { duration: number }>(() => {
        const vt = props.viewTransition;
        const conf: ViewTransitionConfig =
            vt === true
                ? { colOrderChange: true, rowOrderChange: true, rowExpand: true, theme: true }
                : vt && typeof vt === 'object'
                  ? vt
                  : {};
        return {
            colOrderChange: false,
            rowOrderChange: false,
            rowExpand: false,
            theme: false,
            duration: 250,
            ...conf,
        };
    });

    const enabledMap: Record<ViewTransitionKey, () => boolean | undefined> = {
        colOrderChange: () => vtConfig.value.colOrderChange,
        rowOrderChange: () => vtConfig.value.rowOrderChange,
        rowExpand: () => vtConfig.value.rowExpand,
        theme: () => vtConfig.value.theme,
    };

    /** 运行环境是否具备 View Transitions 能力（SSR 安全） */
    function isVTSupported(): boolean {
        return typeof document !== 'undefined' && typeof (document as any).startViewTransition === 'function';
    }

    /** 用户系统偏好：减少动态效果 */
    function prefersReducedMotion(): boolean {
        return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    /** 当前实例合法的 view-transition-name（custom-ident 规则见 sanitizeVtIdent） */
    const containerVtName = 'stk-vt-' + sanitizeVtIdent(instanceId);

    /**
     * 本实例进行中的过渡 { transition, el }。
     * 所有权判定：新触发取代旧过渡时，旧过渡的 finished 回调不得清理新过渡写入的状态；
     * el 按过渡记录，组件卸载后依然能在 finished 里回收 detached 节点上的内联样式。
     */
    let active: { transition: ViewTransition; el: HTMLElement } | null = null;

    function cleanup(a: { transition: ViewTransition; el: HTMLElement }) {
        // 计数回收与所有权无关：每次触发都 retain 过一次，必须对应 release
        releaseDurationVar();
        if (active !== a) return; // 已被新触发取代，不越权清理新过渡写入的样式
        active = null;
        a.el.style.removeProperty('view-transition-name');
        a.el.style.removeProperty('--stk-vt-duration');
    }

    const runVT: ViewTransitionRunner = (key, updateFn) => {
        // duration=0 视为禁用动画（与 FLIP 路径语义一致）
        if (!enabledMap[key]() || vtConfig.value.duration === 0 || !isVTSupported() || prefersReducedMotion()) {
            return updateFn();
        }
        const el = rootRef.value;
        // 组件未挂载（无根元素）时直接同步执行
        if (!el) return updateFn();
        // 命名与时长走内联属性，按元素隔离：不同实例元素不同不可能重名，
        // 同元素覆盖赋值幂等，不会与自身旧快照冲突。
        el.style.setProperty('view-transition-name', containerVtName);
        el.style.setProperty('--stk-vt-duration', (vtConfig.value.duration || 250) + 'ms');
        const doc = document as any;
        let transition: ViewTransition;
        const updateCallback = async () => {
            await updateFn();
            // 等待 Vue 渲染落地，保证新快照包含最终 DOM
            await nextTick();
        };
        try {
            retainDurationVar(vtConfig.value.duration ?? 250, vtConfig.value.easing || 'ease');
            try {
                transition = doc.startViewTransition({ update: updateCallback, types: [VT_TYPE] });
            } catch {
                // 极老实现不支持 options 形式时退回回调形式（types 门控失效，仅样式回退）
                transition = doc.startViewTransition(updateCallback);
            }
        } catch (e) {
            // 理论上 startViewTransition 不抛（内部转为 abort），兜底恢复
            console.warn('[stk-table] startViewTransition failed', e);
            el.style.removeProperty('view-transition-name');
            el.style.removeProperty('--stk-vt-duration');
            releaseDurationVar();
            return updateFn();
        }
        // 新触发取代进行中的旧过渡：skipTransition 让旧过渡立即走完，其所有权判定会跳过清理
        if (active) {
            try {
                active.transition.skipTransition();
            } catch {
                /* noop */
            }
        }
        const record = { transition, el };
        active = record;
        // ready 在重名冲突时 reject：跳过动画但保证更新已应用、状态被清理
        transition.ready?.catch(() => {
            try {
                transition.skipTransition();
            } catch {
                /* noop */
            }
        });
        transition.finished.finally(() => cleanup(record)).catch(() => {
            /* finished 本身可能 reject（如 abort），忽略 */
        });
        return transition.updateCallbackDone;
    };

    /**
     * 受控主题：theme 开关开启时，主题切换先经快照过渡再落到 DOM（watch 默认 pre flush，回调先于子组件重渲染，旧画面得以保留到过渡捕获）。
     * 未开启时 appliedTheme 与 props.theme 实时一致（行为与现状完全相同）。
     */
    const appliedTheme = shallowRef<string>(props.theme);

    watch(
        () => props.theme,
        (newTheme: string) => {
            if (vtConfig.value.theme) {
                runVT('theme', () => {
                    appliedTheme.value = newTheme;
                });
            } else {
                appliedTheme.value = newTheme;
            }
        },
    );

    onBeforeUnmount(() => {
        if (active) {
            // skip 后 finished 会走 cleanup 完成样式与计数回收
            try {
                active.transition.skipTransition();
            } catch {
                /* noop */
            }
        }
    });

    return [vtConfig, runVT, appliedTheme] as const;
}

/**
 * 将任意字符串转为合法 custom-ident 片段：仅保留 [a-zA-Z0-9_-]（不以数字/连字符开头），
 * 非法字符转下划线并附加短哈希防碰撞；合法原样返回。
 */
export function sanitizeVtIdent(raw: unknown): string {
    const str = String(raw ?? '');
    const safe = str.replace(/[^a-zA-Z0-9_-]/g, '_');
    if (safe === str && /^[a-zA-Z_-]/.test(str)) return str;
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
    }
    return safe + '_' + (hash >>> 0).toString(36);
}
