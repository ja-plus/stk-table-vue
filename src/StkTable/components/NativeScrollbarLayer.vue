<template>
    <div
        class="stk-sb-native-layer"
        :class="{ 'has-corner': range.x && range.y && range.verticalSize && range.horizontalSize }"
        :style="{
            '--stk-sb-native-height': `${range.height}px`,
            '--stk-sb-native-x-box': `${(range.horizontalSize || 16) + 1}px`,
            '--stk-sb-native-y-box': `${(range.verticalSize || 16) + 1}px`,
        }"
        aria-hidden="true"
    >
        <div
            v-if="range.x"
            ref="nativeX"
            class="stk-sb-native horizontal"
            tabindex="-1"
            @scroll="onScroll($event, 'x')"
        >
            <div :style="{ width: `calc(100% + ${range.x}px)`, height: '1px' }"></div>
        </div>
        <div
            v-if="range.y"
            ref="nativeY"
            class="stk-sb-native vertical"
            :class="{ 'has-corner': range.x }"
            tabindex="-1"
            @scroll="onScroll($event, 'y')"
        >
            <div :style="{ height: `calc(100% + ${range.y}px)`, width: '1px' }"></div>
        </div>
    </div>
</template>

<script setup lang="ts" vapor>
import { onBeforeUnmount, ref, watch } from 'vue';

defineProps<{
    /** 代理滚动区的可滚动范围与尺寸 */
    range: { x: number; y: number; height: number; verticalSize: number; horizontalSize: number };
}>();

const emit = defineEmits<{
    /** 代理滚动区发生滚动 */
    (e: 'scroll', ev: Event, axis: 'x' | 'y'): void;
    /** 代理滚动区 DOM 挂载/卸载，供父组件同步滚动位置 */
    (e: 'native-refs', refs: { x?: HTMLDivElement; y?: HTMLDivElement }): void;
}>();

const nativeX = ref<HTMLDivElement>();
const nativeY = ref<HTMLDivElement>();

function onScroll(e: Event, axis: 'x' | 'y') {
    emit('scroll', e, axis);
}

// 滚动区由 v-if 按范围挂载/卸载，DOM 变化后把引用交给父组件（useScrollbar 据此同步位置）
watch(
    [nativeX, nativeY],
    () => emit('native-refs', { x: nativeX.value, y: nativeY.value }),
    { flush: 'post' },
);
onBeforeUnmount(() => emit('native-refs', {}));
</script>
