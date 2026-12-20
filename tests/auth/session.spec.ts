import { test, expect } from '../../src/fixtures/test-fixtures';

/**
 * Simulates a session timeout by deleting the session cookie, which is what the server
 * sees when a session expires. Waiting for a real timeout would make the test slow.
 */
test.describe('Session', () => {
  for (const path of ['overview.htm', 'transfer.htm', 'billpay.htm']) {
    test(`after the session expires, ${path} shows no account data @regression`, async ({
      loggedInPage: page,
    }) => {
      test.info().annotations.push({
        type: 'observation',
        description:
          'ParaBank shows "An internal error has occurred" instead of redirecting to the login ' +
          'page with a friendly "session expired" message. Secure, but poor user experience.',
      });

      await page.context().clearCookies();
      await page.goto(path);

      // The customer is logged out: login form shown, no Log Out link, no account data
      await expect(page.locator('form[name="login"]')).toBeVisible();
      await expect(page.getByRole('link', { name: 'Log Out' })).toBeHidden();
      await expect(page.locator('#accountTable')).toBeHidden();
      await expect(page.locator('select[name="fromAccountId"]')).toBeHidden();
    });
  }
});
