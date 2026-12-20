import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

export class TransferFundsPage extends BasePage {
  readonly amountInput: Locator;
  readonly fromAccountSelect: Locator;
  readonly toAccountSelect: Locator;
  readonly transferButton: Locator;
  readonly resultTitle: Locator;
  readonly resultAmount: Locator;
  readonly resultFrom: Locator;
  readonly resultTo: Locator;
  readonly errorPanel: Locator;

  constructor(page: Page) {
    super(page);
    this.amountInput = page.locator('#amount');
    this.fromAccountSelect = page.locator('#fromAccountId');
    this.toAccountSelect = page.locator('#toAccountId');
    this.transferButton = page.getByRole('button', { name: 'Transfer' });
    this.resultTitle = page.locator('#showResult h1.title');
    this.resultAmount = page.locator('#amountResult');
    this.resultFrom = page.locator('#fromAccountIdResult');
    this.resultTo = page.locator('#toAccountIdResult');
    this.errorPanel = page.locator('#showError');
  }

  async open() {
    await this.page.goto('transfer.htm');
    await expect(this.fromAccountSelect.locator('option').first()).toBeAttached();
  }

  async transfer(amount: string, fromAccountId: string, toAccountId: string) {
    await this.amountInput.fill(amount);
    await this.fromAccountSelect.selectOption(fromAccountId);
    await this.toAccountSelect.selectOption(toAccountId);
    await this.transferButton.click();
  }
}
