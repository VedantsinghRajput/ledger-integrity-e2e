import { test as base, expect } from '@playwright/test';
import { ParaBankApi, ApiCustomer } from '../api/ParaBankApi';
import { buildCustomer, Customer } from '../data/customer.factory';

/**
 * Fixtures for the API and SQL tests. No browser is opened: the customer is registered
 * by posting the sign-up form directly, which is much faster than driving the UI.
 */
type ApiTestFixtures = {
  /** API client using the test's own request context (baseURL + JSON header from the config). */
  api: ParaBankApi;
};

type ApiWorkerFixtures = {
  /** A fresh customer for this worker, with login details and the id the API returns. */
  apiCustomer: Customer & { id: number };
};

export const test = base.extend<ApiTestFixtures, ApiWorkerFixtures>({
  apiCustomer: [
    async ({ playwright }, use, workerInfo) => {
      const request = await playwright.request.newContext({
        baseURL: workerInfo.project.use.baseURL,
        extraHTTPHeaders: workerInfo.project.use.extraHTTPHeaders,
      });
      const api = new ParaBankApi(request);
      const customer = buildCustomer();

      await api.registerViaForm(customer);
      const created: ApiCustomer = await api.login(customer.username, customer.password);
      await request.dispose();

      await use({ ...customer, id: created.id });
    },
    { scope: 'worker' },
  ],

  api: async ({ request }, use) => use(new ParaBankApi(request)),
});

export { expect };
