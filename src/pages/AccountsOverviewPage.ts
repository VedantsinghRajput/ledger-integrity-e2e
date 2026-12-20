import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { toCents } from '../utils/money';

export interface AccountRow {
  id: string;
  balanceCents: number;
  availableCents: number;
}

export class AccountsOverviewPage extends BasePage {
  readonly table: Locator;
  readonly accountLinks: Locator;

  constructor(page: Page) {
    super(page);
    this.table = page.locator('#accountTable');
    this.accountLinks = this.table.locator('tbody a');
  }

  async open() {
    await this.page.goto('overview.htm');
    await this.waitForAccounts();
  }

  /** The table is filled by an AJAX call after the page loads, so wait for real rows. */
  async waitForAccounts() {
    await expect(this.accountLinks.first()).toBeVisible();
  }

  async getAccounts(): Promise<AccountRow[]> {
    await this.waitForAccounts();
    const rows = this.table.locator('tbody tr').filter({ has: this.page.locator('a') });
    const count = await rows.count();
    const accounts: AccountRow[] = [];
    for (let i = 0; i < count; i++) {
      const cells = rows.nth(i).locator('td');
      accounts.push({
        id: (await cells.nth(0).innerText()).trim(),
        balanceCents: toCents(await cells.nth(1).innerText()),
        availableCents: toCents(await cells.nth(2).innerText()),
      });
    }
    return accounts;
  }

  async getBalance(accountId: string): Promise<number> {
    const account = (await this.getAccounts()).find((a) => a.id === accountId);
    if (!account) throw new Error(`Account ${accountId} not found in Accounts Overview`);
    return account.balanceCents;
  }

  /** The "Total" row at the bottom of the table */
  async getTotalCents(): Promise<number> {
    const totalRow = this.table.locator('tbody tr').filter({ hasText: 'Total' });
    return toCents(await totalRow.locator('td').nth(1).innerText());
  }
}
