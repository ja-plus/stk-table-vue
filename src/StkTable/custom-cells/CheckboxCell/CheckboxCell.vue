<template>
    <div class="stk-checkbox-cell">
        <component
            :is="customComponent"
            v-if="customComponent"
            :model-value="checked"
            :checked="checked"
            :indeterminate="indeterminate"
            @update:model-value="handleChange"
            @update:checked="handleChange"
            v-bind="changeBinding"
            @click.stop
        />
        <input
            v-else
            type="checkbox"
            :checked="checked"
            :indeterminate.prop="indeterminate"
            class="stk-checkbox-native"
            @change="handleChange"
            @click.stop
        />
    </div>
</template>

<script lang="ts" setup vapor>
import { computed, watch } from 'vue';

const props = defineProps<{
    /** 当前是否选中 */
    checked?: boolean;
    /** 是否半选状态 */
    indeterminate?: boolean;
    /** 自定义 checkbox 组件（如 Element Plus / Ant Design Vue 的 Checkbox） */
    customComponent?: any;
}>();

const emit = defineEmits<{
    (e: 'change', checked: boolean): void;
}>();

/** 防重保护：部分 UI 库（Element Plus / Arco Design）会同时触发多个事件 */
let _lastValue: boolean | undefined;

// 级联/全选等外部写入改变 checked 时同步防重基准，否则下一次同值 change 会被吞掉（UI 与数据脱节）
watch(
    () => props.checked,
    v => {
        _lastValue = v;
    },
);

/**
 * 组件已声明 update:checked 且未声明 change 事件时，不再传 onChange（如 naive-ui 的 onChange 已废弃；
 * Ant Design Vue 也通过 update:checked 同步）。其他组件保持原有 change 兼容绑定。
 */
const changeBinding = computed(() => {
    const comp = props.customComponent;
    if (!comp) return {};
    const emits = comp.emits;
    const hasDeclaredChange = Array.isArray(emits) ? emits.includes('change') : !!(emits && emits.change);
    if (hasDeclaredChange) return { onChange: handleChange };
    const propsDef = comp.props;
    const hasUpdateChecked =
        (propsDef && (('onUpdate:checked' in propsDef) || ('onUpdateChecked' in propsDef))) ||
        (Array.isArray(emits) ? emits.includes('update:checked') : !!(emits && emits['update:checked']));
    return hasUpdateChecked ? {} : { onChange: handleChange };
});

function handleChange(e: any) {
    let checked: boolean;
    if (typeof e === 'boolean') {
        checked = e;
    } else if (e?.target?.checked !== void 0) {
        checked = e.target.checked;
    } else {
        checked = !!e;
    }
    if (checked === _lastValue) return;
    _lastValue = checked;
    emit('change', checked);
}
</script>
