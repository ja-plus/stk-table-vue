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
    colResize: false,
    theme: true,
});
const duration = ref(250);
const virtual = ref(true);
const virtualX = ref(true);

const viewTransition = computed<ViewTransitionConfig>(() => ({ ...switches.value, duration: duration.value }));

const columns = ref<StkTableColumn<any>[]>([
    { dataIndex: '', key: 'dragRow', type: 'dragRow', title: '', width: 40 },
    { dataIndex: '', key: 'expand', type: 'expand', title: '', width: 40 },
    { title: t('name'), dataIndex: 'name', width: 100 },
    { title: t('age'), dataIndex: 'age', width: 60 },
    { title: t('gender'), dataIndex: 'gender', width: 80 },
    { title: t('address'), dataIndex: 'address', width: 200 },
    { title: t('email'), dataIndex: 'email', width: 200 },
    { title: t('company'), dataIndex: 'company', width: 180 },
    { title: t('phone'), dataIndex: 'phone', width: 140 },
]);

const dataSource = ref(
    new Array(50).fill(0).map((_, index) => ({
        name: `Name ${index}`,
        age: 18 + (index % 30),
        address: `Address ${index} ${'Long text'.repeat(index % 4)}`,
        gender: index % 2 ? 'male' : 'female',
        email: `user${index}@example.com`,
        company: `Company ${index % 8 + 1}`,
        phone: `555-01${String(index).padStart(2, '0')}`,
    })),
);
</script>
<template>
    <div>
        <div class="vt-controls">
            <CheckItem v-model="switches.colOrderChange" :text="t('viewTransition.colOrderChange')"></CheckItem>
            <CheckItem v-model="switches.rowOrderChange" :text="t('viewTransition.rowOrderChange')"></CheckItem>
            <CheckItem v-model="switches.rowExpand" :text="t('viewTransition.rowExpand')"></CheckItem>
            <CheckItem v-model="switches.colResize" :text="t('viewTransition.colResize')"></CheckItem>
            <CheckItem v-model="switches.theme" :text="t('viewTransition.theme')"></CheckItem>
            <CheckItem v-model="virtualX" :text="t('viewTransition.virtualX')"></CheckItem>
            <CheckItem v-model="virtual" :text="t('viewTransition.virtualY')"></CheckItem>
            <label class="vt-duration">
                {{ t('viewTransition.duration') }}
                <input class="input" v-model.number="duration" type="number" min="0" step="50" style="width: 64px" />
                ms
            </label>
        </div>
        <StkTable
            v-model:columns="columns"
            row-key="name"
            style="height: 400px"
            :virtual="virtual"
            :virtual-x="virtualX"
            :view-transition="viewTransition"
            header-drag
            col-resizable
            show-overflow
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
</style>
