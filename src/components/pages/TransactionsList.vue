<template>
  <div class="w-full p-4">
    <div class="mb-4 grid grid-cols-[2.75rem_1fr_2.75rem] items-center">
      <button
        type="button"
        class="icon-button"
        aria-label="Back"
        @click="$emit('back')"
      >
        <ArrowLeft />
      </button>
      <div class="text-center text-sm font-medium text-white">
        {{ title }}
      </div>
      <span aria-hidden="true"></span>
    </div>

    <div v-if="transactions.length" class="space-y-3">
      <div
        v-for="group in groupedTransactions"
        :key="group.date"
        class="space-y-2"
      >
        <div
          class="px-1 text-xs font-medium uppercase tracking-wide text-zinc-400"
        >
          {{ group.label }}
        </div>

        <button
          v-for="transaction in group.items"
          :key="transaction.id"
          type="button"
          class="flex w-full items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-left"
          @click="emit('edit', transaction)"
        >
          <div class="min-w-0 flex-1">
            <div class="truncate text-sm font-medium text-white">
              {{ categoryLabel(transaction) }}
            </div>
            <div class="text-[11px] text-gray-400">
              {{ getAccountName(transaction.account_id) }}
            </div>
          </div>

          <div class="text-right">
            <div
              :class="[
                'text-sm font-semibold',
                moneyIn(transaction) ? 'text-green-400' : 'text-red-400',
              ]"
            >
              {{ moneyIn(transaction) ? '+' : '-' }}
              {{
                formatMinorValue(transaction.amount_minor, transaction.currency)
              }}
            </div>
            <div
              v-if="getUahEquivalentText(transaction)"
              class="text-[10px] text-gray-400"
            >
              {{ getUahEquivalentText(transaction) }}
            </div>
            <div v-if="transaction.note" class="text-[10px] text-gray-500">
              {{ transaction.note }}
            </div>
          </div>
        </button>
      </div>
    </div>

    <div
      v-else
      class="rounded-lg border border-zinc-800 bg-zinc-900 p-4 text-center text-sm text-gray-400"
    >
      No transactions
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { ArrowLeft } from 'lucide-vue-next';
import { asMinor, convertMinor, formatMinor } from '../../money.js';
import { refundTarget, transferPrefix } from '../../data/validate.js';

const props = defineProps({
  transactions: {
    type: Array,
    default: () => [],
  },
  accounts: {
    type: Array,
    default: () => [],
  },
  rates: {
    type: Object,
    default: () => ({}),
  },
  kind: {
    type: String,
    default: 'expense',
  },
  category: {
    type: String,
    default: null,
  },
});

const emit = defineEmits(['back', 'edit']);

const title = props.category
  ? props.category
  : props.kind === 'expense'
    ? 'Expenses'
    : props.kind === 'income'
      ? 'Income'
      : 'Transfers';

const accountLookup = computed(
  () =>
    new Map(
      props.accounts.map((account) => [String(account.id), account.name]),
    ),
);

const groupedTransactions = computed(() => {
  const groups = new Map();

  for (const transaction of [...props.transactions].sort(
    (a, b) => new Date(b.occurred_on) - new Date(a.occurred_on),
  )) {
    const dateKey = transaction.occurred_on || 'unknown';
    if (!groups.has(dateKey)) {
      groups.set(dateKey, {
        date: dateKey,
        label: formatDateHeader(dateKey),
        items: [],
      });
    }

    groups.get(dateKey).items.push(transaction);
  }

  return [...groups.values()];
});

function formatDateHeader(value) {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

function formatDate(value) {
  return formatDateHeader(value);
}

function getAccountName(accountId) {
  if (accountId === null || accountId === undefined) return 'Account';
  return accountLookup.value.get(String(accountId)) || 'Account';
}

function minorOf(value) {
  return asMinor(value) ?? 0n;
}

function absoluteMinor(value) {
  const minor = minorOf(value);
  return minor < 0n ? -minor : minor;
}

function moneyIn(transaction) {
  const refund = refundTarget(transaction.category);
  if (transferPrefix(transaction.category)) {
    return String(transaction.category).endsWith(':in');
  }
  if (refund) return transaction.kind === 'expense';
  return transaction.kind !== 'expense';
}

function categoryLabel(transaction) {
  if (transferPrefix(transaction.category)) return 'Transfer';
  const target = refundTarget(transaction.category);
  if (target) return `Refund · ${target}`;
  return transaction.category;
}

function getUahEquivalentText(transaction) {
  const currency = transaction.currency || 'UAH';
  if (!currency || currency === 'UAH') return '';

  const rate = props.rates?.[currency]?.perUnit ?? '1';
  const converted = convertMinor(
    absoluteMinor(transaction.amount_minor),
    currency,
    'UAH',
    rate,
  );

  if (converted == null) return '';
  return `≈ ${formatMinor(converted, 'UAH')}`;
}

function formatMinorValue(amountMinor, currency) {
  return formatMinor(absoluteMinor(amountMinor), currency || 'UAH');
}
</script>
