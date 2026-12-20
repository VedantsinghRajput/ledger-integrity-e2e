import { test, expect } from '../../src/fixtures/test-fixtures';
import { Messages } from '../../src/data/messages';

test.describe('Login', () => {
  test.beforeEach(async ({ loginPage }) => {
    await loginPage.open();
  });

  test('valid customer can log in and sees Accounts Overview @smoke @regression', async ({
    loginPage,
    customer,
  }) => {
    await loginPage.login(customer.username, customer.password);

    await expect(loginPage.pageTitle).toHaveText('Accounts Overview');
    await expect(loginPage.welcomeText).toContainText(`${customer.firstName} ${customer.lastName}`);
    await expect(loginPage.logoutLink).toBeVisible();
  });

  test('wrong password is rejected @regression', async ({ loginPage, customer }) => {
    await loginPage.login(customer.username, 'definitely-wrong-password');

    await expect(loginPage.errorMessage).toHaveText(Messages.login.invalidCredentials);
    await expect(loginPage.logoutLink).toBeHidden();
  });

  test('unknown username is rejected @regression', async ({ loginPage }) => {
    await loginPage.login(`no_such_user_${Date.now()}`, 'whatever123');

    await expect(loginPage.errorMessage).toHaveText(Messages.login.invalidCredentials);
  });

  // Data-driven: one test definition, three generated test cases
  const missingCredentials = [
    { case: 'both fields empty', username: '', password: '' },
    { case: 'password empty', username: 'someone', password: '' },
    { case: 'username empty', username: '', password: 'secret123' },
  ];

  for (const data of missingCredentials) {
    test(`login is blocked when ${data.case} @regression`, async ({ loginPage }) => {
      await loginPage.login(data.username, data.password);

      await expect(loginPage.errorMessage).toHaveText(Messages.login.emptyCredentials);
    });
  }

  test('customer can log out @regression', async ({ loginPage, customer }) => {
    await loginPage.login(customer.username, customer.password);
    await expect(loginPage.logoutLink).toBeVisible();

    await loginPage.logout();

    await expect(loginPage.loginButton).toBeVisible();
    await expect(loginPage.logoutLink).toBeHidden();
  });
});
