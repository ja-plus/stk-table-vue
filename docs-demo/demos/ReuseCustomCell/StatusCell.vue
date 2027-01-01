<script lang="ts">
let nextInstance = 0;
</script>

<script setup lang="ts">
defineProps<{ cellValue: string }>();
// 编号只在创建实例时分配，换行时可观察是否发生了重新挂载。
const instance = ++nextInstance;
</script>

<template>
    <div :data-instance="instance">{{ cellValue }} · #{{ instance }}</div>
</template>
