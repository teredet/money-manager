import {
  asMinor,
  formatMinorInput,
  minorDigits,
  minorToWire,
  parseMajorToMinor,
} from '../money.js';

export const NOTE_MAX_LENGTH = 500;
export const CATEGORY_MAX_LENGTH = 80;

export const INCOME_CATEGORIES = Object.freeze([
  'Salary',
  'Freelance',
  'Investments',
  'Other',
]);

export const EXPENSE_CATEGORIES = Object.freeze([
  'Food',
  'Transport',
  'Bills',
  'Shopping',
  'Other',
]);

export const BALANCE_CHANGE_CATEGORY = 'Balance change';
export const REFUND_CATEGORY = 'Refund';

export function oppositeKind(kind) {
  if (kind === 'expense') return 'income';
  if (kind === 'income') return 'expense';
  return null;
}

export function refundTarget(category) {
  if (typeof category !== 'string' || !category.startsWith('Refund:')) return null;
  const target = category.slice('Refund:'.length);
  return target || null;
}

export function presentedKind(transaction) {
  const kind = transaction?.kind;
  if (transferPrefix(transaction?.category)) return 'transfer';
  if (refundTarget(transaction?.category)) return oppositeKind(kind);
  return kind ?? null;
}

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

function fail(error) {
  return { ok: false, error };
}

function ok(value) {
  return { ok: true, value };
}

export function baseCategoriesForKind(kind) {
  if (kind === 'income') return INCOME_CATEGORIES;
  if (kind === 'expense') return EXPENSE_CATEGORIES;
  return [];
}

export function categoriesForKind(kind) {
  const categories = baseCategoriesForKind(kind);
  if (!categories.length) return [];
  return [...categories, REFUND_CATEGORY];
}

export function todayIsoDate(timeZone = 'Europe/Kyiv', now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function canonicalAccountId(accountId) {
  if (typeof accountId === 'bigint') {
    if (accountId <= 0n) return null;
    return accountId.toString();
  }

  if (typeof accountId === 'number') {
    if (!Number.isSafeInteger(accountId) || accountId <= 0) return null;
    return String(accountId);
  }

  if (typeof accountId === 'string' && /^[1-9]\d*$/.test(accountId)) {
    return accountId;
  }

  return null;
}

export function wireAccountId(accountId) {
  const canonical = canonicalAccountId(accountId);
  if (canonical == null) return null;
  if (typeof accountId === 'number') return accountId;
  if (canonical.length < 16) return Number(canonical);
  return canonical;
}

export function validateNote(note) {
  if (note == null) return ok(null);
  if (typeof note !== 'string' || CONTROL_CHARS.test(note)) {
    return fail('Invalid note');
  }

  const trimmed = note.trim();
  if (!trimmed) return ok(null);
  if (trimmed.length > NOTE_MAX_LENGTH) return fail('Note is too long');
  return ok(trimmed);
}

export function validateOccurredOn(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return fail('Enter a date');
  }

  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return fail('Invalid date');
  }

  return ok(value);
}

export function validateAccountCurrencyCategory({
  category,
  currency,
  categories,
  currencies,
}) {
  if (typeof category !== 'string' || !categories?.includes(category)) {
    return fail('Unknown category');
  }
  if (typeof currency !== 'string' || !currencies?.includes(currency)) {
    return fail('Unknown currency');
  }
  if (minorDigits(currency) == null) {
    return fail('Unknown currency');
  }

  return ok({ category, currency });
}

export function validateAccountRef(accountId, accounts) {
  if (accountId == null || accountId === '') {
    return fail('Add an account before creating a transaction');
  }

  const id = canonicalAccountId(accountId);
  if (id == null || !Array.isArray(accounts)) {
    return fail('Account not found');
  }

  const account = accounts.find((item) => canonicalAccountId(item?.id) === id);
  if (!account) return fail('Account not found');

  const stored = account.currency;
  const currency =
    minorDigits(stored) != null ? stored : String(stored || '').toUpperCase();
  if (minorDigits(currency) == null) {
    return fail('This account currency is not supported');
  }

  return ok({ account, id, currency });
}

