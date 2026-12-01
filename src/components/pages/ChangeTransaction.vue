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

    <form class="min-w-0 space-y-3" @submit.prevent="saveEntry">
      <div>
        <label class="mb-1 block text-sm text-gray-300">Type</label>
        <p
          class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-gray-400"
        >
          {{ typeLabel }}
        </p>
      </div>
      <div v-if="entryType !== 'transfer' || !currenciesDiffer">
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

      <template v-if="entryType === 'transfer' && currenciesDiffer">
        <div>
          <label class="mb-1 block text-sm text-gray-300" for="edit-remove"
            >Remove · {{ selectedFromAccount?.currency }}</label
          >
          <input
            id="edit-remove"
            v-model="entryAmount"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white"
            required
          />
        </div>
        <div>
          <label class="mb-1 block text-sm text-gray-300" for="edit-add"
            >Add · {{ selectedToAccount?.currency }}</label
          >
          <input
            id="edit-add"
            v-model="entryAdded"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white"
            required
          />
        </div>
      </template>

      <div v-if="entryType === 'transfer'">
        <label class="mb-1 block text-sm text-gray-300" for="edit-from"
          >From</label
        >
        <div class="space-y-2">
          <button
            type="button"
            class="w-full rounded-lg border border-emerald-500 bg-emerald-500/10 p-2 text-left transition-colors"
            @click="toggleFromList"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex min-w-0 items-center gap-2">
                <div
                  class="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-200"
                >
                  <Wallet class="h-3.5 w-3.5" />
                </div>
                <div class="min-w-0">
                  <div class="truncate text-sm font-medium text-white">
                    {{ selectedFromAccount?.name || 'Select account' }}
                  </div>
                </div>
              </div>
              <div class="text-right text-sm font-semibold text-white">
                {{
                  selectedFromAccount ? formatAccount(selectedFromAccount) : '—'
                }}
              </div>
            </div>
          </button>
          <div v-if="fromListOpen" class="space-y-2">
            <button
              v-for="account in accounts"
              :key="account.id"
              type="button"
              :class="[
                'w-full rounded-lg border p-2 text-left transition-colors',
                fromAccountId === String(account.id)
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : 'border-zinc-700 bg-zinc-900',
              ]"
              @click="selectFromAccount(account)"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex min-w-0 items-center gap-2">
                  <div
                    class="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-200"
                  >
                    <Wallet class="h-3.5 w-3.5" />
                  </div>
                  <div class="min-w-0">
                    <div class="truncate text-sm font-medium text-white">
                      {{ account.name }}
                    </div>
                  </div>
                </div>
                <div class="text-right text-sm font-semibold text-white">
                  {{ formatAccount(account) }}
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      <div v-if="entryType === 'transfer'">
        <label class="mb-1 block text-sm text-gray-300" for="edit-to">To</label>
        <div class="space-y-2">
          <button
            type="button"
            class="w-full rounded-lg border border-emerald-500 bg-emerald-500/10 p-2 text-left transition-colors"
            @click="toggleToList"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex min-w-0 items-center gap-2">
                <div
                  class="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-200"
                >
                  <Wallet class="h-3.5 w-3.5" />
                </div>
                <div class="min-w-0">
                  <div class="truncate text-sm font-medium text-white">
                    {{ selectedToAccount?.name || 'Select account' }}
                  </div>
                </div>
              </div>
              <div class="text-right text-sm font-semibold text-white">
                {{ selectedToAccount ? formatAccount(selectedToAccount) : '—' }}
              </div>
            </div>
          </button>
          <div v-if="toListOpen" class="space-y-2">
            <button
              v-for="account in accounts"
              :key="account.id"
              type="button"
              :class="[
                'w-full rounded-lg border p-2 text-left transition-colors',
                toAccountId === String(account.id)
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : 'border-zinc-700 bg-zinc-900',
              ]"
              @click="selectToAccount(account)"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex min-w-0 items-center gap-2">
                  <div
                    class="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-200"
                  >
                    <Wallet class="h-3.5 w-3.5" />
                  </div>
                  <div class="min-w-0">
                    <div class="truncate text-sm font-medium text-white">
                      {{ account.name }}
                    </div>
                  </div>
                </div>
                <div class="text-right text-sm font-semibold text-white">
                  {{ formatAccount(account) }}
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      <div v-else>
        <label class="mb-1 block text-sm text-gray-300">Account</label>
        <p
          class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-gray-400"
        >
          {{ accountLabel }}
        </p>
      </div>

      <div v-if="entryType !== 'transfer'">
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

      <div v-if="entryCategory === 'Refund' && entryType !== 'transfer'">
        <label class="mb-1 block text-sm text-gray-300" for="edit-refund"
          >Refund of</label
        >
        <select
          id="edit-refund"
          v-model="refundCategory"
          class="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white"
          required
        >
          <option
            v-for="category in refundCategories"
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
import { ArrowLeft, Wallet } from 'lucide-vue-next';
import { asMinor, formatMinor, formatMinorInput, minorDigits } from '../../money.js';
import {
  deleteTransaction,
  updateTransaction,
  updateTransfer,
} from '../../data/transactions.js';
import {
  BALANCE_CHANGE_CATEGORY,
  REFUND_CATEGORY,
  baseCategoriesForKind,
  categoriesForKind,
  oppositeKind,
  presentedKind,
  refundTarget,
  transferPrefix,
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
  transactions: {
    type: Array,
    default: () => [],
  },
});

