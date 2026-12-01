import assert from 'node:assert/strict';
import test from 'node:test';
import {
  accountCreateWrite,
  accountUpdateWrite,
  transactionUpdateWrite,
  transactionWrite,
  transferWrite,
  validateNote,
} from './validate.js';

const accounts = [
  { id: 1, currency: 'UAH', amount_minor: '1000', name: 'Cash' },
  { id: '2', currency: 'USD', amount_minor: '500', name: 'Card' },
];

const catalogs = {
  categories: ['Cash', 'Cards'],
  currencies: ['UAH', 'USD', 'EUR', 'BTC', 'USDT'],
};

function expense(overrides = {}) {
  return {
    accounts,
    accountId: 1,
    kind: 'expense',
    category: 'Food',
    amount: '10.50',
    occurredOn: '2026-10-08',
    note: '  lunch  ',
    ...overrides,
  };
}

test('writes a transaction amount as an exact minor-unit string', () => {
  const result = transactionWrite(expense());

  assert.equal(result.ok, true);
  assert.equal(result.value.amount_minor, '1050');
  assert.equal(typeof result.value.amount_minor, 'string');
  assert.equal(result.value.account_id, 1);
  assert.equal(result.value.note, 'lunch');
  assert.equal(result.value.occurred_on, '2026-10-08');
});

test('preserves a minor amount that JavaScript Number cannot represent', () => {
  const result = transactionWrite(
    expense({ amount: '9007199254740993.01' }),
  );

  assert.equal(result.ok, true);
  assert.equal(result.value.amount_minor, '900719925474099301');
  assert.notEqual(
    Number(result.value.amount_minor).toString(),
    result.value.amount_minor,
  );
});

test('requires a positive amount and a real date', () => {
  assert.equal(transactionWrite(expense({ amount: '' })).error, 'Invalid amount');
  assert.equal(transactionWrite(expense({ amount: '0' })).error, 'Invalid amount');
  assert.equal(transactionWrite(expense({ amount: '10.555' })).error, 'Invalid amount');
  assert.equal(transactionWrite(expense({ amount: 10.5 })).error, 'Invalid amount');
  assert.equal(transactionWrite(expense({ occurredOn: '' })).error, 'Enter a date');
  assert.equal(
    transactionWrite(expense({ occurredOn: '2026-02-31' })).error,
    'Invalid date',
  );
  assert.equal(
    transactionWrite(expense({ occurredOn: '06.10.2026' })).error,
    'Enter a date',
  );
});

test('keeps the transaction category and currency consistent with the account', () => {
  assert.equal(
    transactionWrite(expense({ category: 'Salary' })).error,
    'Category does not match the transaction type',
  );
  assert.equal(
    transactionWrite(expense({ kind: 'income', category: 'Food' })).error,
    'Category does not match the transaction type',
  );
  assert.equal(
    transactionWrite(expense({ currency: 'USD' })).error,
    'Currency does not match the account',
  );
  assert.equal(
    transactionWrite(expense({ kind: 'income', category: 'Salary', currency: 'UAH' }))
      .ok,
    true,
  );
});

test('rejects an account reference that is missing or not owned', () => {
  assert.equal(
    transactionWrite(expense({ accountId: '' })).error,
    'Add an account before creating a transaction',
  );
  assert.equal(
    transactionWrite(expense({ accountId: '99' })).error,
    'Account not found',
  );
  assert.equal(
    transactionWrite(expense({ accountId: 'abc' })).error,
    'Account not found',
  );
  assert.equal(
    transactionWrite(expense({ accountId: 0 })).error,
    'Account not found',
  );
  assert.equal(transactionWrite(expense({ accountId: '2' })).value.account_id, 2);
});

test('stores an empty note as null and rejects a malformed one', () => {
  assert.equal(validateNote('   ').value, null);
  assert.equal(validateNote(null).value, null);
  assert.equal(transactionWrite(expense({ note: '' })).value.note, null);
  assert.equal(transactionWrite(expense({ note: 'ok\nline' })).value.note, 'ok\nline');
  assert.equal(validateNote('bad\u0000note').error, 'Invalid note');
  assert.equal(validateNote(12).error, 'Invalid note');
  assert.equal(validateNote('x'.repeat(501)).error, 'Note is too long');
});

