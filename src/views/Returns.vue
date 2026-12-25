<template>
  <div>
    <section class="section">
      <div class="section-header">
        <h2>Returns Calculator</h2>
        <button class="btn btn-secondary" @click="resetForm">Reset Data</button>
      </div>

      <div class="terminals-grid panel">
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
        <div><dt>Total Flights</dt><dd>{{ globalTotals.totalFlights }}</dd></div>
        <div><dt>Total Bags</dt><dd>{{ globalTotals.allTotalBags }}</dd></div>
        <div><dt>Total People</dt><dd>{{ globalTotals.allPeople }}</dd></div>
      </dl>

      <h4>Terminal Breakdown</h4>
      <ul class="breakdown">
        <li v-for="(terminal, index) in terminals" :key="index">
          <span><span class="terminal-badge">{{ terminal.selectedTerminal }}</span></span>
          <span><span class="muted">Flights:</span> {{ terminalTotals[index].totalFlights }}</span>
          <span><span class="muted">People:</span> {{ terminal.people || 0 }}</span>
          <span><span class="muted">Total Bags:</span> {{ terminalTotals[index].totalBags }}</span>
        </li>
      </ul>

      <div class="actions">
        <button class="btn btn-secondary" @click="copySummary">Copy Summary</button>
        <button class="btn btn-primary" :disabled="isUploading" @click="uploadReturns">
          {{ isUploading ? 'Uploading...' : 'Upload Returns' }}
        </button>
      </div>
      <StatusMessage class="upload-status" :message="uploadStatus" :type="statusType" />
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
.terminals-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.terminal-card { padding: 20px 24px 24px; }
.terminal-card + .terminal-card { border-left: 1px solid var(--line); }

/* The terminal is chosen on its own yellow sign */
.terminal-selector-group { display: flex; align-items: center; justify-content: space-between; margin-bottom: 20px; }
.terminal-selector-group select {
  width: 88px; padding: 0 32px 0 14px; font-size: 20px; font-weight: 700; color: var(--on-accent); cursor: pointer;
  background: var(--accent) url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3e%3cpath fill='none' stroke='%2317150c' stroke-width='2' d='M3 6l5 5 5-5'/%3e%3c/svg%3e") no-repeat right 12px center / 14px;
  border: 0; border-radius: 4px; appearance: none;
}
.terminal-selector-group select:focus { outline: 2px solid var(--text); outline-offset: 2px; }
.terminal-selector-group option { background-color: var(--raised); color: var(--text); }

.input-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.input-group { display: flex; flex-direction: column; gap: 6px; }
.input-group.full-width { grid-column: 1 / -1; }
.input-group input { font-size: 18px; }

input[type="number"] { appearance: textfield; }
input::-webkit-outer-spin-button, input::-webkit-inner-spin-button { appearance: none; margin: 0; }

.stepper { display: flex; }
.stepper input { min-width: 0; padding: 0; text-align: center; border-radius: 0; border-inline: 0; }
.stepper button { flex: 0 0 44px; font: inherit; font-size: 20px; color: var(--text); background-color: var(--raised); border: 1px solid var(--field-line); cursor: pointer; touch-action: manipulation; }
.stepper button:first-child { border-radius: var(--radius-control) 0 0 var(--radius-control); }
.stepper button:last-child { border-radius: 0 var(--radius-control) var(--radius-control) 0; }
@media (hover: hover) { .stepper button:hover { background-color: var(--raised-hover); } }

.summary-grid { display: flex; gap: 48px; margin: 12px 0 24px; }
.summary-grid div { display: flex; flex-direction: column-reverse; }
.summary-grid dt { font-size: 14px; color: var(--text-muted); }
.summary-grid dd { margin: 0; font-size: 40px; font-weight: 600; line-height: 1.15; }

.breakdown { list-style: none; margin: 4px 0 0; padding: 0; border-bottom: 1px solid var(--line); }
.breakdown li { display: grid; grid-template-columns: 64px repeat(3, 140px); align-items: center; padding: 12px 0; }
.breakdown li + li { border-top: 1px solid var(--line); }

.actions { display: flex; gap: 12px; margin-top: 20px; }
.upload-status { margin-top: 16px; }

@media (max-width: 900px) {
  .terminals-grid { grid-template-columns: minmax(0, 1fr); }
  .terminal-card { padding: 16px; }
  .terminal-card + .terminal-card { border-left: 0; border-top: 1px solid var(--line); }
}
@media (max-width: 560px) {
  .summary-grid { justify-content: space-between; gap: 12px; }
  .summary-grid dd { font-size: 32px; }
  .breakdown li { grid-template-columns: 48px 1fr 1fr 1.3fr; font-size: 14px; }
  .actions .btn { flex: 1; padding: 0 12px; }
}
</style>
