import { test, expect } from '../../src/fixtures/test-fixtures';
import { Messages } from '../../src/data/messages';
import { AccountType } from '../../src/pages/OpenAccountPage';

test.describe('Open New Account', () => {
  const accountTypes: AccountType[] = ['SAVINGS', 'CHECKING'];

  for (const type of accountTypes) {
    test(`customer can open a ${type} account and see it in the overview @smoke @regression`, async ({
      loggedInPage,
      openAccountPage,
      accountsPage,
    }) => {
      await openAccountPage.open();
      const newId = await openAccountPage.openAccount(type);

      await expect(openAccountPage.resultTitle).toHaveText(Messages.openAccount.opened);

      await accountsPage.open();
      const ids = (await accountsPage.getAccounts()).map((a) => a.id);
      expect(ids).toContain(newId);
    });
  }

  test('overview "Total" equals the sum of all account balances @regression', async ({
    loggedInPage,
    openAccountPage,
    accountsPage,
  }) => {
    // Make sure there is more than one account so the sum is meaningful
    await openAccountPage.open();
    await openAccountPage.openAccount('SAVINGS');

    await accountsPage.open();
    const accounts = await accountsPage.getAccounts();
    const sumOfBalances = accounts.reduce((sum, a) => sum + a.balanceCents, 0);

    expect(accounts.length).toBeGreaterThan(1);
    expect(await accountsPage.getTotalCents()).toBe(sumOfBalances);
  });
});