test('requires an account category and currency from the same catalogs', () => {
  const created = accountCreateWrite({
    name: '  Cash box ',
    category: 'Cash',
    currency: 'UAH',
    amount: '0',
    ...catalogs,
  });

  assert.equal(created.ok, true);
  assert.equal(created.value.name, 'Cash box');
  assert.equal(created.value.amount_minor, '0');
  assert.equal(typeof created.value.amount_minor, 'string');

  assert.equal(
    accountCreateWrite({
      name: 'Card',
      category: 'Food',
      currency: 'UAH',
      amount: '1',
      ...catalogs,
    }).error,
    'Unknown category',
  );
  assert.equal(
    accountCreateWrite({
      name: 'Card',
      category: 'Cash',
      currency: 'GBP',
      amount: '1',
      ...catalogs,
    }).error,
    'Unknown currency',
  );
  assert.equal(
    accountCreateWrite({
      name: 'Card',
      category: 'Cash',
      currency: 'USDT',
      amount: '1',
      ...catalogs,
    }).error,
    'Unknown currency',
  );
});

test('adjusts an account balance with an exact minor-unit transaction', () => {
  const same = accountUpdateWrite(accounts[0], {
    name: 'Cash',
    category: 'Cards',
    currency: 'UAH',
    amount: '10',
    categories: catalogs.categories,
  });
  assert.equal(same.ok, true);
  assert.equal(same.value.transaction, null);
  assert.equal(same.value.patch.amount_minor, undefined);

  const changed = accountUpdateWrite(accounts[0], {
    name: 'Cash',
    category: 'Cash',
    currency: 'UAH',
    amount: '10.50',
    categories: catalogs.categories,
    occurredOn: '2026-10-08',
  });
  assert.equal(changed.ok, true);
  assert.equal(changed.value.transaction.kind, 'income');
  assert.equal(changed.value.transaction.category, 'Balance change');
  assert.equal(changed.value.transaction.amount_minor, '50');
  assert.equal(changed.value.amountMinor, '1050');
  assert.equal(changed.value.patch.amount_minor, undefined);

  const mismatched = accountUpdateWrite(accounts[0], {
    name: 'Cash',
    category: 'Cash',
    currency: 'USD',
    amount: '10',
    categories: catalogs.categories,
  });
  assert.equal(mismatched.error, 'Currency does not match the account');
});

test('updates the amount, category, date, and note on the same account', () => {
  const result = transactionUpdateWrite(
    { id: 7, account_id: 1, kind: 'expense', category: 'Food' },
    expense({
      accountId: 2,
      category: 'Bills',
      amount: '2',
      occurredOn: '2026-11-01',
      note: 'tea',
    }),
  );

  assert.equal(result.ok, true);
  assert.equal(result.value.id, 7);
  assert.equal(result.value.patch.account_id, undefined);
  assert.equal(result.value.patch.kind, 'expense');
  assert.equal(result.value.patch.category, 'Bills');
  assert.equal(result.value.patch.amount_minor, '200');
  assert.equal(result.value.patch.occurred_on, '2026-11-01');
  assert.equal(result.value.patch.note, 'tea');
});

test('rejects an edit the transaction form would reject', () => {
  assert.equal(
    transactionUpdateWrite(
      { id: 7, account_id: 1, category: 'Food' },
      expense({ category: 'Salary' }),
    ).error,
    'Category does not match the transaction type',
  );
  assert.equal(
    transactionUpdateWrite({ id: 'nope', account_id: 1 }, expense()).error,
    'Transaction not found',
  );
});

test('keeps a balance-change category only on a balance-change transaction', () => {
  const kept = transactionUpdateWrite(
    { id: 3, account_id: 1, kind: 'income', category: 'Balance change' },
    expense({ kind: 'income', category: 'Balance change', amount: '1' }),
  );
  assert.equal(kept.ok, true);
  assert.equal(kept.value.patch.category, 'Balance change');

  assert.equal(
    transactionUpdateWrite(
      { id: 3, account_id: 1, kind: 'expense', category: 'Food' },
      expense({ category: 'Balance change' }),
    ).error,
    'Category does not match the transaction type',
  );
});

