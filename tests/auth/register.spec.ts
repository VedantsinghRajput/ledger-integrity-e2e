import { test, expect } from '../../src/fixtures/test-fixtures';
import { buildCustomer } from '../../src/data/customer.factory';
import { Messages } from '../../src/data/messages';

test.describe('Registration', () => {
  test.beforeEach(async ({ registerPage }) => {
    await registerPage.open();
  });

  test('new customer can register and is logged in automatically @smoke @regression', async ({
    registerPage,
  }) => {
    const newCustomer = buildCustomer();

    await registerPage.register(newCustomer);

    await expect(registerPage.pageTitle).toHaveText(`Welcome ${newCustomer.username}`);
    await expect(registerPage.successMessage).toContainText(Messages.register.success);
    await expect(registerPage.logoutLink).toBeVisible();
  });

  test('submitting an empty form shows required-field errors @regression', async ({
    registerPage,
  }) => {
    await registerPage.registerButton.click();

    await expect(registerPage.error('firstName')).toHaveText(Messages.register.firstNameRequired);
    await expect(registerPage.error('lastName')).toHaveText(Messages.register.lastNameRequired);
    await expect(registerPage.error('username')).toHaveText(Messages.register.usernameRequired);
    await expect(registerPage.error('password')).toHaveText(Messages.register.passwordRequired);
    await expect(registerPage.logoutLink).toBeHidden();
  });

  test('mismatched password confirmation is rejected @regression', async ({ registerPage }) => {
    const newCustomer = buildCustomer();

    await registerPage.register(newCustomer, `${newCustomer.password}-typo`);

    await expect(registerPage.error('confirm')).toHaveText(Messages.register.passwordMismatch);
    await expect(registerPage.logoutLink).toBeHidden();
  });

  test('an existing username cannot be registered twice @regression', async ({
    registerPage,
    customer, // already registered by the worker fixture
  }) => {
    const duplicate = buildCustomer({ username: customer.username });

    await registerPage.register(duplicate);

    await expect(registerPage.error('username')).toHaveText(Messages.register.usernameTaken);
  });
});
