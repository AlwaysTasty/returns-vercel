<template>
  <div>
    <section class="section">
      <div class="section-header">
        <h2>Returns Calculator</h2>
        <button class="btn btn-secondary" @click="resetForm">Reset Data</button>
      </div>

      <div class="terminals-grid">
        <div v-for="(terminal, index) in terminals" :key="index" class="terminal-card">
          <div class="terminal-selector-group">
            <label class="field-label" :for="`terminal-select-${index}`">Terminal</label>
            <select :id="`terminal-select-${index}`" v-model="terminal.selectedTerminal">
              <option v-for="option in terminalOptions" :key="option" :value="option">{{ option }}</option>
            </select>
          </div>

          <div class="input-grid">
            <div v-for="field in numberFields" :key="field.key" class="input-group">
              <label class="field-label" :for="`${field.key}-${index}`">{{ field.label }}</label>
              <input :id="`${field.key}-${index}`" v-model.number="terminal[field.key]" type="number" inputmode="numeric" min="0" placeholder="0">
            </div>
            <div class="input-group">
              <label class="field-label" :for="`rgcFlights-${index}`">RGC Flights</label>
              <div class="stepper">
                <button aria-label="One less RGC flight" @click="terminal.rgcFlights = Math.max(0, terminal.rgcFlights - 1)">−</button>
                <input :id="`rgcFlights-${index}`" v-model.number="terminal.rgcFlights" type="number" min="0" readonly>
                <button aria-label="One more RGC flight" @click="terminal.rgcFlights++">+</button>
              </div>
            </div>
            <div class="input-group full-width">
              <label class="field-label" :for="`muslimCountries-${index}`">Muslim Countries</label>
              <textarea :id="`muslimCountries-${index}`" v-model="terminal.muslimCountries" rows="1"></textarea>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <h3>Overall Summary</h3>
      <dl class="summary-grid">
        <div><dt class="field-label">Total Flights</dt><dd>{{ globalTotals.totalFlights }}</dd></div>
        <div><dt class="field-label">Total Bags</dt><dd>{{ globalTotals.allTotalBags }}</dd></div>
        <div><dt class="field-label">Total People</dt><dd>{{ globalTotals.allPeople }}</dd></div>
      </dl>

      <h4>Terminal Breakdown</h4>
      <table class="data-table breakdown">
        <thead><tr><th>Terminal</th><th>Flights</th><th>People</th><th>Total Bags</th></tr></thead>
        <tbody>
          <tr v-for="(terminal, index) in terminals" :key="index">
            <td class="terminal-name">{{ terminal.selectedTerminal }}</td>
            <td>{{ terminalTotals[index].totalFlights }}</td>
            <td>{{ terminal.people || 0 }}</td>
            <td>{{ terminalTotals[index].totalBags }}</td>
          </tr>
        </tbody>
      </table>

      <div class="actions">
        <button class="btn btn-secondary" @click="copySummary">Copy Summary</button>
        <button class="btn btn-primary" :disabled="isUploading" @click="uploadReturns">
          {{ isUploading ? 'Uploading...' : 'Upload Returns' }}
        </button>
        <StatusMessage class="upload-status" :message="uploadStatus" :type="statusType" />
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { storage } from '../services/firebase';
import { useStatus } from '../composables/useStatus';
import { ref as storageRef, uploadString } from 'firebase/storage';
import {
  TERMINAL_OPTIONS as terminalOptions, buildNotificationBody, buildReportCsv, buildSummaryText,
  createDefaultTerminals, getGlobalTotals, getReportPath, getTerminalTotals,
} from '../utils/returns.js';
import StatusMessage from '../components/StatusMessage.vue';

const localStorageKey = 'returnsCalculatorData';

// --- State and Initial Setup ---
const numberFields = [
  { key: 'bca1', label: 'BCA 1' },
  { key: 'bca2', label: 'BCA 2' },
  { key: 'bca3', label: 'BCA 3' },
  { key: 'rgcBags', label: 'RGC Bags' },
  { key: 'people', label: 'People' },
];
const terminals = ref(createDefaultTerminals());
const isUploading = ref(false);
const { statusMessage: uploadStatus, statusType, setStatus: setUploadStatus } = useStatus();

// --- What was typed stays in this browser until Reset Data ---
onMounted(() => {
  const savedData = localStorage.getItem(localStorageKey);
  if (savedData) {
    try {
      const parsedData = JSON.parse(savedData);
      if (Array.isArray(parsedData) && parsedData.length === 3 && parsedData[0].hasOwnProperty('selectedTerminal')) {
        terminals.value = parsedData;
      }
    } catch (e) {
      console.error("Error parsing saved data from localStorage.", e);
      localStorage.removeItem(localStorageKey);
    }
  }
});

watch(terminals, (newTerminalsData) => {
  localStorage.setItem(localStorageKey, JSON.stringify(newTerminalsData));
}, { deep: true });

// --- Computed Properties ---
const terminalTotals = computed(() => terminals.value.map(getTerminalTotals));
const globalTotals = computed(() => getGlobalTotals(terminals.value));

