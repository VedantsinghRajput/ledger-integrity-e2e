import { test as base, expect, Page } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { AccountsOverviewPage } from '../pages/AccountsOverviewPage';
import { OpenAccountPage } from '../pages/OpenAccountPage';
import { TransferFundsPage } from '../pages/TransferFundsPage';
import { BillPayPage } from '../pages/BillPayPage';
import { buildCustomer, Customer } from '../data/customer.factory';

/** Page objects every test can ask for by name. */
type PageFixtures = {
  loginPage: LoginPage;
  registerPage: RegisterPage;
  accountsPage: AccountsOverviewPage;
  openAccountPage: OpenAccountPage;
  transferPage: TransferFundsPage;
  billPayPage: BillPayPage;
  /** A page that is already logged in as `customer`. */
  loggedInPage: Page;
};

/** Things created once per worker process and shared by its tests. */
type WorkerFixtures = {
  /** A real customer registered in ParaBank, unique to this worker. */
  customer: Customer;
};

export const test = base.extend<PageFixtures, WorkerFixtures>({
  // ---------- worker-scoped: register one fresh customer per worker ----------
  customer: [
    async ({ browser }, use, workerInfo) => {
      // Reuse the baseURL from playwright.config.ts so there is one source of truth
      const context = await browser.newContext({ baseURL: workerInfo.project.use.baseURL });
      const page = await context.newPage();
      const registerPage = new RegisterPage(page);
      const customer = buildCustomer();

      await registerPage.open();
      await registerPage.register(customer);
      await expect(registerPage.pageTitle).toHaveText(`Welcome ${customer.username}`);
      await context.close();

      await use(customer);
    },
    { scope: 'worker' },
  ],

  // ---------- test-scoped page objects ----------
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  registerPage: async ({ page }, use) => use(new RegisterPage(page)),
  accountsPage: async ({ page }, use) => use(new AccountsOverviewPage(page)),
  openAccountPage: async ({ page }, use) => use(new OpenAccountPage(page)),
  transferPage: async ({ page }, use) => use(new TransferFundsPage(page)),
  billPayPage: async ({ page }, use) => use(new BillPayPage(page)),

  loggedInPage: async ({ page, customer }, use) => {
    const loginPage = new LoginPage(page);
    await loginPage.open();
    await loginPage.login(customer.username, customer.password);
    await expect(page.locator('#rightPanel h1.title').first()).toHaveText('Accounts Overview');
    await use(page);
  },
});

export { expect };
