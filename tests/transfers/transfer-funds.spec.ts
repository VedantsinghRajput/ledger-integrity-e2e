import { test, expect } from '../../src/fixtures/test-fixtures';
import { Messages } from '../../src/data/messages';
import { centsToInput, formatUsd } from '../../src/utils/money';

test.describe('Transfer Funds', () => {
  let fromAccount: string;
  let toAccount: string;

  // Every transfer test needs two accounts: the customer's default one + a new one
  test.beforeEach(async ({ loggedInPage, accountsPage, openAccountPage }) => {
    await accountsPage.open();
    fromAccount = (await accountsPage.getAccounts())[0].id;

    await openAccountPage.open();
    toAccount = await openAccountPage.openAccount('SAVINGS', fromAccount);
  });

  test('transfer shows a confirmation with amount and both accounts @smoke @regression', async ({
    transferPage,
  }) => {
    const amountCents = 2550; // $25.50

    await transferPage.open();
    await transferPage.transfer(centsToInput(amountCents), fromAccount, toAccount);

    await expect(transferPage.resultTitle).toHaveText(Messages.transfer.complete);
    await expect(transferPage.resultAmount).toHaveText(formatUsd(amountCents));
    await expect(transferPage.resultFrom).toHaveText(fromAccount);
    await expect(transferPage.resultTo).toHaveText(toAccount);
  });

  // Business rule check: money must move exactly, to the cent, and never be created or lost
  for (const amountCents of [1, 100, 1999]) {
    test(`transfer of ${formatUsd(amountCents)} updates both balances exactly @regression`, async ({
      accountsPage,
      transferPage,
    }) => {
      await accountsPage.open();
      const fromBefore = await accountsPage.getBalance(fromAccount);
      const toBefore = await accountsPage.getBalance(toAccount);
      const totalBefore = await accountsPage.getTotalCents();

      await transferPage.open();
      await transferPage.transfer(centsToInput(amountCents), fromAccount, toAccount);
      await expect(transferPage.resultTitle).toHaveText(Messages.transfer.complete);

      await accountsPage.open();
      expect(await accountsPage.getBalance(fromAccount)).toBe(fromBefore - amountCents);
      expect(await accountsPage.getBalance(toAccount)).toBe(toBefore + amountCents);
      expect(await accountsPage.getTotalCents()).toBe(totalBefore);
    });
  }

  test('transfer larger than the available balance should be rejected @regression @known-defect', async ({
    accountsPage,
    transferPage,
  }) => {
    test.info().annotations.push({
      type: 'known-defect',
      description:
        'ParaBank (demo app) allows overdrafts: a transfer above the available balance succeeds. ' +
        'Marked test.fail() so the suite stays green; if ParaBank fixes it, this test will report "unexpectedly passed".',
    });
    test.fail();

    await accountsPage.open();
    const fromBalance = await accountsPage.getBalance(fromAccount);
    const tooMuch = Math.max(fromBalance, 0) + 1_000_000; // $10,000 more than available

    await transferPage.open();
    await transferPage.transfer(centsToInput(tooMuch), fromAccount, toAccount);

    // Expected business rule: no "Transfer Complete!" for insufficient funds
    await expect(transferPage.resultTitle).not.toHaveText(Messages.transfer.complete, { timeout: 5_000 });
    await expect(transferPage.errorPanel).toBeVisible();
  });
});
