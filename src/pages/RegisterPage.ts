import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';
import { Customer } from '../data/customer.factory';

/** ParaBank field names, e.g. name="customer.firstName" */
const FIELD = {
  firstName: 'customer.firstName',
  lastName: 'customer.lastName',
  street: 'customer.address.street',
  city: 'customer.address.city',
  state: 'customer.address.state',
  zipCode: 'customer.address.zipCode',
  phone: 'customer.phoneNumber',
  ssn: 'customer.ssn',
  username: 'customer.username',
  password: 'customer.password',
  confirm: 'repeatedPassword',
} as const;

type FieldKey = keyof typeof FIELD;

export class RegisterPage extends BasePage {
  readonly registerButton: Locator;
  readonly successMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.registerButton = page.getByRole('button', { name: 'Register' });
    this.successMessage = page.locator('#rightPanel p');
  }

  input(field: FieldKey): Locator {
    return this.page.locator(`input[name="${FIELD[field]}"]`);
  }

  /** ParaBank shows validation errors in <span id="customer.firstName.errors"> */
  error(field: FieldKey): Locator {
    return this.page.locator(`[id="${FIELD[field]}.errors"]`);
  }

  async open() {
    await this.page.goto('register.htm');
  }

  /**
   * Fills the form. Pass `confirmPassword` to test the mismatch case;
   * otherwise it repeats the password.
   */
  async fillForm(c: Partial<Customer>, confirmPassword?: string) {
    const values: Record<FieldKey, string | undefined> = {
      firstName: c.firstName,
      lastName: c.lastName,
      street: c.street,
      city: c.city,
      state: c.state,
      zipCode: c.zipCode,
      phone: c.phone,
      ssn: c.ssn,
      username: c.username,
      password: c.password,
      confirm: confirmPassword ?? c.password,
    };
    for (const [key, value] of Object.entries(values) as [FieldKey, string | undefined][]) {
      if (value !== undefined) await this.input(key).fill(value);
    }
  }

  async register(c: Customer, confirmPassword?: string) {
    await this.fillForm(c, confirmPassword);
    await this.registerButton.click();
  }
}
