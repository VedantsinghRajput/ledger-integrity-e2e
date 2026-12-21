import { DatabaseSync } from 'node:sqlite';
import { ApiAccount, ApiTransaction } from '../api/ParaBankApi';
import { dollarsToCents } from '../utils/money';

/**
 * An in-memory SQLite copy of one customer's ledger, used to check money rules with SQL.
 *
 * Why copy the data into SQL at all? Questions like "does every transfer have a matching
 * credit?" or "does each balance match its transaction history?" are one GROUP BY / JOIN
 * in SQL, and the query reads almost like the rule itself.
 *
 * Uses `node:sqlite`, which is built into Node.js 22, so there is no database to install.
 * Every amount is stored as INTEGER cents, never as a floating point number.
 */
export class LedgerDb {
  private readonly db = new DatabaseSync(':memory:');

  constructor() {
    this.db.exec(`
      CREATE TABLE accounts (
        id            INTEGER PRIMARY KEY,
        type          TEXT    NOT NULL,
        balance_cents INTEGER NOT NULL
      );

      -- Balances saved before an action, so we can compare "before" and "after".
      -- No foreign key here: the snapshot must survive when the accounts are reloaded.
      CREATE TABLE balance_snapshots (
        account_id    INTEGER PRIMARY KEY,
        balance_cents INTEGER NOT NULL
      );

      CREATE TABLE transactions (
        id           INTEGER PRIMARY KEY,
        account_id   INTEGER NOT NULL REFERENCES accounts(id),
        type         TEXT    NOT NULL CHECK (type IN ('Credit', 'Debit')),
        amount_cents INTEGER NOT NULL,
        date_ms      INTEGER NOT NULL,
        description  TEXT    NOT NULL
      );
    `);
  }

  /** Replaces the stored accounts and transactions with fresh data from the API. */
  load(accounts: ApiAccount[], transactions: ApiTransaction[]): void {
    this.db.exec('DELETE FROM transactions; DELETE FROM accounts;');

    const insertAccount = this.db.prepare('INSERT INTO accounts (id, type, balance_cents) VALUES (?, ?, ?)');
    for (const account of accounts) {
      insertAccount.run(account.id, account.type, dollarsToCents(account.balance));
    }

    const insertTransaction = this.db.prepare(
      'INSERT INTO transactions (id, account_id, type, amount_cents, date_ms, description) VALUES (?, ?, ?, ?, ?, ?)',
    );
    for (const t of transactions) {
      insertTransaction.run(t.id, t.accountId, t.type, dollarsToCents(t.amount), t.date, t.description);
    }
  }

  /** Saves the current balances as the "before" picture. */
  snapshotBalances(): void {
    this.db.exec(`
      DELETE FROM balance_snapshots;
      INSERT INTO balance_snapshots (account_id, balance_cents) SELECT id, balance_cents FROM accounts;
    `);
  }

  /** Highest transaction id stored. ParaBank ids only go up, so anything above this is newer. */
  maxTransactionId(): number {
    const row = this.db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM transactions').get() as {
      max_id: number;
    };
    return row.max_id;
  }

  /** Sum of all account balances, in cents. */
  totalBalanceCents(): number {
    const row = this.db.prepare('SELECT COALESCE(SUM(balance_cents), 0) AS total FROM accounts').get() as {
      total: number;
    };
    return row.total;
  }

  /**
   * Double-entry check. Every "Funds Transfer Sent" debit must have a "Funds Transfer Received"
   * credit for the same amount on the same day. Grouping by amount and date also catches a
   * missing or extra half when two transfers have the same amount.
   * Returns the groups where the two sides do not match (empty means all good).
   */
  unmatchedTransfers(): { amount_cents: number; date_ms: number; sent: number; received: number }[] {
    return this.db
      .prepare(
        `
        SELECT amount_cents,
               date_ms,
               SUM(CASE WHEN type = 'Debit'  AND description = 'Funds Transfer Sent'     THEN 1 ELSE 0 END) AS sent,
               SUM(CASE WHEN type = 'Credit' AND description = 'Funds Transfer Received' THEN 1 ELSE 0 END) AS received
        FROM transactions
        WHERE description IN ('Funds Transfer Sent', 'Funds Transfer Received')
        GROUP BY amount_cents, date_ms
        HAVING sent <> received
        `,
      )
      .all() as { amount_cents: number; date_ms: number; sent: number; received: number }[];
  }

  /**
   * Reconciliation since the snapshot. For each account:
   *   balance now - balance at snapshot  must equal  credits - debits recorded after the snapshot.
   * Returns the accounts where it does not (empty means all good).
   */
  balanceChangesNotExplainedByTransactions(
    afterTransactionId: number,
  ): { account_id: number; balance_change: number; transaction_total: number }[] {
    return this.db
      .prepare(
        `
        SELECT a.id                                   AS account_id,
               a.balance_cents - s.balance_cents      AS balance_change,
               COALESCE(SUM(CASE t.type WHEN 'Credit' THEN t.amount_cents
                                        ELSE -t.amount_cents END), 0) AS transaction_total
        FROM accounts a
        JOIN balance_snapshots s ON s.account_id = a.id
        LEFT JOIN transactions t ON t.account_id = a.id AND t.id > ?
        GROUP BY a.id
        HAVING balance_change <> transaction_total
        `,
      )
      .all(afterTransactionId) as { account_id: number; balance_change: number; transaction_total: number }[];
  }

  /**
   * Full-history check. Each balance should equal all of its credits minus all of its debits,
   * which assumes every movement of money (including the opening deposit) is recorded.
   * Returns the accounts where it does not (empty means all good).
   */
  balancesNotExplainedByHistory(): { account_id: number; balance_cents: number; history_total: number }[] {
    return this.db
      .prepare(
        `
        SELECT a.id            AS account_id,
               a.balance_cents AS balance_cents,
               COALESCE(SUM(CASE t.type WHEN 'Credit' THEN t.amount_cents
                                        ELSE -t.amount_cents END), 0) AS history_total
        FROM accounts a
        LEFT JOIN transactions t ON t.account_id = a.id
        GROUP BY a.id
        HAVING balance_cents <> history_total
        `,
      )
      .all() as { account_id: number; balance_cents: number; history_total: number }[];
  }

  close(): void {
    this.db.close();
  }
}
