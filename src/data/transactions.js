import { supabase } from '../supabase.js';
import { DataError } from './errors.js';
import { withAmountMinor } from './rows.js';
import { getSession, requireSession } from './session.js';
import { transactionUpdateWrite, transactionWrite, wireAccountId } from './validate.js';

export async function listTransactions() {
  const session = await getSession();
  if (!session) return [];

  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .order('occurred_on', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []).map(withAmountMinor);
}

export async function insertTransaction(payload) {
  await requireSession('Sign in to save the transaction');

  const { data, error } = await supabase
    .from('transactions')
    .insert([payload])
    .select();

  if (error) throw new Error(error.message);
  return withAmountMinor(data?.[0] ?? null);
}

export async function createTransaction(draft) {
  const built = transactionWrite(draft);
  if (!built.ok) throw new DataError(built.error);
  return insertTransaction(built.value);
}

export async function updateTransaction(transaction, draft) {
  const built = transactionUpdateWrite(transaction, draft);
  if (!built.ok) throw new DataError(built.error);

  await requireSession('Sign in to change the transaction');

  const { data, error } = await supabase
    .from('transactions')
    .update(built.value.patch)
    .eq('id', built.value.id)
    .select();

  if (error) throw new Error(error.message);
  if (!data?.[0]) throw new DataError('Could not save the transaction');
  return withAmountMinor(data[0]);
}

export async function deleteTransaction(transaction) {
  const id = wireAccountId(transaction?.id);
  if (id == null) throw new DataError('Transaction not found');

  await requireSession('Sign in to delete the transaction');

  const { data, error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id)
    .select();

  if (error) throw new Error(error.message);
  if (!data?.length) throw new DataError('Transaction not found');
}
