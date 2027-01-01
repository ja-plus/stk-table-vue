<script setup lang="ts">
import { ref } from 'vue';
import { reuseCustomCell, type StkTableColumn } from '../../../src/StkTable';
import StkTable from '../../StkTable.vue';
import StatusCell from './StatusCell.vue';

const table = ref<InstanceType<typeof StkTable>>();
const rows = Array.from({ length: 500 }, (_, id) => ({ id, status: id % 2 ? 'Open' : 'Closed' }));
const columns: StkTableColumn<(typeof rows)[number]>[] = [
    { title: 'ID', dataIndex: 'id', width: 70 },
    { title: 'Default', key: 'normal', dataIndex: 'status', customCell: StatusCell },
    { title: 'reuseCustomCell', key: 'reuse', dataIndex: 'status', customCell: reuseCustomCell(StatusCell) },
];
</script>

<template>
    <button type="button" class="btn" @click="table?.scrollTo({ top: 0 })">ID 0</button>
    <button type="button" class="btn" @click="table?.scrollTo({ top: 2800 })">ID 100</button>
    <StkTable ref="table" style="height: 280px" virtual row-key="id" :row-height="28" :columns="columns" :data-source="rows" />
</template>