test('stores a refund as the other type with a reversed amount', () => {
  const result = transactionWrite(
    expense({ category: 'Refund', refundCategory: 'Salary', amount: '10' }),
  );

  assert.equal(result.ok, true);
  assert.equal(result.value.kind, 'income');
  assert.equal(result.value.category, 'Refund:Salary');
  assert.equal(result.value.amount_minor, '1000');
});

test('rejects a refund aimed at the same type', () => {
  assert.equal(
    transactionWrite(expense({ category: 'Refund' })).error,
    'Select a category',
  );
  assert.equal(
    transactionWrite(expense({ category: 'Refund', refundCategory: 'Food' }))
      .error,
    'Category does not match the transaction type',
  );
});

test('refuses to change the transaction type', () => {
  assert.equal(
    transactionUpdateWrite(
      { id: 7, account_id: 1, kind: 'expense', category: 'Food', amount_minor: '1000' },
      expense({ kind: 'income', category: 'Salary' }),
    ).error,
    'Type cannot be changed',
  );
});

test('keeps a refund on the type it reverses', () => {
  const result = transactionUpdateWrite(
    {
      id: 7,
      account_id: 1,
      kind: 'income',
      category: 'Refund:Salary',
      amount_minor: '1000',
    },
    expense({
      kind: 'expense',
      category: 'Refund',
      refundCategory: 'Freelance',
      amount: '4',
    }),
  );

  assert.equal(result.ok, true);
  assert.equal(result.value.patch.kind, 'income');
  assert.equal(result.value.patch.category, 'Refund:Freelance');
  assert.equal(result.value.patch.amount_minor, '400');
});

test('writes a transfer out of one account and into another', () => {
  const result = transferWrite(
    {
      accounts,
      fromAccountId: 1,
      toAccountId: '1',
      amount: '5',
      occurredOn: '2026-12-01',
      note: '',
    },
    'Transfer:pair',
  );
  assert.equal(result.error, 'Choose a different account');

  const moved = transferWrite(
    {
      accounts,
      fromAccountId: 1,
      toAccountId: 2,
      fromAmount: '5',
      occurredOn: '2026-12-01',
      note: 'move',
    },
    'Transfer:pair',
  );
  assert.equal(moved.error, 'Enter the amount to add');

  const exchanged = transferWrite(
    {
      accounts,
      fromAccountId: 1,
      toAccountId: 2,
      fromAmount: '5',
      toAmount: '10',
      occurredOn: '2026-12-01',
      note: 'move',
    },
    'Transfer:pair',
  );
  assert.equal(exchanged.ok, true);
  assert.equal(exchanged.value.out.amount_minor, '500');
  assert.equal(exchanged.value.in.amount_minor, '1000');
  assert.equal(exchanged.value.in.account_id, 2);

  const sameCurrency = transferWrite(
    {
      accounts: [
        accounts[0],
        { id: 3, currency: 'UAH', amount_minor: '0', name: 'Card' },
      ],
      fromAccountId: 1,
      toAccountId: 3,
      amount: '5',
      occurredOn: '2026-12-01',
      note: 'move',
    },
    'Transfer:pair',
  );
  assert.equal(sameCurrency.ok, true);
  assert.equal(sameCurrency.value.out.kind, 'expense');
  assert.equal(sameCurrency.value.out.amount_minor, '500');
  assert.equal(sameCurrency.value.out.category, 'Transfer:pair:out');
  assert.equal(sameCurrency.value.in.account_id, 3);
  assert.equal(sameCurrency.value.in.amount_minor, '500');
  assert.equal(sameCurrency.value.in.kind, 'income');
  assert.equal(sameCurrency.value.in.category, 'Transfer:pair:in');
  assert.equal(sameCurrency.value.out.note, 'move');
});

test('rejects a balance-change category from the transaction form', () => {
  assert.equal(
    transactionWrite(expense({ category: 'Balance change' })).error,
    'Category does not match the transaction type',
  );
});