const emit = defineEmits(['cancel', 'saved', 'deleted']);

const typeLabels = {
  expense: 'Expense',
  income: 'Income',
  transfer: 'Transfer',
};

const entryType = presentedKind(props.transaction) || 'expense';
const typeLabel = typeLabels[entryType] ?? 'Expense';
const refundOf = refundTarget(props.transaction.category);

function transferLegs() {
  const prefix = transferPrefix(props.transaction.category);
  const other = props.transactions.find(
    (item) =>
      transferPrefix(item.category) === prefix &&
      String(item.id) !== String(props.transaction.id),
  );
  const outgoing = String(props.transaction.category).endsWith(':out')
    ? props.transaction
    : other;
  const incoming = outgoing === props.transaction ? other : props.transaction;
  return { outgoing, incoming };
}

const legs = transferLegs();
const fromAccountId = ref(
  legs.outgoing ? String(legs.outgoing.account_id) : '',
);
const toAccountId = ref(legs.incoming ? String(legs.incoming.account_id) : '');
const fromListOpen = ref(false);
const toListOpen = ref(false);

const selectedFromAccount = computed(() =>
  props.accounts.find((item) => String(item.id) === fromAccountId.value),
);
const selectedToAccount = computed(() =>
  props.accounts.find((item) => String(item.id) === toAccountId.value),
);

const currenciesDiffer = computed(() => {
  const from = selectedFromAccount.value?.currency;
  const to = selectedToAccount.value?.currency;
  return Boolean(from && to && from !== to);
});

function formatAccount(account) {
  const code = String(account?.currency || '').toUpperCase();
  const amountMinor = asMinor(account?.amount_minor);
  if (amountMinor == null || minorDigits(code) == null) return '—';
  return formatMinor(amountMinor, code);
}

function toggleFromList() {
  fromListOpen.value = !fromListOpen.value;
  if (fromListOpen.value) toListOpen.value = false;
}

function toggleToList() {
  toListOpen.value = !toListOpen.value;
  if (toListOpen.value) fromListOpen.value = false;
}

function selectFromAccount(account) {
  fromAccountId.value = String(account.id);
  fromListOpen.value = false;
}

function selectToAccount(account) {
  toAccountId.value = String(account.id);
  toListOpen.value = false;
}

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

const entryCategory = ref(
  refundOf ? REFUND_CATEGORY : props.transaction.category || '',
);
const refundCategory = ref(refundOf ?? '');
const entryAmount = ref(
  formatMinorInput(props.transaction.amount_minor, currency.value),
);
const entryAdded = ref(
  legs.incoming
    ? formatMinorInput(
        legs.incoming.amount_minor,
        selectedToAccount.value?.currency ||
          legs.incoming.currency ||
          currency.value,
      )
    : '',
);
const entryDate = ref(props.transaction.occurred_on || '');
const entryNote = ref(props.transaction.note || '');
const entryError = ref('');
const busy = ref(false);
const confirmingDelete = ref(false);
const ready = ref(false);

const refundCategories = computed(() =>
  baseCategoriesForKind(oppositeKind(entryType)),
);

const currentCategories = computed(() => {
  const categories = [...categoriesForKind(entryType)];
  if (
    props.transaction.category === BALANCE_CHANGE_CATEGORY &&
    entryType === props.transaction.kind &&
    !categories.includes(BALANCE_CHANGE_CATEGORY)
  ) {
    categories.push(BALANCE_CHANGE_CATEGORY);
  }
  return categories;
});

watch(entryCategory, () => {
  if (!ready.value) return;
  if (
    entryCategory.value === REFUND_CATEGORY &&
    !refundCategories.value.includes(refundCategory.value)
  ) {
    refundCategory.value = refundCategories.value[0] ?? '';
  }
});

ready.value = true;

async function saveEntry() {
  entryError.value = '';
  busy.value = true;
  try {
    if (entryType === 'transfer') {
      await updateTransfer(legs.outgoing, legs.incoming, {
        accounts: props.accounts,
        fromAccountId: fromAccountId.value,
        toAccountId: toAccountId.value,
        amount: entryAmount.value,
        fromAmount: entryAmount.value,
        toAmount: currenciesDiffer.value ? entryAdded.value : entryAmount.value,
        occurredOn: entryDate.value,
        note: entryNote.value,
      });
    } else {
      await updateTransaction(props.transaction, {
        accounts: props.accounts,
        kind: entryType,
        category: entryCategory.value,
        refundCategory: refundCategory.value,
        amount: entryAmount.value,
        occurredOn: entryDate.value,
        note: entryNote.value,
      });
    }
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
