import { test, expect } from '../../src/fixtures/api-fixtures';
import { dollarsToCents } from '../../src/utils/money';

/**
 * API tests for ParaBank's REST service (`/services/bank`). No browser is used.
 * They check status codes, response bodies and, most importantly, that money moves exactly.
 */
test.describe('ParaBank REST API', () => {
  test('login with valid credentials returns the customer @smoke @regression', async ({ api, apiCustomer }) => {
    const response = await api.loginRaw(apiCustomer.username, apiCustomer.password);

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');
    const body = await response.json();
    expect(body).toMatchObject({
      id: apiCustomer.id,
      firstName: apiCustomer.firstName,
      lastName: apiCustomer.lastName,
    });
  });

  test('login with a wrong password is rejected @regression', async ({ api, apiCustomer }) => {
    const response = await api.loginRaw(apiCustomer.username, 'wrong-password');

    // ParaBank answers 400 (not 401) with a plain text message
    expect(response.status()).toBe(400);
    expect(await response.text()).toBe('Invalid username and/or password');
  });

  test('a new customer has one funded CHECKING account @regression', async ({ api, apiCustomer }) => {
    const accounts = await api.getAccounts(apiCustomer.id);

    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({ customerId: apiCustomer.id, type: 'CHECKING' });
    expect(dollarsToCents(accounts[0].balance)).toBeGreaterThan(0);
  });

  test('an unknown account id is rejected @regression', async ({ api }) => {
    const response = await api.getAccountRaw(999_999_999);

    // A REST API would normally answer 404 here; ParaBank answers 400
    expect(response.status()).toBe(400);
    expect(await response.text()).toContain('Could not find account #999999999');
  });

  test.describe('transfers', () => {
    let fromId: number;
    let toId: number;

    test.beforeEach(async ({ api, apiCustomer }) => {
      fromId = (await api.getAccounts(apiCustomer.id))[0].id;
      toId = (await api.createAccount(apiCustomer.id, 'SAVINGS', fromId)).id;
    });

    test('a transfer moves the exact amount between accounts @smoke @regression', async ({ api }) => {
      const amountCents = 1234; // $12.34
      const fromBefore = dollarsToCents((await api.getAccount(fromId)).balance);
      const toBefore = dollarsToCents((await api.getAccount(toId)).balance);

      const response = await api.transfer(fromId, toId, amountCents);

      expect(response.status()).toBe(200);
      expect(await response.text()).toBe(`Successfully transferred $12.34 from account #${fromId} to account #${toId}`);
      expect(dollarsToCents((await api.getAccount(fromId)).balance)).toBe(fromBefore - amountCents);
      expect(dollarsToCents((await api.getAccount(toId)).balance)).toBe(toBefore + amountCents);
    });

    test('a transfer to an unknown account is rejected and moves no money @regression', async ({ api }) => {
      const fromBefore = dollarsToCents((await api.getAccount(fromId)).balance);

      const response = await api.transfer(fromId, 999_999_999, 500);

      expect(response.status()).toBe(400);
      expect(await response.text()).toContain('Could not find account');
      expect(dollarsToCents((await api.getAccount(fromId)).balance)).toBe(fromBefore);
    });

    test('a negative transfer amount should be rejected @regression @known-defect', async ({ api }) => {
      test.info().annotations.push({
        type: 'known-defect',
        description:
          'The transfer endpoint accepts amount=-5.00 and moves $5 the wrong way (into the "from" account). ' +
          'Same root cause as the negative Bill Pay defect found through the UI.',
      });
      test.fail();

      const fromBefore = dollarsToCents((await api.getAccount(fromId)).balance);

      const response = await api.transfer(fromId, toId, -500);

      // Expected business rule: a negative amount is refused and no balance changes
      expect(response.status()).toBe(400);
      expect(dollarsToCents((await api.getAccount(fromId)).balance)).toBe(fromBefore);
    });
  });
});
