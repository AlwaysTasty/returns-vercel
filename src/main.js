import { createApp } from 'vue';
import App from './App.vue';
import router from './router';
import { useAuth } from './composables/useAuth';
import './assets/main.css';

const { waitForAuthInit } = useAuth();

// Wait until Firebase knows whether someone is signed in, so that signed-in
// users never see the login page flash up.
waitForAuthInit().then(() => createApp(App).use(router).mount('#app'));
