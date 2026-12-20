import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';
import { Payee } from '../data/payee.factory';

export class BillPayPage extends BasePage {
  readonly verifyAccountInput: Locator;
  readonly amountInput: Locator;
  readonly fromAccountSelect: Locator;
  readonly sendButton: Locator;
  readonly resultTitle: Locator;
  readonly resultPayeeName: Locator;
  readonly resultAmount: Locator;
  readonly resultFromAccount: Locator;
  readonly payeeNameError: Locator;
  readonly accountMismatchError: Locator;
  readonly amountEmptyError: Locator;
  readonly amountInvalidError: Locator;

  constructor(page: Page) {
    super(page);
    this.verifyAccountInput = page.locator('input[name="verifyAccount"]');
    this.amountInput = page.locator('input[name="amount"]');
    this.fromAccountSelect = page.locator('select[name="fromAccountId"]');
    this.sendButton = page.getByRole('button', { name: 'Send Payment' });
    this.resultTitle = page.locator('#billpayResult h1.title');
    this.resultPayeeName = page.locator('#payeeName');
    this.resultAmount = page.locator('#billpayResult #amount');
    this.resultFromAccount = page.locator('#billpayResult #fromAccountId');
    this.payeeNameError = page.locator('#validationModel-name');
    this.accountMismatchError = page.locator('#validationModel-verifyAccount-mismatch');
    this.amountEmptyError = page.locator('#validationModel-amount-empty');
    this.amountInvalidError = page.locator('#validationModel-amount-invalid');
  }

  private payeeField(name: string): Locator {
    return this.page.locator(`input[name="payee.${name}"]`);
  }

  async open() {
    await this.page.goto('billpay.htm');
    await expect(this.fromAccountSelect.locator('option').first()).toBeAttached();
  }

  async fillPayee(p: Partial<Payee>, verifyAccount?: string) {
    const map: Record<string, string | undefined> = {
      name: p.name,
      'address.street': p.street,
      'address.city': p.city,
      'address.state': p.state,
      'address.zipCode': p.zipCode,
      phoneNumber: p.phone,
      accountNumber: p.accountNumber,
    };
    for (const [field, value] of Object.entries(map)) {
      if (value !== undefined) await this.payeeField(field).fill(value);
    }
    const verify = verifyAccount ?? p.accountNumber;
    if (verify !== undefined) await this.verifyAccountInput.fill(verify);
  }

  async pay(p: Payee, amount: string, fromAccountId?: string, verifyAccount?: string) {
    await this.fillPayee(p, verifyAccount);
    await this.amountInput.fill(amount);
    if (fromAccountId) await this.fromAccountSelect.selectOption(fromAccountId);
    await this.sendButton.click();
  }
}
