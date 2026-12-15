<template>
    <div style="padding: 20px">
        <div class="scrollbar-controls">
            <RadioGroup v-model="mode" :text="tControl('mode')" :options="modeOptions"></RadioGroup>
            <label><input v-model="overflowX" type="checkbox" /> {{ tControl('horizontal') }}</label>
            <label><input v-model="overflowY" type="checkbox" /> {{ tControl('vertical') }}</label>
            <label v-if="mode === 'native-proxy'">
                <input v-model="cssScrollbar" type="checkbox" /> {{ tControl('cssScrollbar') }}
            </label>
            <RangeInput
                v-if="mode === 'dom'"
                v-model="sbWidth"
                min="4"
                max="24"
                :label="tControl('width')"
                suffix="px"
            ></RangeInput>
            <RangeInput
                v-if="mode === 'dom'"
                v-model="sbHeight"
                min="4"
                max="24"
                :label="tControl('height')"
                suffix="px"
            ></RangeInput>
        </div>
        <StkTable
            style="height: 200px"
            :class="{ 'css-scrollbar': mode === 'native-proxy' && cssScrollbar }"
            virtual
            virtual-x
            row-key="id"
            :scrollbar="{ mode, width: sbWidth, height: sbHeight }"
            :columns="visibleColumns"
            :data-source="visibleRows"
        ></StkTable>
    </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { ScrollbarMode } from '../../../src/StkTable';
import StkTable from '../../StkTable.vue';
import RadioGroup from '../../components/RadioGroup.vue';
import RangeInput from '../../components/RangeInput.vue';
import { useI18n } from '../../hooks/useI18n';

const { t } = useI18n();
const { t: tControl } = useI18n({
    zh: {
        mode: '滚动条模式',
        horizontal: '横向溢出',
        vertical: '纵向溢出',
        cssScrollbar: 'CSS 定义滚动条样式',
        width: '垂直滚动条宽度',
        height: '水平滚动条高度',
        default: '默认',
    },
    en: {
        mode: 'Scrollbar mode',
        horizontal: 'Horizontal overflow',
        vertical: 'Vertical overflow',
        cssScrollbar: 'CSS-defined scrollbar styles',
        width: 'Vertical scrollbar width',
        height: 'Horizontal scrollbar height',
        default: 'default',
    },
    ja: {
        mode: 'スクロールバーのモード',
        horizontal: '横方向にオーバーフロー',
        vertical: '縦方向にオーバーフロー',
        cssScrollbar: 'CSS 定義のスクロールバースタイル',
        width: '垂直スクロールバーの幅',
        height: '水平スクロールバーの高さ',
        default: 'デフォルト',
    },
    ko: {
        mode: '스크롤바 모드',
        horizontal: '가로 넘침',
        vertical: '세로 넘침',
        cssScrollbar: 'CSS 정의 스크롤바 스타일',
        width: '수직 스크롤바 너비',
        height: '수평 스크롤바 높이',
        default: '기본값',
    },
});
const modes: ScrollbarMode[] = ['native', 'dom', 'native-proxy'];
const modeOptions = computed(() =>
    modes.map((m) => ({ label: m === 'native' ? `${m} (${tControl('default')})` : m, value: m })),
);
const mode = ref<ScrollbarMode>('native-proxy');
const overflowX = ref(true);
const overflowY = ref(true);
const cssScrollbar = ref(false);
const sbWidth = ref(8);
const sbHeight = ref(8);
const columns = [
    { dataIndex: 'id', title: t('ID'), width: 80 },
    { dataIndex: 'name', title: t('Name'), width: 120 },
    { dataIndex: 'age', title: t('Age'), width: 80 },
    { dataIndex: 'email', title: t('Email'), width: 200 },
    { dataIndex: 'address', title: t('Address'), width: 250 },
    { dataIndex: 'phone', title: t('Phone'), width: 150 },
    { dataIndex: 'company', title: t('Company'), width: 200 },
    { dataIndex: 'department', title: t('Department'), width: 150 },
];
const dataSource = Array.from({ length: 100 }, (_, i) => ({
    id: i + 1,
    name: `Name${i + 1}`,
    age: 20 + (i % 40),
    email: `user${i + 1}@example.com`,
    address: `Address${i + 1}`,
    phone: String(13800000000 + i),
    company: `Company${i + 1}`,
    department: `Department${i + 1}`,
}));
const visibleColumns = computed(() => (overflowX.value ? columns : columns.slice(0, 1)));
const visibleRows = computed(() => (overflowY.value ? dataSource : dataSource.slice(0, 2)));
</script>

<style scoped>
.scrollbar-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 16px;
    margin-bottom: 12px;
}

.css-scrollbar {
    --demo-sb-thumb-color: #b0b0b0;
    --demo-sb-thumb-hover-color: #888;
}

.css-scrollbar.dark {
    --demo-sb-thumb-color: #5d6064;
    --demo-sb-thumb-hover-color: #727782;
}

/* 主表原生滚动条（mode: native） */
.css-scrollbar::-webkit-scrollbar,
/* 代理滚动区是子元素，proxy 模式下主表自身的滚动条是隐藏的 */
.css-scrollbar :deep(.stk-sb-native)::-webkit-scrollbar {
    width: 8px;
    height: 8px;
}

.css-scrollbar::-webkit-scrollbar-thumb,
.css-scrollbar :deep(.stk-sb-native)::-webkit-scrollbar-thumb {
    border-radius: 4px;
    border: 2px solid transparent;
    box-shadow: inset 0 0 0 4px var(--demo-sb-thumb-color);
}

.css-scrollbar::-webkit-scrollbar-thumb:hover,
.css-scrollbar :deep(.stk-sb-native)::-webkit-scrollbar-thumb:hover {
    box-shadow: inset 0 0 0 4px var(--demo-sb-thumb-hover-color);
}

.css-scrollbar :deep(.stk-sb-native-layer.has-corner .stk-sb-native.horizontal) {
    box-shadow: none;
}

.css-scrollbar::-webkit-scrollbar-track,
.css-scrollbar :deep(.stk-sb-native)::-webkit-scrollbar-track,
.css-scrollbar::-webkit-scrollbar-corner,
.css-scrollbar :deep(.stk-sb-native)::-webkit-scrollbar-corner {
    background-color: transparent;
}
</style>
