import { faker } from '@faker-js/faker';

export interface Payee {
  name: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
  accountNumber: string;
}

export function buildPayee(overrides: Partial<Payee> = {}): Payee {
  return {
    name: faker.company.name(),
    street: faker.location.streetAddress(),
    city: faker.location.city(),
    state: faker.location.state({ abbreviated: true }),
    zipCode: faker.location.zipCode('#####'),
    phone: faker.string.numeric(10),
    accountNumber: faker.string.numeric(5),
    ...overrides,
  };
}
