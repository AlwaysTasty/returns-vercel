<template>
  <BaseModal title="Set Timestamp" @close="$emit('close')">
    <div class="picker-body">
      <WheelPicker v-model="selectedDate" class="wheel-date" :items="dateItems" label="Date" />
      <WheelPicker v-model="selectedHour" class="wheel-time" :items="hourItems" label="Hour" />
      <WheelPicker v-model="selectedMinute" class="wheel-time" :items="minuteItems" label="Minute" />
    </div>
    <template #footer>
      <button class="btn btn-secondary" @click="$emit('close')">Cancel</button>
      <button class="btn btn-primary" @click="save">Save</button>
    </template>
  </BaseModal>
</template>

<script setup>
import { ref } from 'vue';
import BaseModal from './BaseModal.vue';
import WheelPicker from './WheelPicker.vue';
import { fromDateValue, toDateValue } from '../utils/dates.js';

const props = defineProps({ initialDate: { type: Date, required: true } });
const emit = defineEmits(['close', 'update']);

const selectedDate = ref(toDateValue(props.initialDate));
const selectedHour = ref(props.initialDate.getHours());
const selectedMinute = ref(props.initialDate.getMinutes());

// Every day from one year ago to one year from now
const today = new Date();
const dateItems = Array.from({ length: 731 }, (_, i) => {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i - 365);
  const label = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  return { label: i === 365 ? `Today, ${label}` : label, value: toDateValue(date) };
});
const numberItems = (length) => Array.from({ length }, (_, i) => ({ label: String(i).padStart(2, '0'), value: i }));
const hourItems = numberItems(24);
const minuteItems = numberItems(60);

const save = () => {
  emit('update', fromDateValue(selectedDate.value, selectedHour.value, selectedMinute.value));
  emit('close');
};
</script>

<style scoped>
.picker-body { display: flex; gap: 8px; padding: 16px 20px; }
.wheel-date { flex: 2; }
.wheel-time { flex: 1; }
</style>
