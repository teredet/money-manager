<template>
  <div class="w-full p-4">
    <h2 class="mb-4 text-center text-lg font-semibold text-white">
      Money Manager
    </h2>

    <form v-if="recovery" class="space-y-3" @submit.prevent="savePassword">
      <div>
        <label class="mb-1 block text-sm text-gray-300" for="new-password"
          >New password</label
        >
        <input
          id="new-password"
          v-model="password"
          class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-white"
          type="password"
          minlength="6"
          autocomplete="new-password"
          required
        />
      </div>

      <div>
        <label class="mb-1 block text-sm text-gray-300" for="confirm-password"
          >Confirm password</label
        >
        <input
          id="confirm-password"
          v-model="confirmPassword"
          class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-white"
          type="password"
          minlength="6"
          autocomplete="new-password"
          required
        />
      </div>

      <p
        v-if="message"
        class="text-sm"
        :class="messageIsError ? 'text-red-500' : 'text-gray-400'"
      >
        {{ message }}
      </p>

      <button
        type="submit"
        :disabled="busy"
        class="w-full rounded-lg bg-green-500 px-4 py-3 font-semibold text-white disabled:opacity-60"
      >
        Save password
      </button>
    </form>

    <form
      v-else-if="mode === 'forgot'"
      class="space-y-3"
      @submit.prevent="sendReset"
    >
      <div>
        <label class="mb-1 block text-sm text-gray-300" for="reset-email"
          >Email</label
        >
        <input
          id="reset-email"
          v-model="email"
          class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-white"
          type="email"
          autocomplete="email"
          required
        />
      </div>

      <p
        v-if="message"
        class="text-sm"
        :class="messageIsError ? 'text-red-500' : 'text-gray-400'"
      >
        {{ message }}
      </p>

      <button
        type="submit"
        :disabled="busy"
        class="w-full rounded-lg bg-green-500 px-4 py-3 font-semibold text-white disabled:opacity-60"
      >
        Send reset link
      </button>

      <button
        class="w-full py-2 text-sm text-gray-400"
        type="button"
        @click="showSignIn"
      >
        Back to sign in
      </button>
    </form>

    <form v-else class="space-y-3" @submit.prevent="submit">
      <div>
        <label class="mb-1 block text-sm text-gray-300" for="email">Email</label>
        <input
          id="email"
          v-model="email"
          class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-white"
          type="email"
          autocomplete="email"
          required
        />
      </div>

      <div>
        <label class="mb-1 block text-sm text-gray-300" for="password"
          >Password</label
        >
        <input
          id="password"
          v-model="password"
          class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-white"
          type="password"
          minlength="6"
          :autocomplete="mode === 'sign-in' ? 'current-password' : 'new-password'"
          required
        />
      </div>

      <p
        v-if="message"
        class="text-sm"
        :class="messageIsError ? 'text-red-500' : 'text-gray-400'"
      >
        {{ message }}
      </p>

      <button
        type="submit"
        :disabled="busy"
        class="w-full rounded-lg bg-green-500 px-4 py-3 font-semibold text-white disabled:opacity-60"
      >
        {{ mode === 'sign-in' ? 'Sign in' : 'Create account' }}
      </button>

      <button
        v-if="mode === 'sign-in'"
        class="w-full py-2 text-sm text-gray-400"
        type="button"
        @click="showForgot"
      >
        Forgot password?
      </button>

      <button
        class="w-full py-2 text-sm text-gray-400"
        type="button"
        @click="toggleMode"
      >
        {{
          mode === 'sign-in'
            ? 'No account? Register'
            : 'Already have an account? Sign in'
        }}
      </button>
    </form>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { supabase } from '../supabase';

defineProps({
  recovery: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['password-saved']);

const mode = ref('sign-in');
const email = ref('');
const password = ref('');
const confirmPassword = ref('');
const message = ref('');
const messageIsError = ref(false);
const busy = ref(false);

function showSignIn() {
  mode.value = 'sign-in';
  message.value = '';
}

function showForgot() {
  mode.value = 'forgot';
  message.value = '';
}

function toggleMode() {
  mode.value = mode.value === 'sign-in' ? 'sign-up' : 'sign-in';
  message.value = '';
}

async function sendReset() {
  message.value = '';
  busy.value = true;

  const { error } = await supabase.auth.resetPasswordForEmail(email.value.trim(), {
    redirectTo: window.location.origin,
  });

  busy.value = false;

  if (error) {
    message.value = error.message;
    messageIsError.value = true;
    return;
  }

  message.value = 'Reset link sent. Open it in this browser.';
  messageIsError.value = false;
}

async function savePassword() {
  message.value = '';

  if (password.value !== confirmPassword.value) {
    message.value = 'Passwords do not match.';
    messageIsError.value = true;
    return;
  }

  busy.value = true;
  const { error } = await supabase.auth.updateUser({ password: password.value });
  busy.value = false;

  if (error) {
    message.value = error.message;
    messageIsError.value = true;
    return;
  }

  password.value = '';
  confirmPassword.value = '';
  emit('password-saved');
}

async function submit() {
  message.value = '';
  busy.value = true;

  const credentials = {
    email: email.value.trim(),
    password: password.value,
  };

  const { data, error } =
    mode.value === 'sign-in'
      ? await supabase.auth.signInWithPassword(credentials)
      : await supabase.auth.signUp(credentials);

  busy.value = false;

  if (error) {
    message.value = error.message;
    messageIsError.value = true;
    return;
  }

  if (mode.value === 'sign-up' && !data.session) {
    message.value = 'Confirmation email sent. After you confirm it, sign in.';
    messageIsError.value = false;
    mode.value = 'sign-in';
  }
}
</script>
