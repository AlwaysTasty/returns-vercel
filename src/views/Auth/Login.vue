<template>
  <main class="login-container">
    <div class="login-box panel">
      <div class="auth-tabs">
        <button :class="{ active: activeTab === 'login' }" :aria-pressed="activeTab === 'login'" @click="activeTab = 'login'">Login</button>
        <button :class="{ active: activeTab === 'register' }" :aria-pressed="activeTab === 'register'" @click="activeTab = 'register'">Register</button>
      </div>

      <form v-if="activeTab === 'login'" key="login" @submit.prevent="handleLogin">
        <div>
          <h2>Secure Login</h2>
          <p class="muted">Charlie Returns Dashboard</p>
        </div>
        <div class="input-group">
          <label class="field-label" for="email">Email</label>
          <input id="email" v-model="loginForm.email" type="email" autocomplete="username" placeholder="you@example.com" required />
        </div>
        <div class="input-group">
          <label class="field-label" for="password">Password</label>
          <input id="password" v-model="loginForm.password" type="password" autocomplete="current-password" placeholder="••••••••" required />
        </div>
        <button type="submit" class="btn btn-primary" :disabled="isLoading">{{ isLoading ? 'Logging In...' : 'Log In' }}</button>
        <p v-if="loginForm.error" class="error-message" role="alert">{{ loginForm.error }}</p>
      </form>

      <form v-else key="register" @submit.prevent="handleRegister">
        <div>
          <h2>Request Access</h2>
          <p class="muted">Your account will be created upon approval</p>
        </div>
        <div class="input-group">
          <label class="field-label" for="reg-email">Email</label>
          <input id="reg-email" v-model="registerForm.email" type="email" autocomplete="username" placeholder="you@example.com" required />
        </div>
        <div class="input-group">
          <label class="field-label" for="reg-password">Password</label>
          <input id="reg-password" v-model="registerForm.password" type="password" autocomplete="new-password" placeholder="Choose a strong password" required />
        </div>
        <button type="submit" class="btn btn-primary" :disabled="isLoading">{{ isLoading ? 'Requesting...' : 'Request Account' }}</button>
        <p v-if="registerForm.error" class="error-message" role="alert">{{ registerForm.error }}</p>
        <p v-if="registerForm.success" class="success-message" role="status">{{ registerForm.success }}</p>
      </form>
    </div>
  </main>
</template>

<script setup>
import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth, getLoginErrorMessage } from '../../composables/useAuth';
import { db } from '../../services/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

const activeTab = ref('login');
const isLoading = ref(false);
const router = useRouter();
const { login } = useAuth();

// Forms
const loginForm = reactive({ email: '', password: '', error: null });
const registerForm = reactive({ email: '', password: '', error: null, success: null });

const handleLogin = async () => {
  isLoading.value = true;
  loginForm.error = null;
  try {
    await login(loginForm.email, loginForm.password);
    await router.push(router.currentRoute.value.query.redirect || { name: 'Returns' });
  } catch (err) {
    console.error("Login failed:", err.code, err.message);
    loginForm.error = getLoginErrorMessage(err.code);
  } finally {
    isLoading.value = false;
  }
};

const handleRegister = async () => {
  isLoading.value = true;
  registerForm.error = null;
  registerForm.success = null;
  

  try {
    await addDoc(collection(db, "pending_users"), {
      email: registerForm.email,

      requestedAt: serverTimestamp()
    });
    registerForm.success = "Your request has been submitted! You will be notified once your account is approved by an administrator.";
    registerForm.email = '';
    registerForm.password = '';
  } catch (err) {
    console.error("Registration request error: ", err);
    registerForm.error = 'Something went wrong. Please try again later.';
  } finally {
    isLoading.value = false;
  }
};
</script>

<style scoped>
.login-container { display: flex; justify-content: center; align-items: center; min-height: 100vh; min-height: 100dvh; padding: 24px 16px; }
.login-box { width: 100%; max-width: 380px; }

.auth-tabs { display: flex; background-color: var(--strip); box-shadow: inset 0 -1px var(--line); }
.auth-tabs button { flex: 1; min-height: calc(var(--control-height) + 8px); font: 13px/20px var(--sans); color: var(--text-muted); background: none; border: 0; border-top: 2px solid transparent; cursor: pointer; }
.auth-tabs button + button { border-left: 1px solid var(--line); }
.auth-tabs button:hover { color: var(--text); }
.auth-tabs button.active { color: var(--text); background-color: var(--panel); border-top-color: var(--accent); }
.auth-tabs button:focus-visible { outline-offset: -2px; }

form { display: flex; flex-direction: column; gap: 16px; padding: 20px 16px 16px; }
h2 { font-size: 16px; }
.input-group { display: flex; flex-direction: column; gap: 4px; }
.error-message { color: var(--danger-text); }
.success-message { color: var(--success-text); }
</style>
