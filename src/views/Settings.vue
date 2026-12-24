<template>
  <div>
    <section v-if="telegramParams.id" class="section">
      <h2>Connect Telegram</h2>
      <div class="section-body">
        <p class="telegram-question">Do you want to link the Telegram account <strong>{{ telegramParams.username || telegramParams.id }}</strong> to your current account ({{ user?.email }})?</p>
        <button class="btn btn-primary" :disabled="isLinking" @click="linkTelegram">{{ isLinking ? 'Linking...' : 'Yes, Link Account' }}</button>
        <StatusMessage class="message" :message="linkMessage" :type="linkStatus" />
      </div>
    </section>

    <section class="section">
      <h2>Account Settings</h2>
      <div>
        <div class="setting-item">
          <span class="setting-name">Logged In As</span>
          <span class="user-email">{{ user?.email || 'Loading...' }}</span>
        </div>
        <form class="setting-item" @submit.prevent="handleChangePassword">
          <label class="setting-name" for="newPassword">Change Password</label>
          <div class="input-with-button">
            <input id="newPassword" v-model="newPassword" type="password" autocomplete="new-password" placeholder="New Password" />
            <button class="btn btn-secondary" :disabled="!newPassword || isLoading">{{ isLoading ? 'Updating...' : 'Update' }}</button>
          </div>
        </form>
      </div>
      <StatusMessage class="message" :message="statusMessage" :type="statusType" />
    </section>

    <section class="section">
      <h2>Danger Zone</h2>
      <div>
        <div class="setting-item">
          <div class="danger-text">
            <span class="setting-name">Delete Account</span>
            <p class="muted">Permanently delete your account and all associated data, including notes and uploaded files. This action cannot be undone.</p>
          </div>
          <button class="btn btn-danger" @click="handleDeleteAccount">Delete My Account</button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue';
import { useAuth } from '../composables/useAuth';
import { useStatus } from '../composables/useStatus';
import StatusMessage from '../components/StatusMessage.vue';
import { useRoute, useRouter } from 'vue-router';
import { updatePassword, deleteUser } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../services/firebase';

const { user } = useAuth();
const route = useRoute();
const router = useRouter();

// Password/Account State
const newPassword = ref('');
const isLoading = ref(false);
const { statusMessage, statusType, setStatus } = useStatus();

// Telegram Linking State
const telegramParams = ref({ id: null, username: null });
const isLinking = ref(false);
const linkMessage = ref('');
const linkStatus = ref('');

// The bot sends people here with ?tgId=...&tgName=...
watch(() => route.query, ({ tgId, tgName }) => {
  if (tgId) telegramParams.value = { id: tgId, username: tgName };
}, { immediate: true });

const linkTelegram = async () => {
  isLinking.value = true;
  try {
    const linkFunction = httpsCallable(functions, 'linkTelegramAccount');
    await linkFunction({ 
      telegramId: telegramParams.value.id,
      username: telegramParams.value.username
    });
    
    linkMessage.value = "Telegram linked successfully! You can now upload images.";
    linkStatus.value = "success";
    
    // Clear URL params to clean up
    setTimeout(() => {
      // Use 'replace' to remove query params without refreshing
      router.replace({ path: '/settings', query: {} }); 
      telegramParams.value = { id: null, username: null };
    }, 3000);
    
  } catch (error) {
    console.error("Linking failed", error);
    linkMessage.value = "Linking failed: " + error.message;
    linkStatus.value = "error";
  } finally {
    isLinking.value = false;
  }
};

// --- Methods ---

const handleChangePassword = async () => {
  if (newPassword.value.length < 6) {
    setStatus('Password must be at least 6 characters long.', 'error');
    return;
  }
  isLoading.value = true;
  try {
    await updatePassword(user.value, newPassword.value);
    setStatus('Password updated successfully!', 'success');
    newPassword.value = '';
  } catch (error) {
    console.error("Password update error:", error);
    setStatus('Update failed. You may need to log out and log back in.', 'error');
  } finally {
    isLoading.value = false;
  }
};

const handleDeleteAccount = async () => {
  const confirmation = prompt('This is irreversible. To confirm, please type your email address below:');
  if (confirmation !== user.value.email) {
    alert('Confirmation failed. Account not deleted.');
    return;
  }
  
  if (confirm('FINAL WARNING: Are you absolutely sure you want to delete your account? All data will be lost forever.')) {
    isLoading.value = true;
    try {
      await deleteUser(user.value);
      alert('Account deleted successfully.');
      // The auth listener will automatically handle logout.
      // We push to login page as a fallback.
      router.push('/login');
    } catch (error) {
      console.error("Account deletion error:", error);
      setStatus('Deletion failed. You may need to log out and log back in.', 'error');
    } finally {
      isLoading.value = false;
    }
  }
};

</script>

<style scoped>
.telegram-question { margin-bottom: 12px; }
.setting-item { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 24px; min-height: 56px; padding: 12px; }
.setting-item + .setting-item { border-top: 1px solid var(--line); }
.setting-name { flex: 0 0 200px; font-weight: 600; }
.user-email { min-width: 0; overflow-wrap: anywhere; font-family: var(--mono); }
.input-with-button { display: flex; gap: 8px; flex: 0 1 400px; }
.danger-text { flex: 1 1 320px; display: flex; flex-wrap: wrap; gap: 4px 24px; }
.danger-text p { flex: 1 1 320px; max-width: 72ch; }
.section > .message { margin: 0 12px 12px; }
.section-body .message { margin-top: 12px; }
@media (max-width: 560px) { .setting-name, .input-with-button { flex-basis: 100%; } }
</style>
