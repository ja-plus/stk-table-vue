<template>
    <div class="wc-demo">
        <p class="wc-demo-note">{{ t('wcDemoNote') }}</p>
        <p v-if="loadError" class="wc-demo-error">{{ t('wcLoadFail') }}</p>

        <div class="wc-demo-grid">
            <!-- Basic：标量 attribute + 数组 property + 静态插槽 empty -->
            <section class="wc-demo-item">
                <h4 class="wc-demo-title">{{ t('wcBasicTitle') }}</h4>
                <p class="wc-demo-desc">{{ t('wcBasicDesc') }}</p>
                <div class="wc-demo-actions">
                    <button type="button" class="btn" @click="toggleEmpty">{{ isEmpty ? t('wcRestore') : t('wcClear') }}</button>
                    <button type="button" class="btn" @click="selectThird">{{ t('wcSelectThird') }}</button>
                </div>
                <div ref="basicHost" class="wc-demo-host"></div>
                <p class="wc-demo-status">{{ basicMsg }}</p>
            </section>

            <!-- Sort：detail 是 Vue emit 的参数数组 -->
            <section class="wc-demo-item">
                <h4 class="wc-demo-title">{{ t('wcSortTitle') }}</h4>
                <p class="wc-demo-desc">{{ t('wcSortDesc') }}</p>
                <div class="wc-demo-actions">
                    <button type="button" class="btn" @click="sortAgeAsc">setSorter('age', 'asc')</button>
                </div>
                <div ref="sortHost" class="wc-demo-host"></div>
                <p class="wc-demo-status">{{ sortMsg }}</p>
            </section>

            <!-- VirtualY：宿主尺寸契约 + 实际渲染行数 -->
            <section class="wc-demo-item">
                <h4 class="wc-demo-title">{{ t('wcVirtualTitle') }}</h4>
                <p class="wc-demo-desc">{{ t('wcVirtualDesc') }}</p>
                <div class="wc-demo-actions">
                    <button type="button" class="btn" @click="scrollVirtualMiddle">{{ t('wcScrollMiddle') }}</button>
                </div>
                <div ref="virtualHost" class="wc-demo-host"></div>
                <p class="wc-demo-status">{{ virtualMsg }}</p>
            </section>

            <!-- Theme：theme attribute + --stk-* 变量 + ::part() -->
            <section class="wc-demo-item">
                <h4 class="wc-demo-title">{{ t('wcThemeTitle') }}</h4>
                <p class="wc-demo-desc">{{ t('wcThemeDesc') }}</p>
                <div class="wc-demo-actions">
                    <button type="button" class="btn" @click="toggleTheme">{{ isDarkTheme ? t('wcThemeLight') : t('wcThemeDark') }}</button>
                </div>
                <div ref="themeHost" class="wc-demo-host wc-demo-themed"></div>
            </section>
        </div>
    </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { useI18n } from '../../hooks/useI18n/index';
import { en, ja, ko, zh } from './locale';
import { bootWcTable, countRenderedRows, firstNames, loadWcBundle, makeRows } from './useWcTable';

// 本 demo 的文案是私有的，故传入本地语言包，不动 docs-demo/hooks 的公共包
const { t } = useI18n({ zh, en, ja, ko });

const basicHost = useTemplateRef<HTMLElement>('basicHost');
const sortHost = useTemplateRef<HTMLElement>('sortHost');
const virtualHost = useTemplateRef<HTMLElement>('virtualHost');
const themeHost = useTemplateRef<HTMLElement>('themeHost');

const loadError = ref(false);
const isEmpty = ref(false);
const isDarkTheme = ref(true);
const basicMsg = ref('');
const sortMsg = ref('');
const virtualMsg = ref('');

type AnyEl = HTMLElement & Record<string, any>;
let basicEl: AnyEl | null = null;
let sortEl: AnyEl | null = null;
let virtualEl: AnyEl | null = null;
let themeEl: AnyEl | null = null;
const cleanups: (() => void)[] = [];

/** 事件必须绑在元素自身：WC 派发的 CustomEvent 是 bubbles:false / composed:false */
function on(el: HTMLElement, type: string, handler: (e: CustomEvent) => void) {
    el.addEventListener(type, handler as EventListener);
    cleanups.push(() => el.removeEventListener(type, handler as EventListener));
}

/** 刷新「实际渲染行数」——虚拟滚动是否生效只能看这个数字 */
function measureVirtual() {
    if (!virtualEl) return;
    virtualMsg.value = t('wcRenderedRows').replace('{total}', String((virtualEl as AnyEl).dataSource.length)).replace('{rendered}', String(countRenderedRows(virtualEl)));
}

