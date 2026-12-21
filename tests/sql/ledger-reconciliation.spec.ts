import { test, expect } from '../../src/fixtures/api-fixtures';
import { ParaBankApi } from '../../src/api/ParaBankApi';
import { LedgerDb } from '../../src/db/LedgerDb';

/**
 * Ledger reconciliation with SQL.
 *
 * The customer's accounts and transactions are pulled from the REST API into an
 * in-memory SQLite database, and the money rules are checked with SQL queries
 * (see src/db/LedgerDb.ts for the queries themselves).
 */

/** Copies the customer's current accounts and every transaction of those accounts into the db. */
async function loadLedger(api: ParaBankApi, customerId: number, db: LedgerDb): Promise<void> {
  const accounts = await api.getAccounts(customerId);
  const transactions = [];
  for (const account of accounts) {
    transactions.push(...(await api.getTransactions(account.id)));
  }
  db.load(accounts, transactions);
}

test.describe('Ledger reconciliation (SQL)', () => {
  let db: LedgerDb;
  let checkingId: number;
  let savingsId: number;

  test.beforeEach(async ({ api, apiCustomer }) => {
    db = new LedgerDb();
    checkingId = (await api.getAccounts(apiCustomer.id))[0].id;
    savingsId = (await api.createAccount(apiCustomer.id, 'SAVINGS', checkingId)).id;
  });

  test.afterEach(() => db.close());

  test('balances change exactly by the transactions recorded, and total money is conserved @smoke @regression', async ({
    api,
    apiCustomer,
  }) => {
    await loadLedger(api, apiCustomer.id, db);
    db.snapshotBalances();
    const lastIdBefore = db.maxTransactionId();
    const totalBefore = db.totalBalanceCents();

    // A few transfers in both directions, including 1 cent and the same amount twice
    for (const [from, to, cents] of [
      [checkingId, savingsId, 1],
      [checkingId, savingsId, 2500],
      [savingsId, checkingId, 999],
      [checkingId, savingsId, 2500],
    ]) {
      expect((await api.transfer(from, to, cents)).status()).toBe(200);
    }

    await loadLedger(api, apiCustomer.id, db);

    expect(db.balanceChangesNotExplainedByTransactions(lastIdBefore)).toEqual([]);
    expect(db.totalBalanceCents()).toBe(totalBefore);
  });

  test('every transfer is double-entry: each debit has a matching credit @regression', async ({
    api,
    apiCustomer,
  }) => {
    for (const cents of [750, 750, 3]) {
      expect((await api.transfer(checkingId, savingsId, cents)).status()).toBe(200);
    }

    await loadLedger(api, apiCustomer.id, db);

    expect(db.unmatchedTransfers()).toEqual([]);
  });

  test('every balance is explained by its full transaction history @regression @known-defect', async ({
    api,
    apiCustomer,
  }) => {
    test.info().annotations.push({
      type: 'known-defect',
      description:
        "Audit gap: a new customer's first account opens with $515.50 but has no transaction for that deposit, " +
        'so its balance cannot be rebuilt from its history. Accounts opened later reconcile correctly.',
    });
    test.fail();

    await loadLedger(api, apiCustomer.id, db);

    expect(db.balancesNotExplainedByHistory()).toEqual([]);
  });
});
