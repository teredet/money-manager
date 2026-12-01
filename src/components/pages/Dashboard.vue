<template>
  <AddTransaction
    v-if="adding"
    :accounts="accounts"
    @cancel="adding = false"
    @saved="onTransactionSaved"
  />

  <ChangeTransaction
    v-else-if="editingTransaction"
    :transaction="editingTransaction"
    :accounts="accounts"
    @cancel="editingTransaction = null"
    @saved="onTransactionChanged"
    @deleted="onTransactionChanged"
  />

  <div v-else class="w-full p-4">
    <TransactionsList
      v-if="activeTransactionKind"
      :transactions="transactionList"
      :accounts="accounts"
      :rates="rates"
      :kind="activeTransactionKind"
      :category="activeTransactionCategory"
      @back="clearTransactionsView"
      @edit="editingTransaction = $event"
    />

    <template v-else>
      <div class="mb-4 flex items-center justify-between gap-2">
        <div class="grid w-full grid-cols-2 gap-2">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            @click="selectedTab = tab.id"
            :class="[
              'w-full rounded-full border px-3 py-2 text-sm font-medium transition-colors',
              selectedTab === tab.id
                ? tab.id === 'expense'
                  ? 'border-red-500 bg-red-500/10 text-red-300'
                  : 'border-green-500 bg-green-500/10 text-green-300'
                : 'border-zinc-700 bg-zinc-900 text-gray-300',
            ]"
          >
            {{ tab.label }}
          </button>
        </div>
      </div>

      <div class="mb-4 grid w-full grid-cols-4 gap-1.5">
        <button
          v-for="period in periods"
          :key="period.id"
          type="button"
          @click="selectedPeriod = period.id"
          :class="[
            'w-full rounded-full border px-2 py-0.5 text-xs font-medium leading-5 transition-colors',
            selectedPeriod === period.id
              ? 'border-zinc-200 bg-white/10 text-white'
              : 'border-zinc-700 bg-zinc-900 text-gray-300',
          ]"
        >
          {{ period.label }}
        </button>
      </div>

      <div class="mb-4 grid grid-cols-[2.75rem_1fr_2.75rem] items-center">
        <button
          type="button"
          class="icon-button"
          aria-label="Previous period"
          @click="shiftPeriod(-1)"
        >
          <ChevronLeft />
        </button>
        <div class="text-center text-base font-semibold text-white">
          {{ periodLabel }}
        </div>
        <button
          type="button"
          class="icon-button disabled:opacity-30"
          aria-label="Next period"
          :disabled="nextPeriodDisabled"
          @click="shiftPeriod(1)"
        >
          <ChevronRight />
        </button>
      </div>

      <div class="mb-4 grid grid-cols-3 items-baseline gap-2 text-sm">
        <button
          type="button"
          class="text-left text-green-400"
          aria-label="All income in this period"
          @click="openTransactions('income', null)"
        >
          +{{ incomeText }}
        </button>
        <button
          type="button"
          class="text-center text-red-400"
          aria-label="All expenses in this period"
          @click="openTransactions('expense', null)"
        >
          −{{ expenseText }}
        </button>
        <span
          class="text-right"
          :class="netMinor >= 0n ? 'text-green-400' : 'text-red-400'"
        >
          {{ netText }}
        </span>
      </div>

      <p
        v-if="loadingTransactions"
        class="text-center text-sm text-gray-400"
      >
        Loading…
      </p>
      <p
        v-else-if="transactionsError"
        class="text-center text-sm text-red-400"
      >
        {{ transactionsError }}
      </p>
      <div v-else-if="visibleCategories.length">
        <div v-if="selectedTab === 'expense'" class="space-y-3">
          <button
            v-for="item in expenseCategories"
            :key="item.name"
            type="button"
            @click="openTransactions('expense', item.name)"
            class="flex w-full items-center justify-between gap-3 rounded-lg bg-zinc-800/80 p-3 text-left"
          >
            <div class="min-w-0 flex-1">
              <div class="flex items-baseline gap-2">
                <span class="font-medium text-white">{{ item.name }}</span>
                <span class="text-xs text-gray-400">({{ item.count }})</span>
              </div>
              <div class="mt-2 h-1 overflow-hidden rounded-full bg-zinc-700">
                <div
                  class="h-full rounded-full bg-red-400"
                  :style="{ width: item.share }"
                ></div>
              </div>
            </div>
            <div class="flex items-center justify-end gap-3 text-right">
              <span class="text-right text-xs text-gray-400">{{
                item.share
              }}</span>
              <span class="text-right font-semibold text-red-400">{{
                item.amount
              }}</span>
            </div>
          </button>
        </div>

        <div v-else class="space-y-3">
          <button
            v-for="item in incomeCategories"
            :key="item.name"
            type="button"
            @click="openTransactions('income', item.name)"
            class="flex w-full items-center justify-between gap-3 rounded-lg bg-zinc-800/80 p-3 text-left"
          >
            <div class="min-w-0 flex-1">
              <div class="flex items-baseline gap-2">
                <span class="font-medium text-white">{{ item.name }}</span>
                <span class="text-xs text-gray-400">({{ item.count }})</span>
              </div>
              <div class="mt-2 h-1 overflow-hidden rounded-full bg-zinc-700">
                <div
                  class="h-full rounded-full bg-green-400"
                  :style="{ width: item.share }"
                ></div>
              </div>
            </div>
            <div class="flex items-center justify-end gap-3 text-right">
              <span class="text-right text-xs text-gray-400">{{
                item.share
              }}</span>
              <span class="text-right font-semibold text-green-400">{{
                item.amount
              }}</span>
            </div>
          </button>
        </div>
      </div>

      <button
        type="button"
        @click="adding = true"
        class="app-add fixed right-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-500 text-3xl text-white shadow-lg"
        aria-label="Add transaction"
      >
        +
      </button>
    </template>
  </div>
