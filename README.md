# Ledger Integrity E2E

![Playwright](https://img.shields.io/badge/Playwright-TypeScript-2EAD33?logo=playwright)
![CI](https://github.com/VedantsinghRajput/ledger-integrity-e2e/actions/workflows/playwright.yml/badge.svg)

End-to-end tests that check a banking app gets the **money right**, not just that its pages load.
Built with **Playwright + TypeScript** and the **Page Object Model**, and run against
[ParaBank](https://parabank.parasoft.com/parabank/), a public demo online bank.

Most UI test suites stop at "the confirmation message appeared". This one also checks
**financial invariants**, which are rules that must always hold:

- A transfer moves the **exact amount, to the cent**, out of one account and into the other.
- The **total across all accounts never changes** after a transfer, so money is never created or lost.
- All amounts are compared as **integer cents**, never floating-point numbers.
- Business-rule violations are **documented as known defects**, not hidden. ParaBank lets a transfer
  overdraw an account, and that test is kept and marked as an expected failure.

It also covers the critical journeys (registration, login, opening accounts, transfers, bill
payments), with positive, negative and validation cases, on **Chromium, Firefox and WebKit** and in
**GitHub Actions CI**. Investigated failures are written up in [FLAKY_TESTS.md](FLAKY_TESTS.md).

## What is covered

| Area | Scenarios |
|---|---|
| Registration | Successful sign-up, required-field validation, password mismatch, duplicate username |
| Login | Valid login, wrong password, unknown user, empty-field cases (data-driven), logout |
| Accounts | Open SAVINGS / CHECKING account, overview "Total" equals sum of balances |
| Transfers | Confirmation details, **balances move exactly to the cent** for multiple amounts, total money conserved, overdraft rule (known defect) |
| Bill Pay | Successful payment and balance reduced, empty-form validation, account-number mismatch, non-numeric / zero / negative amounts, special characters in payee names, double-click duplicate submission |
| Session | Expired session (cookie cleared) exposes no account data on protected pages |

30 scenarios × 3 browsers = **90 test runs**.

## Defects found

Each one has a test that asserts the *correct* behaviour, marked `test.fail()` with a `known-defect`
annotation, so the suite stays green while the bug is on record.

| Defect | Impact |
|---|---|
| A bill payment of **-$25.00 is accepted and adds $25.00** to the paying account | A customer can create money |
| **Double-clicking "Send Payment"** submits two payments | Customer is charged twice |
| A transfer **larger than the balance** is accepted | Accounts can be overdrawn with no limit |
| A **$0.00** bill payment is accepted as "complete" | Meaningless transactions in the history |

Also observed: an expired session shows "An internal error has occurred" instead of sending the user
to the login page. No data leaks, but it's a poor experience.

## Project structure

```
├── .github/workflows/playwright.yml   # CI: 3 browsers in parallel, smoke on PRs, full nightly
├── playwright.config.ts                # browsers, retries, reporters, traces, baseURL
├── src/
│   ├── pages/        # Page Objects – one class per screen, all locators live here
│   ├── fixtures/     # Custom fixtures – registered customer, logged-in page, page objects
│   ├── data/         # Test data factories (Faker) + expected UI messages
│   └── utils/        # money.ts – currency parsing/formatting in integer cents
└── tests/            # Spec files grouped by feature
```

## Getting started

```bash
npm install
npx playwright install          # downloads Chromium, Firefox, WebKit
npm test                        # full suite, all browsers
```

| Command | What it does |
|---|---|
| `npm run test:smoke` | Only `@smoke` tests (fast critical-path check) |
| `npm run test:regression` | All `@regression` tests |
| `npm run test:chromium` | Only Chromium |
| `npm run test:headed` | Watch the browser while tests run |
| `npm run test:ui` | Playwright UI mode (best for debugging) |
| `npm run report` | Open the last HTML report |
| `npm run typecheck` | TypeScript compile check |

To point at another environment: `BASE_URL=https://staging.example.com/parabank/ npm test`

## Design decisions

- **Page Object Model.** Tests describe *what* the user does, while page objects know *how* to do it. If a selector changes, you fix it in one file.
- **Fresh data per worker.** Every parallel worker registers its own new customer, so tests never fight over the same account balance. Shared data is a common cause of flaky tests.
- **Money in integer cents.** Floating-point maths (`0.1 + 0.2 = 0.30000000000000004`) is unsafe for financial assertions, so all amounts are compared as whole cents.
- **Web-first assertions, no fixed waits.** `expect(...).toHaveText()` retries automatically until the AJAX-loaded content appears. There's no `waitForTimeout`.
- **Known defects are documented, not hidden.** The overdraft test asserts the *correct* business rule and is marked `test.fail()` with an annotation. If the app is ever fixed, Playwright reports "unexpectedly passed".
- **Failure evidence.** Screenshots and video are kept on failure, and a trace is recorded on retry (open it with `npx playwright show-trace`).

## CI/CD

`.github/workflows/playwright.yml` runs on every push, pull request, nightly at 02:30 UTC, and manually:

- Chromium, Firefox and WebKit run as **parallel matrix jobs**.
- **Pull requests run the `@smoke` suite** as a fast quality gate. Pushes to `main` and the nightly run do full regression.
- HTML reports are uploaded as artifacts, and traces/videos are uploaded when a job fails.

## Note about the target app

ParaBank is a shared public demo. Its database is reset now and then and it can be slow or briefly down.
If many tests fail at once with timeouts or "internal error", open the site in a browser first. That's an
**environment** problem, not a test or app bug.
