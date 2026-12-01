<template>
  <div class="w-full p-4">
    <div class="mb-4 grid grid-cols-[2.75rem_1fr_2.75rem] items-center">
      <button
        type="button"
        class="icon-button"
        aria-label="Back"
        @click="emit('cancel')"
      >
        <ArrowLeft />
      </button>
      <h2 class="text-center text-lg font-semibold text-white">
        Edit transaction
      </h2>
      <span aria-hidden="true"></span>
    </div>

    <div class="mb-4 grid w-full grid-cols-2 gap-2">
      <button
        v-for="type in entryTypes"
        :key="type.id"
        type="button"
        @click="entryType = type.id"
        :class="[
          'w-full rounded-full border px-3 py-2 text-sm font-medium transition-colors',
          entryType === type.id
            ? type.id === 'expense'
              ? 'border-red-500 bg-red-500/10 text-red-300'
              : 'border-green-500 bg-green-500/10 text-green-300'
            : 'border-zinc-700 bg-zinc-900 text-gray-300',
        ]"
      >
        {{ type.label }}
      </button>
    </div>

    <form class="min-w-0 space-y-3" @submit.prevent="saveEntry">
      <div>
        <label class="mb-1 block text-sm text-gray-300" for="edit-amount"
          >Amount</label
        >
        <input
          id="edit-amount"
          v-model="entryAmount"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white"
          required
        />
      </div>

      <div>
        <label class="mb-1 block text-sm text-gray-300">Account</label>
        <p
          class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-gray-400"
        >
          {{ accountLabel }}
        </p>
      </div>

      <div>
        <label class="mb-1 block text-sm text-gray-300" for="edit-category"
          >Category</label
        >
        <select
          id="edit-category"
          v-model="entryCategory"
          class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white"
          required
        >
          <option
            v-for="category in currentCategories"
            :key="category"
            :value="category"
          >
            {{ category }}
          </option>
        </select>
      </div>

      <div class="grid min-w-0">
        <label class="mb-1 block text-sm text-gray-300" for="edit-date"
          >Date</label
        >
        <input
          id="edit-date"
          v-model="entryDate"
          type="date"
          class="block w-full min-w-0 max-w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-white"
        />
      </div>

      <div>
        <label class="mb-1 block text-sm text-gray-300" for="edit-note"
          >Note</label
        >
        <textarea
          id="edit-note"
          v-model="entryNote"
          rows="3"
          class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white"
          placeholder="Optional note"
        />
      </div>

      <p v-if="entryError" class="text-sm text-red-400">{{ entryError }}</p>

      <button
        type="submit"
        :disabled="busy"
        class="w-full rounded-lg bg-green-500 px-4 py-3 font-semibold text-white disabled:opacity-50"
      >
        Save
      </button>
    </form>

    <div class="mt-3">
      <button
        type="button"
        :disabled="busy"
        class="w-full rounded-full border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm font-medium text-gray-300 disabled:opacity-50"
        @click="confirmingDelete = true"
      >
        Delete
      </button>
    </div>

    <Teleport to="body">
      <div
        v-if="confirmingDelete"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        role="presentation"
        @click.self="!busy && (confirmingDelete = false)"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-transaction-title"
          class="w-full max-w-xs space-y-2 rounded-xl border border-zinc-800 bg-zinc-900 p-4"
        >
          <p id="delete-transaction-title" class="mb-2 text-center text-sm text-gray-300">
            Delete this transaction?
          </p>
          <button
            type="button"
            :disabled="busy"
            class="w-full rounded-lg px-4 py-3 font-semibold text-red-400 disabled:opacity-50"
            @click="removeEntry"
          >
            Delete
          </button>
          <button
            type="button"
            :disabled="busy"
            class="w-full rounded-full border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm font-medium text-gray-300 disabled:opacity-50"
            @click="confirmingDelete = false"
          >
            Cancel
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { ArrowLeft } from 'lucide-vue-next';
import { formatMinorInput } from '../../money.js';
import {
  deleteTransaction,
  updateTransaction,
} from '../../data/transactions.js';
import {
  BALANCE_CHANGE_CATEGORY,
  categoriesForKind,
} from '../../data/validate.js';

const props = defineProps({
  transaction: {
    type: Object,
    required: true,
  },
  accounts: {
    type: Array,
    default: () => [],
  },
});

const emit = defineEmits(['cancel', 'saved', 'deleted']);

const entryTypes = [
  { id: 'expense', label: 'Expense' },
  { id: 'income', label: 'Income' },
];

const account = computed(() =>
  props.accounts.find(
    (item) => String(item.id) === String(props.transaction.account_id),
  ),
);

const currency = computed(
  () => account.value?.currency || props.transaction.currency || 'UAH',
);

const accountLabel = computed(() => {
  const name = account.value?.name || 'Account';
  return `${name} · ${currency.value}`;
});

const entryType = ref(
  props.transaction.kind === 'income' ? 'income' : 'expense',
);
const entryCategory = ref(props.transaction.category || '');
const entryAmount = ref(
  formatMinorInput(props.transaction.amount_minor, currency.value),
);
const entryDate = ref(props.transaction.occurred_on || '');
const entryNote = ref(props.transaction.note || '');
const entryError = ref('');
const busy = ref(false);
const confirmingDelete = ref(false);
const ready = ref(false);

const currentCategories = computed(() => {
  const categories = [...categoriesForKind(entryType.value)];
  if (
    props.transaction.category === BALANCE_CHANGE_CATEGORY &&
    entryType.value === props.transaction.kind &&
    !categories.includes(BALANCE_CHANGE_CATEGORY)
  ) {
    categories.push(BALANCE_CHANGE_CATEGORY);
  }
  return categories;
});

watch(entryType, () => {
  if (!ready.value) return;
  if (!currentCategories.value.includes(entryCategory.value)) {
    entryCategory.value = currentCategories.value[0] ?? '';
  }
});

ready.value = true;

async function saveEntry() {
  entryError.value = '';
  busy.value = true;
  try {
    await updateTransaction(props.transaction, {
      accounts: props.accounts,
      kind: entryType.value,
      category: entryCategory.value,
      amount: entryAmount.value,
      occurredOn: entryDate.value,
      note: entryNote.value,
    });
  } catch (error) {
    if (error?.name !== 'DataError') console.error(error);
    entryError.value = error.message || 'Could not save the transaction';
    return;
  } finally {
    busy.value = false;
  }

  emit('saved');
}

async function removeEntry() {
  entryError.value = '';
  busy.value = true;
  try {
    await deleteTransaction(props.transaction);
  } catch (error) {
    if (error?.name !== 'DataError') console.error(error);
    entryError.value = error.message || 'Could not delete the transaction';
    confirmingDelete.value = false;
    return;
  } finally {
    busy.value = false;
  }

  emit('deleted');
}
</script>