</template>

<script setup>
import { computed, onActivated, onDeactivated, onMounted, onUnmounted, ref, watch } from 'vue';
import { ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { asMinor, convertMinor, formatMinor, sharePercent } from '../../money.js';
import { fetchUahRates } from '../../rates.js';
import { listAccounts } from '../../data/accounts.js';
import { listTransactions } from '../../data/transactions.js';
import AddTransaction from './AddTransaction.vue';
import ChangeTransaction from './ChangeTransaction.vue';
import TransactionsList from './TransactionsList.vue';
import { tabBarHidden } from '../../shell.js';

const tabs = [
  { id: 'expense', label: 'Expenses' },
  { id: 'income', label: 'Income' },
];

const periods = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
];

const selectedTab = ref('expense');
const selectedPeriod = ref('month');
const periodAnchor = ref(startOfDay(new Date()));
const adding = ref(false);
const accounts = ref([]);
const transactions = ref([]);
const rates = ref({});
const loadingTransactions = ref(false);
const transactionsError = ref('');

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function periodBounds(periodId, anchor) {
  const start = startOfDay(anchor);

  if (periodId === 'week') {
    const day = start.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    start.setDate(start.getDate() + diff);
  } else if (periodId === 'month') {
    start.setDate(1);
  } else if (periodId === 'year') {
    start.setMonth(0, 1);
  }

  const end = new Date(start);
  if (periodId === 'day') end.setDate(end.getDate() + 1);
  else if (periodId === 'week') end.setDate(end.getDate() + 7);
  else if (periodId === 'month') end.setMonth(end.getMonth() + 1);
  else end.setFullYear(end.getFullYear() + 1);

  return { start, end };
}

const bounds = computed(() =>
  periodBounds(selectedPeriod.value, periodAnchor.value),
);

const nextPeriodDisabled = computed(() => {
  const today = startOfDay(new Date());
  const { start, end } = bounds.value;
  return today >= start && today < end;
});

const periodLabel = computed(() => {
  const { start, end } = bounds.value;
  const last = new Date(end);
  last.setDate(last.getDate() - 1);
  const day = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  if (selectedPeriod.value === 'day') return day.format(start);
  if (selectedPeriod.value === 'week') {
    return `${day.format(start)} – ${day.format(last)}`;
  }
  if (selectedPeriod.value === 'year') return String(start.getFullYear());

  return new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
  }).format(start);
});

function shiftPeriod(step) {
  const next = new Date(periodAnchor.value);
  if (selectedPeriod.value === 'day') next.setDate(next.getDate() + step);
  else if (selectedPeriod.value === 'week') next.setDate(next.getDate() + 7 * step);
  else if (selectedPeriod.value === 'month') next.setMonth(next.getMonth() + step);
  else next.setFullYear(next.getFullYear() + step);

  if (step > 0 && startOfDay(next) > startOfDay(new Date())) return;
  periodAnchor.value = next;
}

watch(selectedPeriod, () => {
  periodAnchor.value = startOfDay(new Date());
});

const filteredTransactions = computed(() => {
  const { start, end } = bounds.value;

  return transactions.value.filter((transaction) => {
    const date = new Date(`${transaction.occurred_on}T00:00:00`);
    return date >= start && date < end;
  });
});

function convertToUahMinor(amountMinor, currency) {
  const minor = asMinor(amountMinor);
  if (minor == null) return 0n;
  const code = currency || 'UAH';
  if (code === 'UAH') return minor;
  const rate = rates.value[code]?.perUnit ?? '1';
  return convertMinor(minor, code, 'UAH', rate) ?? 0n;
}

function compareMinorDesc(left, right) {
  if (left === right) return 0;
  return left > right ? -1 : 1;
}

