import { supabase } from '../supabase.js';
import { DataError } from './errors.js';
import { withAmountMinor } from './rows.js';
import { getSession, requireSession } from './session.js';
import {
  transactionUpdateWrite,
  transactionWrite,
  transferPrefix,
  transferWrite,
  wireAccountId,
} from './validate.js';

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

export async function createTransfer(draft) {
  const built = transferWrite(draft);
  if (!built.ok) throw new DataError(built.error);

  const outgoing = await insertTransaction(built.value.out);
  try {
    await insertTransaction(built.value.in);
  } catch (error) {
    await supabase.from('transactions').delete().eq('id', outgoing?.id);
    throw error;
  }
  return outgoing;
}

export async function updateTransfer(outgoing, incoming, draft) {
  const outId = wireAccountId(outgoing?.id);
  const inId = wireAccountId(incoming?.id);
  if (outId == null || inId == null) throw new DataError('Transaction not found');

  const built = transferWrite(draft, outgoing.category);
  if (!built.ok) throw new DataError(built.error);

  await requireSession('Sign in to change the transaction');

  const outResult = await supabase
    .from('transactions')
    .update(built.value.out)
    .eq('id', outId)
    .select();
  if (outResult.error) throw new Error(outResult.error.message);
  if (!outResult.data?.[0]) throw new DataError('Could not save the transaction');

  const inResult = await supabase
    .from('transactions')
    .update(built.value.in)
    .eq('id', inId)
    .select();
  if (inResult.error) throw new Error(inResult.error.message);
  if (!inResult.data?.[0]) throw new DataError('Could not save the transaction');

  return withAmountMinor(outResult.data[0]);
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

  const prefix = transferPrefix(transaction.category);

  const query = supabase.from('transactions').delete().select();
  const { data, error } = prefix
    ? await query.like('category', `${prefix}:%`)
    : await query.eq('id', id);

  if (error) throw new Error(error.message);
  if (!data?.length) throw new DataError('Transaction not found');
}
