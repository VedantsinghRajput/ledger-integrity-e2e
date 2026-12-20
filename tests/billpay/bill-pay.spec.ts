import { test, expect } from '../../src/fixtures/test-fixtures';
import { buildPayee } from '../../src/data/payee.factory';
import { Messages } from '../../src/data/messages';
import { centsToInput, formatUsd } from '../../src/utils/money';

test.describe('Bill Pay', () => {
  let accountId: string;

  test.beforeEach(async ({ loggedInPage, accountsPage }) => {
    await accountsPage.open();
    accountId = (await accountsPage.getAccounts())[0].id;
  });

  test('customer can pay a bill and the balance is reduced @smoke @regression', async ({
    billPayPage,
    accountsPage,
  }) => {
    const payee = buildPayee();
    const amountCents = 4275; // $42.75
    const balanceBefore = await accountsPage.getBalance(accountId);

    await billPayPage.open();
    await billPayPage.pay(payee, centsToInput(amountCents), accountId);

    await expect(billPayPage.resultTitle).toHaveText(Messages.billPay.complete);
    await expect(billPayPage.resultPayeeName).toHaveText(payee.name);
    await expect(billPayPage.resultAmount).toHaveText(formatUsd(amountCents));
    await expect(billPayPage.resultFromAccount).toHaveText(accountId);

    await accountsPage.open();
    expect(await accountsPage.getBalance(accountId)).toBe(balanceBefore - amountCents);
  });

  test('empty form shows validation errors and no payment is made @regression', async ({
    billPayPage,
  }) => {
    await billPayPage.open();
    await billPayPage.sendButton.click();

    await expect(billPayPage.payeeNameError).toHaveText(Messages.billPay.payeeNameRequired);
    await expect(billPayPage.amountEmptyError).toHaveText(Messages.billPay.amountRequired);
    await expect(billPayPage.resultTitle).toBeHidden();
  });

  test('mismatched account numbers are rejected @regression', async ({ billPayPage }) => {
    const payee = buildPayee({ accountNumber: '12345' });

    await billPayPage.open();
    await billPayPage.pay(payee, '10.00', accountId, '54321');

    await expect(billPayPage.accountMismatchError).toHaveText(Messages.billPay.accountMismatch);
    await expect(billPayPage.resultTitle).toBeHidden();
  });
});