function validateName(name) {
  if (typeof name !== 'string' || !name.trim()) return fail('Enter a name');
  return ok(name.trim());
}

function validateAccountAmount(amount, currency) {
  if (typeof amount !== 'string') return fail('Invalid amount');
  const minor = parseMajorToMinor(amount, currency);
  if (minor == null) return fail('Invalid amount');
  return ok(minor);
}

function validateTransactionAmount(amount, currency) {
  const parsed = validateAccountAmount(amount, currency);
  if (!parsed.ok || parsed.value <= 0n) return fail('Invalid amount');
  return parsed;
}

export function accountCreateWrite(draft) {
  const name = validateName(draft?.name);
  if (!name.ok) return name;

  const pair = validateAccountCurrencyCategory({
    category: draft?.category,
    currency: draft?.currency,
    categories: draft?.categories,
    currencies: draft?.currencies,
  });
  if (!pair.ok) return pair;

  const amount = validateAccountAmount(draft?.amount, pair.value.currency);
  if (!amount.ok) return amount;

  return ok({
    name: name.value,
    category: pair.value.category,
    currency: pair.value.currency,
    amount_minor: minorToWire(amount.value),
  });
}

export function accountUpdateWrite(account, draft) {
  if (!account || wireAccountId(account.id) == null) {
    return fail('Account not found');
  }

  const name = validateName(draft?.name);
  if (!name.ok) return name;

  if (
    typeof draft?.category !== 'string' ||
    !draft.categories?.includes(draft.category)
  ) {
    return fail('Unknown category');
  }

  const currency = account.currency;
  if (minorDigits(currency) == null) {
    return fail('This account currency is not supported');
  }
  if (
    draft.currency != null &&
    draft.currency !== '' &&
    draft.currency !== currency
  ) {
    return fail('Currency does not match the account');
  }

  const next = validateAccountAmount(draft?.amount, currency);
  if (!next.ok) return next;

  const previous = asMinor(account.amount_minor);
  const patch = {
    name: name.value,
    category: draft.category,
  };
  let transaction = null;

  if (previous == null) {
    patch.amount_minor = minorToWire(next.value);
  } else if (previous !== next.value) {
    const delta = next.value - previous;
    const magnitude = delta < 0n ? -delta : delta;
    const written = transactionWrite(
      {
        accounts: [account],
        accountId: account.id,
        kind: delta > 0n ? 'income' : 'expense',
        category: BALANCE_CHANGE_CATEGORY,
        currency,
        amount: formatMinorInput(magnitude, currency),
        occurredOn: draft.occurredOn ?? todayIsoDate(),
        note: null,
      },
      { allowBalanceChange: true },
    );
    if (!written.ok) return written;
    transaction = written.value;
  }

  return ok({
    id: wireAccountId(account.id),
    patch,
    amountMinor: minorToWire(next.value),
    transaction,
  });
}

