/**
 * Every user-facing message the tests assert on lives here.
 * If the product team changes a message, we update ONE file instead of 20 tests.
 */
export const Messages = {
  login: {
    invalidCredentials: 'The username and password could not be verified.',
    emptyCredentials: 'Please enter a username and password.',
  },
  register: {
    success: 'Your account was created successfully. You are now logged in.',
    firstNameRequired: 'First name is required.',
    lastNameRequired: 'Last name is required.',
    usernameRequired: 'Username is required.',
    passwordRequired: 'Password is required.',
    passwordMismatch: 'Passwords did not match.',
    usernameTaken: 'This username already exists.',
  },
  transfer: {
    complete: 'Transfer Complete!',
  },
  openAccount: {
    opened: 'Account Opened!',
  },
  billPay: {
    complete: 'Bill Payment Complete',
    payeeNameRequired: 'Payee name is required.',
    accountMismatch: 'The account numbers do not match.',
    amountRequired: 'The amount cannot be empty.',
    amountInvalid: 'Please enter a valid amount.',
  },
  general: {
    internalError: 'Error!',
  },
} as const;
