import { nextTick, onBeforeUnmount, Ref, shallowRef, watch } from 'vue';
import type { ViewTransitionProps } from './types';
import { getTransitionOptions } from './utils/transition';

const TYPE = 'stk-vt';
const NAME = 'view-transition-name';
const DURATION = '--stk-vt-duration';
const EASING = '--stk-vt-easing';
/** 同一文档只有一个当前过渡，由最新过渡管理根元素上的动画参数。 */
let timingOwner: symbol | undefined;
/**
 * 带类型的 View Transition 支持情况缓存。键为探测时的 CSS 对象引用——
 * 测试桩（vi.stubGlobal）会替换该引用，引用变化时自动失效并重测，
 * 生产环境中引用稳定，选择器只解析一次。
 */
let vtSupportCache: { cssRef: unknown; value: boolean } | undefined;

type StartTypedTransition = (options: { update: () => Promise<void>; types: string[] }) => ViewTransition;

/** 仅在支持带类型的 View Transition 时为主题切换播放整表淡化。 */
export function useViewTransition(
    props: ViewTransitionProps & { theme: 'light' | 'dark' },
    rootRef: Ref<HTMLElement | undefined>,
    instanceId: string,
) {
    const appliedTheme = shallowRef(props.theme);
    let stopActive: (() => void) | undefined;
    let revision = 0;

    watch([() => props.theme, () => getTransitionOptions(props.viewTransition, 'theme')], ([theme, options]) => {
        const current = ++revision;
        stopActive?.();
        if (theme === appliedTheme.value) return;

        const el = rootRef.value;
        const cssNow = typeof CSS !== 'undefined' ? CSS : null;
        if (!vtSupportCache || vtSupportCache.cssRef !== cssNow) {
            vtSupportCache = {
                cssRef: cssNow,
                value:
                    cssNow !== null &&
                    typeof document !== 'undefined' &&
                    typeof document.startViewTransition === 'function' &&
                    !!cssNow.supports?.(`selector(:active-view-transition-type(${TYPE}))`),
            };
        }
        if (!el || !options || !vtSupportCache.value) {
            appliedTheme.value = theme;
            return;
        }

        const token = Symbol();
        const pageStyle = document.documentElement.style;
        const style = el.style;
        const previousName = style.getPropertyValue(NAME);
        const previousPriority = style.getPropertyPriority(NAME);
        style.setProperty(NAME, `stk-vt-${instanceId}`);
        timingOwner = token;
        pageStyle.setProperty(DURATION, `${options.duration}ms`);
        pageStyle.setProperty(EASING, options.easing);

        let transition: ViewTransition | undefined;
        function cleanup() {
            if (stopActive === stop) {
                stopActive = undefined;
                style.setProperty(NAME, previousName, previousPriority);
            }
            if (timingOwner === token) {
                timingOwner = undefined;
                pageStyle.removeProperty(DURATION);
                pageStyle.removeProperty(EASING);
            }
        }
        function stop() {
            cleanup();
            transition?.skipTransition();
        }
        function apply() {
            if (current === revision) appliedTheme.value = theme;
        }

        stopActive = stop;
        try {
            // 当前 DOM 类型库只有旧版的回调重载。
            const start = document.startViewTransition as unknown as StartTypedTransition;
            transition = start.call(document, {
                types: [TYPE],
                async update() {
                    apply();
                    await nextTick();
                },
            });
            transition.ready.catch(apply);
            transition.finished.then(cleanup, () => {
                apply();
                cleanup();
            });
        } catch {
            stop();
            apply();
        }
    });

    onBeforeUnmount(() => {
        revision++;
        stopActive?.();
    });

    return appliedTheme;
}