export function transactionWrite(draft, options = {}) {
  const ref = validateAccountRef(draft?.accountId, draft?.accounts);
  if (!ref.ok) return ref;

  const kind = draft?.kind;
  if (kind !== 'income' && kind !== 'expense') return fail('Unknown type');

  const category =
    typeof draft?.category === 'string' ? draft.category.trim() : '';
  if (!category || category.length > CATEGORY_MAX_LENGTH) {
    return fail('Unknown category');
  }

  const balanceChange =
    options.allowBalanceChange === true && category === BALANCE_CHANGE_CATEGORY;
  const refund = category === REFUND_CATEGORY;
  const allowed = baseCategoriesForKind(kind);
  if (!balanceChange && !refund && !allowed.includes(category)) {
    return fail('Category does not match the transaction type');
  }

  if (
    draft.currency != null &&
    draft.currency !== '' &&
    draft.currency !== ref.value.currency
  ) {
    return fail('Currency does not match the account');
  }

  const amount = validateTransactionAmount(draft?.amount, ref.value.currency);
  if (!amount.ok) return amount;

  const occurred = validateOccurredOn(draft?.occurredOn);
  if (!occurred.ok) return occurred;

  const note = validateNote(draft?.note);
  if (!note.ok) return note;

  let storedKind = kind;
  let storedCategory = category;
  let storedAmount = amount.value;

  if (refund) {
    const targetKind = oppositeKind(kind);
    const target =
      typeof draft?.refundCategory === 'string'
        ? draft.refundCategory.trim()
        : '';
    if (!target) return fail('Select a category');
    if (!baseCategoriesForKind(targetKind).includes(target)) {
      return fail('Category does not match the transaction type');
    }
    storedKind = targetKind;
    storedCategory = `Refund:${target}`;
    storedAmount = amount.value;
  }

  return ok({
    account_id: wireAccountId(ref.value.id),
    kind: storedKind,
    category: storedCategory,
    amount_minor: minorToWire(storedAmount),
    occurred_on: occurred.value,
    note: note.value,
  });
}

export function transferPairKey() {
  return `Transfer:${crypto.randomUUID()}`;
}

export function transferPrefix(category) {
  if (typeof category !== 'string') return null;
  const match = category.match(/^(Transfer:[^:]+)/);
  return match?.[1] ?? null;
}

export function transferWrite(draft, pairCategory = transferPairKey()) {
  const from = validateAccountRef(draft?.fromAccountId, draft?.accounts);
  if (!from.ok) return from;
  const to = validateAccountRef(draft?.toAccountId, draft?.accounts);
  if (!to.ok) return to;
  if (from.value.id === to.value.id) return fail('Choose a different account');

  const sameCurrency = from.value.currency === to.value.currency;
  const removed = validateTransactionAmount(
    sameCurrency ? draft?.amount : (draft?.fromAmount ?? draft?.amount),
    from.value.currency,
  );
  if (!removed.ok) return sameCurrency ? removed : fail('Enter the amount to remove');
  const added = sameCurrency
    ? removed
    : validateTransactionAmount(draft?.toAmount, to.value.currency);
  if (!added.ok) return fail('Enter the amount to add');
  const occurred = validateOccurredOn(draft?.occurredOn);
  if (!occurred.ok) return occurred;
  const note = validateNote(draft?.note);
  if (!note.ok) return note;

  const prefix = transferPrefix(pairCategory);
  if (!prefix) return fail('Transaction not found');

  const shared = {
    occurred_on: occurred.value,
    note: note.value,
  };

  return ok({
    out: {
      ...shared,
      account_id: wireAccountId(from.value.id),
      kind: 'expense',
      category: `${prefix}:out`,
      amount_minor: minorToWire(removed.value),
    },
    in: {
      ...shared,
      account_id: wireAccountId(to.value.id),
      kind: 'income',
      category: `${prefix}:in`,
      amount_minor: minorToWire(added.value),
    },
  });
}

export function transactionUpdateWrite(transaction, draft) {
  const id = wireAccountId(transaction?.id);
  if (id == null) return fail('Transaction not found');
  const currentKind = presentedKind(transaction);
  if (currentKind && draft?.kind !== currentKind) {
    return fail('Type cannot be changed');
  }

  const built = transactionWrite(
    { ...draft, accountId: transaction.account_id },
    {
      allowBalanceChange:
        transaction.category === BALANCE_CHANGE_CATEGORY &&
        draft?.category === BALANCE_CHANGE_CATEGORY,
    },
  );
  if (!built.ok) return built;

  const patch = { ...built.value };
  delete patch.account_id;
  return ok({ id, patch });
}