// --- Methods ---
const sendBrowserNotification = () => {
  // 1. Check if the browser supports notifications
  if (!("Notification" in window)) {
    console.log("This browser does not support desktop notification.");
    return;
  }

  // 2. Check if permission has already been granted
  if (Notification.permission === "granted") {
    createNotification();
  }
  
  // 3. If permission hasn't been granted, ask for it
  else if (Notification.permission !== "denied") {
    Notification.requestPermission().then((permission) => {
      // If the user accepts, create a notification
      if (permission === "granted") {
        createNotification();
      }
    });
  }
  // If permission is denied, we can't do anything.
};

const createNotification = () => {
  try {
    new Notification("Terminal Summary Copied!", {
      body: buildNotificationBody(terminals.value),
      icon: '/plane.svg',
      badge: '/plane.svg', // For mobile notifications
    });
  } catch (error) {
    // Chrome on Android refuses this kind of notification. The copy itself still worked.
    console.warn("Could not show a notification:", error);
  }
};

const uploadReturns = async () => {
  const csvContent = buildReportCsv(terminals.value);
  if (!csvContent && !confirm('Nothing has been entered. This will save an empty report and replace any report already uploaded for the day. Upload anyway?')) return;

  isUploading.value = true;
  setUploadStatus('Uploading...', 'info', 0);
  try {
    await uploadString(storageRef(storage, getReportPath()), csvContent, 'raw', { contentType: 'text/csv' });
    setUploadStatus('Successfully uploaded!', 'success');
  } catch (error) {
    console.error("Upload failed:", error);
    setUploadStatus('Upload failed.', 'error');
  } finally {
    isUploading.value = false;
  }
};

const resetForm = () => {
  if (confirm('Are you sure you want to clear all entered data?')) {
    localStorage.removeItem(localStorageKey);
    terminals.value = createDefaultTerminals();
    setUploadStatus('Form has been reset.', 'info');
  }
};

const copySummary = () => {
  navigator.clipboard.writeText(buildSummaryText(terminals.value))
    .then(() => {
      setUploadStatus('Summary copied!', 'success');
      sendBrowserNotification();
    })
    .catch(() => {
      setUploadStatus('Copy failed.', 'error');
    });
};
</script>

<style scoped>
/* The gap reads as the splitter between three panes */
.terminals-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; background-color: var(--line); }
.terminal-card { background-color: var(--panel); }
.terminal-selector-group { display: flex; align-items: center; justify-content: space-between; padding: 8px 8px 8px 12px; }
.terminal-selector-group select { width: 72px; font-size: 16px; font-weight: 700; color: var(--accent); cursor: pointer; }
.terminal-selector-group option { color: var(--text); }

/* The fields are the cells of a grid. Each field fills its cell, so a click
   anywhere in the cell, label included, lands in the field. */
.input-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; padding: 1px 0; background-color: var(--field-line); }
.input-group { position: relative; background-color: var(--field); }
.input-group.full-width { grid-column: 1 / -1; }
.input-group .field-label { position: absolute; top: 6px; left: 12px; z-index: 1; pointer-events: none; }
.input-group :is(input, textarea) { display: block; height: 60px; padding: 24px 12px 6px; font-size: 18px; line-height: 28px; border: 0; border-radius: 0; }
.input-group textarea { min-height: 60px; }
.input-group :is(input, textarea):focus { outline-offset: -2px; }
@media (hover: hover) { .input-group :is(input, textarea):hover { background-color: var(--panel); } }

input[type="number"] { appearance: textfield; }
input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { appearance: none; margin: 0; }

.stepper { display: flex; padding-top: 24px; }
.stepper input { height: 36px; min-width: 0; min-height: 0; padding: 0; text-align: center; }
.stepper button { flex: 0 0 44px; font: 18px/1 var(--mono); color: var(--accent); background-color: var(--raised); border: 0; cursor: pointer; touch-action: manipulation; }
.stepper button:focus-visible { outline-offset: -2px; }
@media (hover: hover) { .stepper button:hover { background-color: var(--raised-hover); } }

.summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; }
.summary-grid div { padding: 8px 12px; }
.summary-grid div + div { border-left: 1px solid var(--line); }
.summary-grid dd { margin: 0; font: 600 32px/40px var(--mono); }

.section > h4 { border-top: 1px solid var(--line); }
.breakdown { table-layout: fixed; }
.breakdown :is(th, td):not(:first-child) { text-align: right; }
.breakdown th { background-color: transparent; }
.terminal-name { font-weight: 700; color: var(--accent); }

.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 12px; }

@media (max-width: 900px) {
  .terminals-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 768px), (pointer: coarse) {
  .input-group :is(input, textarea) { height: 68px; }
  .stepper input { height: 44px; }
  .stepper button { flex-basis: 48px; }
}
@media (max-width: 560px) {
  .actions .btn { flex: 1; }
  .upload-status { flex-basis: 100%; }
}
</style>
