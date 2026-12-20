import { faker } from '@faker-js/faker';

export interface Customer {
  firstName: string;
  lastName: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
  ssn: string;
  username: string;
  password: string;
}

/**
 * Builds a brand-new, unique customer for every call.
 * Unique usernames mean tests never collide with each other (or with
 * other people using the public demo), which avoids a major source of flakiness.
 */
export function buildCustomer(overrides: Partial<Customer> = {}): Customer {
  const firstName = faker.person.firstName();
  const lastName = faker.person.lastName();
  const unique = `${Date.now().toString(36)}${faker.string.alphanumeric(4)}`.toLowerCase();

  return {
    firstName,
    lastName,
    street: faker.location.streetAddress(),
    city: faker.location.city(),
    state: faker.location.state({ abbreviated: true }),
    zipCode: faker.location.zipCode('#####'),
    phone: faker.string.numeric(10),
    ssn: faker.string.numeric(9),
    username: `qa_${unique}`,
    password: `Pw_${faker.string.alphanumeric(10)}`,
    ...overrides,
  };
}
