import { test, expect } from '../../src/fixtures/test-fixtures';
import { buildPayee } from '../../src/data/payee.factory';
import { Messages } from '../../src/data/messages';
import { formatUsd } from '../../src/utils/money';

/**
 * Edge cases for Bill Pay: invalid amounts, unusual payee names and duplicate submission.
 *
 * Tests marked test.fail() assert the CORRECT business rule and document a defect that
 * ParaBank currently has (observed against the live demo on 2026-12-20). If ParaBank is
 * ever fixed, Playwright will report them as "unexpectedly passed".
 */
test.describe('Bill Pay edge cases', () => {
  let accountId: string;

  test.beforeEach(async ({ loggedInPage, accountsPage }) => {
    await accountsPage.open();
    accountId = (await accountsPage.getAccounts())[0].id;
  });

  test('a non-numeric amount is rejected and no money moves @regression', async ({
    billPayPage,
    accountsPage,
  }) => {
    const balanceBefore = await accountsPage.getBalance(accountId);

    await billPayPage.open();
    await billPayPage.pay(buildPayee(), 'abc', accountId);

    await expect(billPayPage.amountInvalidError).toHaveText(Messages.billPay.amountInvalid);
    await expect(billPayPage.resultTitle).toBeHidden();

    await accountsPage.open();
    expect(await accountsPage.getBalance(accountId)).toBe(balanceBefore);
  });

  test('a zero amount should be rejected @regression @known-defect', async ({ page, billPayPage }) => {
    test.info().annotations.push({
      type: 'known-defect',
      description: 'ParaBank accepts a $0.00 bill payment and shows "Bill Payment Complete".',
    });
    test.fail();

    await billPayPage.open();
    await billPayPage.pay(buildPayee(), '0', accountId);

    // Wait until the app has answered (a result OR a validation error) before checking.
    // A bare toBeHidden() would pass instantly, before the AJAX response arrives.
    const validationError = page.locator('span.error').filter({ visible: true });
    await expect(billPayPage.resultTitle.or(validationError).first()).toBeVisible();
    await expect(billPayPage.resultTitle).toBeHidden();
  });

  test('a negative amount should be rejected and must never increase the balance @regression @known-defect', async ({
    billPayPage,
    accountsPage,
  }) => {
    test.info().annotations.push({
      type: 'known-defect',
      description:
        'ParaBank accepts a -$25.00 bill payment and ADDS $25.00 to the paying account: ' +
        'a customer can create money by "paying" a negative bill.',
    });
    test.fail();

    const balanceBefore = await accountsPage.getBalance(accountId);

    await billPayPage.open();
    await billPayPage.pay(buildPayee(), '-25.00', accountId);

    await accountsPage.open();
    expect(await accountsPage.getBalance(accountId)).toBeLessThanOrEqual(balanceBefore);
  });

  test('a payee name with special characters is shown exactly as typed @regression', async ({
    billPayPage,
  }) => {
    // Apostrophe, ampersand, angle brackets, quotes, accents and a percent sign.
    // If the app built HTML from this unescaped, <Ltd> would vanish as a tag.
    const name = `O'Brien & Sons <Ltd> "Ünïcødé" 50%`;

    await billPayPage.open();
    await billPayPage.pay(buildPayee({ name }), '1.00', accountId);

    await expect(billPayPage.resultTitle).toHaveText(Messages.billPay.complete);
    await expect(billPayPage.resultPayeeName).toHaveText(name);
  });

  test('double-clicking "Send Payment" charges the customer only once @regression @known-defect', async ({
    billPayPage,
    accountsPage,
  }) => {
    test.info().annotations.push({
      type: 'known-defect',
      description:
        'ParaBank does not guard against duplicate submission: a double-click on "Send Payment" ' +
        'sends two payments and charges the account twice.',
    });
    test.fail();

    const amountCents = 700; // $7.00
    const balanceBefore = await accountsPage.getBalance(accountId);

    await billPayPage.open();
    await billPayPage.fillPayee(buildPayee());
    await billPayPage.amountInput.fill('7.00');
    await billPayPage.fromAccountSelect.selectOption(accountId);
    await billPayPage.sendButton.dblclick();
    await expect(billPayPage.resultAmount).toHaveText(formatUsd(amountCents));

    await accountsPage.open();
    expect(await accountsPage.getBalance(accountId)).toBe(balanceBefore - amountCents);
  });
});
