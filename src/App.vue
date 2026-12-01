<template>
  <p v-if="!ready" class="p-4">Loading…</p>
  <AuthScreen
    v-else-if="!session || choosingPassword"
    :recovery="choosingPassword"
    @password-saved="choosingPassword = false"
  />
  <div v-else :class="tabBarHidden ? '' : 'app-shell'">
    <RouterView v-slot="{ Component }">
      <KeepAlive>
        <component :is="Component" />
      </KeepAlive>
    </RouterView>
    <BottomNav v-if="!tabBarHidden" />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { supabase } from './supabase';
import AuthScreen from './components/AuthScreen.vue';
import BottomNav from './components/Navigation.vue';
import { tabBarHidden } from './shell.js';

function isRecoveryLink() {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const query = new URLSearchParams(window.location.search);
  return hash.get('type') === 'recovery' || query.get('type') === 'recovery';
}

const session = ref(null);
const ready = ref(false);
const choosingPassword = ref(isRecoveryLink());

let authSubscription;

const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
  session.value = nextSession;
  if (event === 'PASSWORD_RECOVERY') choosingPassword.value = true;
});
authSubscription = listener.subscription;

onMounted(async () => {
  const { data, error } = await supabase.auth.getSession();
  if (error) console.error(error);
  session.value = data.session;
  ready.value = true;
});

onUnmounted(() => {
  authSubscription?.unsubscribe();
});
</script>
