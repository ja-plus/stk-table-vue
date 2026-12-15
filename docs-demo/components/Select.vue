<script lang="ts" setup generic="T">
const props = withDefaults(
    defineProps<{
        text?: string;
        options: { label: string; value: T }[];
    }>(),
    {
        text: '',
        options: () => [],
    },
);
const emits = defineEmits<{
    (e: 'change', value: T | undefined): void;
}>();
const modelValue = defineModel<T>();

function handleChange() {
    emits('change', modelValue.value);
}
</script>
<template>
    <label class="select-group">
        <span v-if="props.text" class="main-label">{{ props.text }}:</span>
        <span class="select-wrap">
            <select v-model="modelValue" class="select-control" @change="handleChange">
                <option v-for="(option, i) in options" :key="i" :value="option.value">
                    {{ option.label }}
                </option>
            </select>
        </span>
    </label>
</template>
<style scoped>
.select-group {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin: 0 8px;
    vertical-align: middle;
}

.main-label {
    font-weight: bold;
}

.select-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
}

.select-wrap::after {
    position: absolute;
    right: 12px;
    width: 6px;
    height: 6px;
    content: '';
    border-right: 1.5px solid var(--vp-c-text-2);
    border-bottom: 1.5px solid var(--vp-c-text-2);
    pointer-events: none;
    transform: rotate(45deg) translateY(-2px);
}

.select-control {
    padding: 4px 30px 4px 12px;
    font-size: 13px;
    line-height: 1.5;
    color: var(--vp-c-text-1);
    cursor: pointer;
    background-color: var(--vp-c-bg-soft);
    border: 1px solid var(--vp-c-divider);
    border-radius: 6px;
    outline: none;
    appearance: none;
    transition: border-color 0.2s, color 0.2s;
}

.select-control:hover {
    border-color: var(--vp-c-brand-1);
}

.select-control:focus-visible {
    border-color: var(--vp-c-brand-1);
    box-shadow: 0 0 0 2px var(--vp-c-brand-soft);
}

.select-control option {
    color: var(--vp-c-text-1);
    background-color: var(--vp-c-bg-elv);
}
</style>
