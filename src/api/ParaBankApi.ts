import { APIRequestContext, APIResponse, expect } from '@playwright/test';
import { Customer } from '../data/customer.factory';
import { centsToInput } from '../utils/money';

/** Shapes of the JSON that ParaBank's REST API returns. */
export interface ApiCustomer {
  id: number;
  firstName: string;
  lastName: string;
}

export interface ApiAccount {
  id: number;
  customerId: number;
  type: 'CHECKING' | 'SAVINGS' | 'LOAN';
  balance: number; // dollars, e.g. 515.5
}

export interface ApiTransaction {
  id: number;
  accountId: number;
  type: 'Credit' | 'Debit';
  date: number; // epoch milliseconds
  amount: number; // dollars, always written as a positive number by the app
  description: string;
}

/** ParaBank's numeric codes for account types, used by the createAccount endpoint. */
const ACCOUNT_TYPE_CODE = { CHECKING: 0, SAVINGS: 1 } as const;

/**
 * A small client for ParaBank's REST API (`/services/bank/...`).
 *
 * The request context it receives must have the app's baseURL and the header
 * `Accept: application/json` (both are set on the `api` project in playwright.config.ts),
 * otherwise ParaBank answers in XML.
 */
export class ParaBankApi {
  constructor(private readonly request: APIRequestContext) {}

  /**
   * Registers a customer by submitting the same HTML form a user would.
   * ParaBank has no REST endpoint for sign-up. The first GET starts a session (cookie),
   * which the form POST needs, so both calls must use the same request context.
   */
  async registerViaForm(customer: Customer): Promise<void> {
    await this.request.get('register.htm');
    const response = await this.request.post('register.htm', {
      form: {
        'customer.firstName': customer.firstName,
        'customer.lastName': customer.lastName,
        'customer.address.street': customer.street,
        'customer.address.city': customer.city,
        'customer.address.state': customer.state,
        'customer.address.zipCode': customer.zipCode,
        'customer.phoneNumber': customer.phone,
        'customer.ssn': customer.ssn,
        'customer.username': customer.username,
        'customer.password': customer.password,
        repeatedPassword: customer.password,
      },
    });
    expect(response.status(), 'registration form POST').toBe(200);
    expect(await response.text(), 'registration should show the welcome page').toContain(
      `Welcome ${customer.username}`,
    );
  }

  /** Raw call, so tests can check the status code and body of failed logins too. */
  loginRaw(username: string, password: string): Promise<APIResponse> {
    return this.request.get(`services/bank/login/${username}/${password}`);
  }

  async login(username: string, password: string): Promise<ApiCustomer> {
    return this.json(await this.loginRaw(username, password));
  }

  async getAccounts(customerId: number): Promise<ApiAccount[]> {
    return this.json(await this.request.get(`services/bank/customers/${customerId}/accounts`));
  }

  getAccountRaw(accountId: number): Promise<APIResponse> {
    return this.request.get(`services/bank/accounts/${accountId}`);
  }

  async getAccount(accountId: number): Promise<ApiAccount> {
    return this.json(await this.getAccountRaw(accountId));
  }

  /** Opens a new account, funded from an existing one (ParaBank moves a fixed amount into it). */
  async createAccount(
    customerId: number,
    type: keyof typeof ACCOUNT_TYPE_CODE,
    fromAccountId: number,
  ): Promise<ApiAccount> {
    const response = await this.request.post('services/bank/createAccount', {
      params: { customerId, newAccountType: ACCOUNT_TYPE_CODE[type], fromAccountId },
    });
    return this.json(response);
  }

  /** Raw call: the transfer endpoint answers with plain text, and tests check failures too. */
  transfer(fromAccountId: number, toAccountId: number, amountCents: number): Promise<APIResponse> {
    return this.request.post('services/bank/transfer', {
      params: { fromAccountId, toAccountId, amount: centsToInput(amountCents) },
    });
  }

  async getTransactions(accountId: number): Promise<ApiTransaction[]> {
    return this.json(await this.request.get(`services/bank/accounts/${accountId}/transactions`));
  }

  /** Fails with the response body in the message, which makes API failures easy to read. */
  private async json<T>(response: APIResponse): Promise<T> {
    expect(response.ok(), `${response.url()} -> ${response.status()}: ${await response.text()}`).toBe(true);
    return (await response.json()) as T;
  }
}
