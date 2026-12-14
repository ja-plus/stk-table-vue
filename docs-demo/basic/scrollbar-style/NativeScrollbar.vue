<template>
    <div style="padding: 20px">
        <StkTable
            style="height: 200px"
            virtual
            virtual-x
            row-key="id"
            :scrollbar="{ mode: 'native' }"
            :columns="columns"
            :data-source="dataSource"
        ></StkTable>
    </div>
</template>

<script setup lang="ts">
import StkTable from '../../StkTable.vue';
import { useI18n } from '../../hooks/useI18n';

const { t } = useI18n();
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
</script>
