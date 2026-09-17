<script lang="ts" setup>
import { computed, ref } from 'vue';
import StkTable from '../../StkTable.vue';
import { StkTableColumn, ViewTransitionConfig } from '@/StkTable/index';
import CheckItem from '../../components/CheckItem.vue';
import { useI18n } from '../../hooks/useI18n/index';

const { t } = useI18n();

const switches = ref({
    colOrderChange: true,
    rowOrderChange: true,
    rowExpand: true,
    theme: true,
});
const duration = ref(250);
const theme = ref<'light' | 'dark'>('light');

const viewTransition = computed<ViewTransitionConfig>(() => ({ ...switches.value, duration: duration.value }));

const columns = ref<StkTableColumn<any>[]>([
    { dataIndex: '', key: 'dragRow', type: 'dragRow', title: '', width: 40 },
    { dataIndex: '', key: 'expand', type: 'expand', title: '', width: 40 },
    { title: t('name'), dataIndex: 'name', width: 100 },
    { title: t('age'), dataIndex: 'age', width: 60 },
    { title: t('gender'), dataIndex: 'gender', width: 80 },
    { title: t('address'), dataIndex: 'address', width: 200 },
    { title: t('operate'), dataIndex: '', width: 100 },
]);

const dataSource = ref(
    new Array(50).fill(0).map((_, index) => ({
        name: `Name ${index}`,
        age: 18 + (index % 30),
        address: `Address ${index} ${'Long text'.repeat(index % 4)}`,
        gender: index % 2 ? 'male' : 'female',
    })),
);
</script>
<template>
    <div>
        <div class="vt-controls">
            <CheckItem v-model="switches.colOrderChange" :text="t('viewTransition.colOrderChange')"></CheckItem>
            <CheckItem v-model="switches.rowOrderChange" :text="t('viewTransition.rowOrderChange')"></CheckItem>
            <CheckItem v-model="switches.rowExpand" :text="t('viewTransition.rowExpand')"></CheckItem>
            <CheckItem v-model="switches.theme" :text="t('viewTransition.theme')"></CheckItem>
            <label class="vt-duration">
                {{ t('viewTransition.duration') }}
                <input v-model.number="duration" type="number" min="0" step="50" style="width: 64px" />
                ms
            </label>
            <button class="vt-theme-btn" @click="theme = theme === 'light' ? 'dark' : 'light'">
                {{ t('viewTransition.toggleTheme') }}
            </button>
        </div>
        <p class="vt-tip">{{ t('viewTransition.tip') }}</p>
        <StkTable
            v-model:columns="columns"
            row-key="name"
            :theme="theme"
            :view-transition="viewTransition"
            header-drag
            :data-source="dataSource"
            :expand-config="{ height: 80 }"
        >
            <template #expand>
                <div style="padding: 8px">{{ t('viewTransition.expandContent') }}</div>
            </template>
        </StkTable>
    </div>
</template>
<style scoped>
.vt-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    margin-bottom: 4px;
}
.vt-duration {
    display: inline-flex;
    align-items: center;
    gap: 4px;
}
.vt-theme-btn {
    cursor: pointer;
}
.vt-tip {
    margin: 4px 0 8px;
    opacity: 0.7;
    font-size: 13px;
}
</style>
