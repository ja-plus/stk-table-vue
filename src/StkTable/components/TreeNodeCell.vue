<template>
    <div class="stk-tree-cell" :title="row[col.dataIndex] || ''">
        <TreeIndent :level="level ?? 0" :show-guide="showGuide" :offset="offset" />
        <TreeFoldIcon :expandable="expandable" :loading="treeLoading" :expanded="treeExpanded" />
        <span>
            {{ cellValue ?? row[col.dataIndex] ?? '' }}
        </span>
    </div>
</template>

<script setup lang="ts" vapor>
import type { CustomCellProps } from '../types';
import TreeFoldIcon from './TreeFoldIcon.vue';
import TreeIndent from './TreeIndent.vue';

// Vue 2.7 的 SFC 编译器需要字面量声明，字段类型仍取自公开的单元格契约。
defineProps<{
    row: CustomCellProps<any>['row'];
    col: CustomCellProps<any>['col'];
    cellValue: any;
    rowIndex: number;
    colIndex: number;
    expanded?: CustomCellProps<any>['expanded'];
    treeExpanded?: boolean;
    level?: number;
    expandable?: boolean;
    treeLoading?: boolean;
    showGuide?: boolean;
    /** 引导线左偏移量，不影响缩进与标签 */
    offset?: string;
}>();
</script>
