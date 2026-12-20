import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export type AccountType = 'CHECKING' | 'SAVINGS';

export class OpenAccountPage extends BasePage {
  readonly accountTypeSelect: Locator;
  readonly fromAccountSelect: Locator;
  readonly openButton: Locator;
  readonly resultTitle: Locator;
  readonly newAccountId: Locator;

  constructor(page: Page) {
    super(page);
    this.accountTypeSelect = page.locator('#type');
    this.fromAccountSelect = page.locator('#fromAccountId');
    this.openButton = page.getByRole('button', { name: 'Open New Account' });
    this.resultTitle = page.locator('#openAccountResult h1.title');
    this.newAccountId = page.locator('#newAccountId');
  }

  async open() {
    await this.page.goto('openaccount.htm');
    // "From account" options are loaded by AJAX
    await expect(this.fromAccountSelect.locator('option').first()).toBeAttached();
  }

  /** Opens an account and returns the new account number shown on screen. */
  async openAccount(type: AccountType, fromAccountId?: string): Promise<string> {
    await this.accountTypeSelect.selectOption({ label: type });
    if (fromAccountId) await this.fromAccountSelect.selectOption(fromAccountId);
    await this.openButton.click();
    await expect(this.newAccountId).toHaveText(/^\d+$/);
    return (await this.newAccountId.innerText()).trim();
  }
}
