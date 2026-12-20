<template>
    <div
        class="stk-sb-thumb"
        :class="direction"
        :style="
            direction === 'vertical'
                ? `height:${state.h}px;transform:translateY(${state.t}px)`
                : `width:${state.w}px;transform:translateX(${state.l}px)`
        "
        @mousedown="onDragStart"
        @touchstart.passive="onDragStart"
    ></div>
</template>

<script setup lang="ts" vapor>
defineProps<{
    /** 滑块方向 */
    direction: 'vertical' | 'horizontal';
    /** 滑块几何：h/w 为长度，t/l 为偏移 */
    state: { h: number; w: number; t: number; l: number };
}>();

const emit = defineEmits<{
    /** 按下滑块，开始拖拽 */
    (e: 'drag-start', ev: MouseEvent | TouchEvent): void;
}>();

function onDragStart(e: MouseEvent | TouchEvent) {
    emit('drag-start', e);
}
</script>
