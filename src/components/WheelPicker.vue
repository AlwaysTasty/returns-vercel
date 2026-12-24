<template>
  <!-- Drag it, scroll it, click a value, or use the arrow keys. -->
  <div
    ref="wheel"
    class="wheel"
    role="spinbutton"
    tabindex="0"
    :aria-label="label"
    :aria-valuenow="selectedIndex"
    :aria-valuemin="0"
    :aria-valuemax="items.length - 1"
    :aria-valuetext="items[selectedIndex]?.label"
    @pointerdown="startDrag"
    @pointermove="drag"
    @pointerup="endDrag"
    @pointercancel="endDrag"
    @wheel.prevent="scroll"
    @keydown="handleKey"
  >
    <div class="selection"></div>
    <div class="wheel-list" :class="{ dragging: isDragging }" :style="{ transform: `translateY(${offset}px)` }">
      <div v-for="item in items" :key="item.value" class="wheel-item">{{ item.label }}</div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';

const ITEM_HEIGHT = 40;
const ITEMS_ABOVE = 2; // Five are visible, and the selected one is in the middle.

const props = defineProps({
  items: { type: Array, required: true },
  modelValue: { type: [String, Number], required: true },
  label: { type: String, required: true },
});
const emit = defineEmits(['update:modelValue']);

const wheel = ref(null);
const isDragging = ref(false);
const dragStart = ref(0);
const dragged = ref(0);

const selectedIndex = computed(() => Math.max(0, props.items.findIndex((item) => item.value === props.modelValue)));
const offset = computed(() => dragged.value - selectedIndex.value * ITEM_HEIGHT);

const select = (index) => {
  const inRange = Math.max(0, Math.min(props.items.length - 1, index));
  emit('update:modelValue', props.items[inRange].value);
};

const startDrag = (event) => {
  wheel.value.setPointerCapture(event.pointerId);
  isDragging.value = true;
  dragStart.value = event.clientY;
};
const drag = (event) => {
  if (isDragging.value) dragged.value = event.clientY - dragStart.value;
};
const endDrag = (event) => {
  if (!isDragging.value) return;
  isDragging.value = false;
  const distance = dragged.value;
  dragged.value = 0;
  if (Math.abs(distance) > 4) {
    select(selectedIndex.value - Math.round(distance / ITEM_HEIGHT));
  } else if (event.type === 'pointerup') {
    const row = Math.floor((event.clientY - wheel.value.getBoundingClientRect().top) / ITEM_HEIGHT);
    select(selectedIndex.value + row - ITEMS_ABOVE);
  }
};

// One notch of a mouse wheel moves one step. Touchpads send many small amounts, which add up.
let scrolled = 0;
const scroll = (event) => {
  scrolled += event.deltaMode === 0 ? event.deltaY : event.deltaY * ITEM_HEIGHT;
  if (Math.abs(scrolled) < 50) return;
  select(selectedIndex.value + Math.sign(scrolled));
  scrolled = 0;
};

const KEY_STEPS = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 };
const handleKey = (event) => {
  if (!(event.key in KEY_STEPS)) return;
  event.preventDefault();
  select(selectedIndex.value + KEY_STEPS[event.key]);
};
</script>

<style scoped>
.wheel { position: relative; height: 200px; overflow: hidden; cursor: grab; touch-action: none; user-select: none; }
.wheel:active { cursor: grabbing; }
.selection { position: absolute; inset: 80px 0; background-color: var(--raised); border: 1px solid var(--field-line); border-radius: var(--radius); }
.wheel-list { position: relative; padding: 80px 0; transition: transform 0.16s var(--ease); }
.wheel-list.dragging { transition: none; }
.wheel-item { height: 40px; line-height: 40px; text-align: center; font-family: var(--mono); font-size: 16px; white-space: nowrap; }
/* Fade the values that are not selected */
.wheel::before, .wheel::after { content: ''; position: absolute; left: 0; right: 0; z-index: 1; height: 80px; pointer-events: none; }
.wheel::before { top: 0; background: linear-gradient(var(--panel), transparent); }
.wheel::after { bottom: 0; background: linear-gradient(transparent, var(--panel)); }
</style>