onMounted(async () => {
    try {
        await loadWcBundle();
    } catch {
        loadError.value = true;
        return;
    }

    // --- Basic ---
    basicEl = bootWcTable(basicHost.value!, {
        rows: 8,
        attributes: { stripe: true, 'row-height': '32' },
        slots: { empty: '⌛ Empty / light DOM slot', customBottom: 'customBottom · light DOM slot' },
    }) as AnyEl;
    on(basicEl, 'current-change', () => (basicMsg.value = t('wcRowSelected')));

    // --- Sort ---
    sortEl = bootWcTable(sortHost.value!, { rows: 30, attributes: { virtual: true } }) as AnyEl;
    on(sortEl, 'sort-change', e => {
        // detail = [col, order, data, sortConfig]，与 Vue 版 emit 的参数顺序一致
        sortMsg.value = t('wcSortResult').replace('{order}', String(e.detail?.[1])).replace('{names}', firstNames(e.detail || [])).replace('{len}', String(e.detail?.length));
    });

    // --- VirtualY ---
    virtualEl = bootWcTable(virtualHost.value!, { rows: 10000, attributes: { virtual: true, scrollbar: true, 'row-height': '28' } }) as AnyEl;
    measureVirtual();
    // 契约名是 stk-scroll；当前产物仍以 Vue 侧同名事件 scroll 派发，两者都监听以保持可用
    for (const name of ['stk-scroll', 'scroll']) on(virtualEl, name, measureVirtual);

    // --- Theme ---
    themeEl = bootWcTable(themeHost.value!, { rows: 20, scalars: { theme: 'dark' }, attributes: { 'row-height': '32', scrollbar: true, virtual: true } }) as AnyEl;
});

onBeforeUnmount(() => {
    cleanups.reverse().forEach(fn => fn());
    cleanups.length = 0;
    // 元素移除即触发 CE 的 disconnectedCallback → Vue app unmount
    for (const host of [basicHost, sortHost, virtualHost, themeHost]) {
        host.value?.replaceChildren();
    }
    basicEl = sortEl = virtualEl = themeEl = null;
});

function toggleEmpty() {
    if (!basicEl) return;
    isEmpty.value = !isEmpty.value;
    basicEl.dataSource = isEmpty.value ? [] : makeRows(8);
}

function selectThird() {
    if (!basicEl) return;
    // rowKey 在 dataSource 之前赋值，故 id 就是真实行键
    basicEl.setCurrentRow('r2'); // 行键为字符串；也可直接传行对象
}

function sortAgeAsc() {
    sortEl?.setSorter('age', 'asc', { silent: false }); // 默认 silent:true 不派发 sort-change
}

function scrollVirtualMiddle() {
    virtualEl?.scrollTo({ top: 100000 });
}

function toggleTheme() {
    if (!themeEl) return;
    isDarkTheme.value = !isDarkTheme.value;
    // 标量 prop：写 attribute 即可（Vue CE 的 MutationObserver 会同步到 prop）
    themeEl.setAttribute('theme', isDarkTheme.value ? 'dark' : 'light');
}
</script>

<style scoped>
.wc-demo-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
    gap: 16px;
}

.wc-demo-item {
    min-width: 0;
    padding: 12px;
    border: 1px solid var(--vp-c-divider);
    border-radius: 8px;
    background: var(--vp-c-bg-soft);
}

.wc-demo-title {
    margin: 0 0 4px;
    font-size: 14px;
    font-weight: 600;
}

.wc-demo-desc {
    margin: 0 0 8px;
    color: var(--vp-c-text-2);
    font-size: 12px;
    line-height: 1.6;
}

.wc-demo-note {
    margin: 0 0 12px;
    color: var(--vp-c-text-2);
    font-size: 13px;
}

.wc-demo-error {
    margin: 0 0 12px;
    padding: 8px 12px;
    font-size: 13px;
    color: var(--vp-c-danger-1);
    background: var(--vp-c-danger-soft);
    border-radius: 6px;
}

.wc-demo-actions {
    margin-bottom: 8px;
}

.wc-demo-status {
    margin: 8px 0 0;
    font-size: 12px;
    color: var(--vp-c-text-2);
}
</style>

<style>
/*
 * ::part() 与 CSS 变量必须写在文档级样式里（scoped 会给选择器追加 [data-v-*]，
 * 对 shadow 内部件无意义），且变量名用 --stk-* 别名层：
 * 组件在 .stk-table 上声明了同名 --border-color 等变量，宿主直接写会被自身声明覆盖。
 */
/*
 * 尺寸契约：宿主必须显式拿到宽高，否则虚拟滚动退化为全量渲染。
 * 元素是 document.createElement 出来的，拿不到 scoped 的 data-v-* 标记，
 * 所以这条规则必须放在非 scoped 的样式块里。
 */
.wc-demo-host stk-table {
    display: block;
    width: 100%;
    height: 260px;
}

.wc-demo-themed {
    --stk-td-bgc: #10161f;
    --stk-th-bgc: #1a2330;
    --stk-border-color: #2b3a4d;
    --stk-th-color: #9fd3ff;
    --stk-highlight-color: #ffb84d;
}

/* ::part() 必须写在自定义元素自身上，而不是它的祖先容器 */
.wc-demo-themed stk-table::part(scrollbar) {
    background: #ff6b6b;
    opacity: 1;
}
</style>
