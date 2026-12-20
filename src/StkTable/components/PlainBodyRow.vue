<template>
    <tr>
        <td v-for="{ col, key, className, style } in cells" :key="key" :data-col-key="key" :class="className" :style="style">
            <div class="table-cell-wrapper" tabindex="-1" :title="row[col.dataIndex] || ''">
                {{ row[col.dataIndex] != null ? row[col.dataIndex] : getEmptyCellText(col, row) }}
            </div>
        </td>
    </tr>
</template>

<script setup lang="ts" vapor>
import type { PrivateRowDT, StkTableColumn } from '../types';

defineProps<{
    row: PrivateRowDT;
    cells: { col: StkTableColumn<PrivateRowDT>; key: string; className: string; style: string | undefined }[];
    getEmptyCellText: (col: StkTableColumn<PrivateRowDT>, row: PrivateRowDT) => string;
    /** 数据源刷新时，即使复用了同一个行对象，也要重新读取行内数据。 */
    dataSourceVersion: readonly unknown[];
}>();
</script>