const expenseCategories = computed(() => {
  const rows = filteredTransactions.value.filter((t) => t.kind === 'expense');
  const total = rows.reduce(
    (sum, item) => sum + convertToUahMinor(item.amount_minor, item.currency),
    0n,
  );

  const grouped = new Map();
  for (const item of rows) {
    const existing = grouped.get(item.category) ?? {
      name: item.category,
      total: 0n,
      count: 0,
    };
    existing.total += convertToUahMinor(item.amount_minor, item.currency);
    existing.count += 1;
    grouped.set(item.category, existing);
  }

  return [...grouped.values()]
    .map((item) => ({
      name: item.name,
      count: item.count,
      total: item.total,
      share: sharePercent(item.total, total),
      amount: formatMinor(item.total, 'UAH'),
    }))
    .sort((a, b) => compareMinorDesc(a.total, b.total));
});

const incomeCategories = computed(() => {
  const rows = filteredTransactions.value.filter((t) => t.kind === 'income');
  const total = rows.reduce(
    (sum, item) => sum + convertToUahMinor(item.amount_minor, item.currency),
    0n,
  );

  const grouped = new Map();
  for (const item of rows) {
    const existing = grouped.get(item.category) ?? {
      name: item.category,
      total: 0n,
      count: 0,
    };
    existing.total += convertToUahMinor(item.amount_minor, item.currency);
    existing.count += 1;
    grouped.set(item.category, existing);
  }

  return [...grouped.values()]
    .map((item) => ({
      name: item.name,
      count: item.count,
      total: item.total,
      share: sharePercent(item.total, total),
      amount: formatMinor(item.total, 'UAH'),
    }))
    .sort((a, b) => compareMinorDesc(a.total, b.total));
});

function totalForKind(kind) {
  return filteredTransactions.value
    .filter((item) => item.kind === kind)
    .reduce(
      (sum, item) => sum + convertToUahMinor(item.amount_minor, item.currency),
      0n,
    );
}

const visibleCategories = computed(() =>
  selectedTab.value === 'expense'
    ? expenseCategories.value
    : incomeCategories.value,
);

const incomeMinor = computed(() => totalForKind('income'));
const expenseMinor = computed(() => totalForKind('expense'));
const netMinor = computed(() => incomeMinor.value - expenseMinor.value);
const incomeText = computed(() => formatMinor(incomeMinor.value, 'UAH'));
const expenseText = computed(() => formatMinor(expenseMinor.value, 'UAH'));
const netText = computed(() => {
  const formatted = formatMinor(
    netMinor.value < 0n ? -netMinor.value : netMinor.value,
    'UAH',
  );
  if (netMinor.value < 0n) return `−${formatted}`;
  if (netMinor.value > 0n) return `+${formatted}`;
  return formatted;
});

const activeTransactionKind = ref(null);
const activeTransactionCategory = ref(null);
const editingTransaction = ref(null);

const transactionList = computed(() => {
  const kind = activeTransactionKind.value ?? selectedTab.value;
  let rows = filteredTransactions.value.filter((item) => item.kind === kind);

  if (activeTransactionCategory.value) {
    rows = rows.filter(
      (item) => item.category === activeTransactionCategory.value,
    );
  }

  return [...rows].sort(
    (a, b) => new Date(b.occurred_on) - new Date(a.occurred_on),
  );
});

function openTransactions(kind, category) {
  activeTransactionKind.value = kind;
  activeTransactionCategory.value = category ?? null;
}

function clearTransactionsView() {
  activeTransactionKind.value = null;
  activeTransactionCategory.value = null;
  editingTransaction.value = null;
}

async function onTransactionChanged() {
  editingTransaction.value = null;
  await loadTransactions();
}

async function loadAccounts() {
  try {
    accounts.value = await listAccounts();
  } catch (error) {
    console.error(error);
    accounts.value = [];
  }
}

async function loadRates() {
  try {
    rates.value = await fetchUahRates();
  } catch (error) {
    console.error(error);
    rates.value = { UAH: { perUnit: '1' } };
  }
}

async function loadTransactions() {
  loadingTransactions.value = true;
  transactionsError.value = '';

  try {
    transactions.value = await listTransactions();
  } catch (error) {
    console.error(error);
    transactionsError.value = 'Could not load transactions';
    transactions.value = [];
  } finally {
    loadingTransactions.value = false;
  }
}

async function onTransactionSaved() {
  adding.value = false;
  await loadTransactions();
}

function syncTabBar() {
  tabBarHidden.value =
    adding.value ||
    activeTransactionKind.value != null ||
    editingTransaction.value != null;
}

watch([adding, activeTransactionKind, editingTransaction], syncTabBar);

onMounted(loadRates);

onActivated(async () => {
  syncTabBar();
  await loadAccounts();
  await loadTransactions();
});

onDeactivated(() => {
  tabBarHidden.value = false;
});

onUnmounted(() => {
  tabBarHidden.value = false;
});
</script>
