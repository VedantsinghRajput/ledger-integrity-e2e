# Flaky and failing tests log

This file records test failures that were investigated, what caused them, and how they were fixed.
For each one, the cause is classified as **app**, **test**, **test data**, or **environment**.

---

## 1. Transfer Funds and Bill Pay tests failed in the first run against the live site

**Date found:** 2026-12-20
**Browser:** Chromium (local run, `npm run test:chromium`)
**Classification:** Environment (the target site rate-limited the test run)

### Symptom

In the first full run against the live ParaBank site, 14 of 22 tests passed and 8 failed:

- all 3 Bill Pay tests (`tests/billpay/bill-pay.spec.ts`)
- all 5 Transfer Funds tests (`tests/transfers/transfer-funds.spec.ts`)

The errors looked like broken selectors, for example:

```
TimeoutError: locator.fill: Timeout 15000ms exceeded.
  - waiting for locator('input[name="customer.firstName"]')
```

and

```
TimeoutError: locator.fill: Timeout 15000ms exceeded.
  - waiting for locator('form[name="login"]').locator('input[name="username"]')
```

The registration and login selectors had just passed in the same run, so a selector bug was unlikely.

### Investigation

Playwright saves an `error-context.md` page snapshot, a screenshot and a video for every failed test
(in `test-results/`). The snapshot for every one of the 8 failures showed the same page:

> Error 1015 — You are being rate limited

This is a Cloudflare page in front of `parabank.parasoft.com`. The site had temporarily blocked our
IP address. A direct request to the site a few minutes later returned HTTP `429 Too Many Requests`,
which confirmed it.

### Root cause

The suite ran with **3 parallel workers**. The `customer` fixture is worker-scoped, so each worker
registers a brand-new customer before its tests run, and then every test logs in and moves through
several pages. The auth and account tests ran first, and the Transfer and Bill Pay tests were
scheduled last. By the time those last tests started, the run had sent enough requests in about
one minute to trip the site's rate limit. So the failures depended on test order and timing, not
on the tests themselves.

The test code and the app were working. The failure came from the **environment**: a shared public
demo site that limits how fast one client can send requests.

### Fix

- Rerun the affected specs with a single worker after the block clears:
  `npx playwright test --project=chromium --workers=1 tests/transfers tests/billpay`
- **Result of the rerun (2026-12-20):** all 8 tests passed with 1 worker in 56 seconds, with no
  changes to test code or selectors. (The overdraft test failed as expected because it is marked
  `test.fail()`, so Playwright counts it as a pass.) This confirms the original failures came from the
  environment, not from the tests.
- **Permanent change:** `workers` is now 1 in `playwright.config.ts`.

### Lessons

- **Read the failure evidence before changing selectors.** The timeout message pointed at a
  selector, but the page snapshot showed the real cause in seconds.
- **Parallelism has a cost on shared environments.** More workers make a suite faster, but they
  also multiply the load on the system under test. Against a public demo, fewer workers are safer.
- **Many tests failing at once, late in a run, with the same symptom** usually points to the
  environment rather than to the individual tests.

---

## 2. The same rate limit returned in the first GitHub Actions run

**Date found:** 2026-12-20
**Browsers:** Chromium, Firefox, WebKit (CI)
**Classification:** Environment (same root cause as #1, in a different place)

### Symptom

The first CI run failed in all 3 browsers. Login, registration and Open Account tests passed. The
Transfer and Bill Pay tests failed with the same "registration form never appeared" timeouts as #1:
8 failed in Chromium, 6 in Firefox and 6 in WebKit.

### Root cause

The fix for #1 (fewer workers) only covered local runs. CI still ran 3 browsers at the same time
with 2 workers each, so 6 test processes hit ParaBank at once. Each failed test was also retried
twice, and every retry registers a new customer, which added even more requests.

### Fix

- Run the browsers one after another (`max-parallel: 1` in the workflow).
- Use 1 worker everywhere, and retry a failed test once instead of twice.
- **Result:** still failed. Chromium failed 8 tests and Firefox 4, with the same timeouts, even with
  one test at a time. Slowing down was not enough (see #3).

### Lessons

- **A fix that only covers one environment is not finished.** The same cause came back in CI
  because the setting was only changed locally.
- **Retries can make an environment problem worse.** Each retry re-runs registration, so against a
  rate-limited site it adds more load instead of rescuing the test.

---

## 3. CI was still rate-limited after slowing down, so CI now tests its own copy of the app

**Date found:** 2026-12-20
**Classification:** Environment

### Symptom

After #2, the CI run used 1 worker and ran the browsers one at a time, but the Transfer and Bill Pay
tests still failed with the same timeouts.

### Root cause

The rate limit is applied per IP address, and GitHub's runners share IP addresses with many other
projects, some of which presumably also test the popular ParaBank demo. So our runs start close to
the limit, and no amount of slowing down on our side makes them reliable. A test suite should not
depend on a shared public site that it does not control.

### Fix

CI now runs Parasoft's official ParaBank Docker image (`parasoft/parabank`) as a GitHub Actions
**service container** and points the tests at it with `BASE_URL=http://localhost:8080/parabank/`.
A workflow step waits until the app answers before the tests start. Each browser job gets its own
fresh copy, so there is no rate limit and no other people's data, and the browsers can run in
parallel again. Local runs still test the live public site.

- **Result:** the rate limit was gone. Each browser ran in under a minute, and 20 of 22 tests passed
  in all 3 browsers. The remaining 2 failures are a different problem (see #4).

### Lessons

- **Isolate CI from environments you don't control.** Running the system under test in a container
  makes CI results depend on the code, not on someone else's server.
- **The same suite can target different environments** through configuration (`BASE_URL`), with no
  change to the tests themselves.

---

## 4. First registrations on a fresh ParaBank container returned "Error!"

**Date found:** 2026-12-20
**Classification:** Environment or app (not yet certain which)

### Symptom

In the first CI run against the container, 20 of 22 tests passed in every browser. The 2 failures
were the first two tests to start (the Open Account tests), and both failed on their retry too.
Registration showed ParaBank's generic `Error!` page instead of `Welcome <username>`. Every later
registration in the same run worked.

### Possible causes

1. **Cold start:** the app was answering its home page but was not fully ready to handle its first
   registrations.
2. **Simultaneous registration:** with 2 workers, the first two registrations (and their retries)
   started at the same moment. ParaBank may not handle two new customers being created at once.

### Fix

- A warm-up step after the app starts initialises the database and loads the main pages once.
- One worker on CI, so no two registrations ever happen at the same time. The 3 browsers still run
  in parallel, each against its own container, and each takes only about a minute.
- **Result:** CI went green. All 22 tests passed in Chromium, Firefox and WebKit, and each browser job
  took about 1 to 1.5 minutes. Both changes went in together, so it is still unknown which cause was
  the real one. Testing simultaneous sign-ups directly would answer that.

### Lessons

- **A fresh environment is not the same as a warm one.** "The server answers" does not mean
  "the server is ready".
- **Concurrency is a test condition too.** If simultaneous sign-ups really break ParaBank, that is
  an app defect worth its own test.

---

## 5. A known-defect test "unexpectedly passed" because it checked too early

**Date found:** 2026-12-20 (caught before the test was committed)
**Classification:** Test (a bug in the test itself)

### Symptom

The new test "a zero amount should be rejected" is marked `test.fail()`, because ParaBank accepts
$0.00 payments. Playwright reported it as **"Expected to fail, but passed"**.

### Root cause

The test asserted `expect(resultTitle).toBeHidden()` right after clicking "Send Payment". ParaBank
shows the result through an AJAX call, so for a moment after the click the result is still hidden.
A "hidden" check passes immediately, before the app has answered. The test was checking nothing.

### Fix

First wait until the app has answered, meaning either the result or a validation error is visible.
Then check that the result is hidden. After the fix, the test fails for the right reason: the result
title is visible and says "Bill Payment Complete".

### Lessons

- **Negative assertions ("not visible", "not shown") can pass too early.** Always wait for proof
  that the app has responded first.
- **`test.fail()` hides how a test fails.** Check *why* a known-defect test fails, or it may be
  failing (or passing) for the wrong reason. The other known-defect tests were checked the same way.

---

## 6. SQL reconciliation test failed with "FOREIGN KEY constraint failed"

**Date found:** 2026-12-21 (caught in a local run against a ParaBank Docker container, before commit)
**Classification:** Test (a bug in the test's own database schema)

### Symptom

The new test "balances change exactly by the transactions recorded" failed on its second load of
the ledger with `Error: FOREIGN KEY constraint failed` at `DELETE FROM accounts`.

### Root cause

`node:sqlite` turns foreign key checks on by default. The `balance_snapshots` table referenced
`accounts(id)`, so deleting the accounts to reload fresh data was refused while a snapshot existed.
The snapshot has to outlive the reload, because comparing "before" and "after" is its whole purpose.

### Fix

Removed the foreign key from `balance_snapshots` (with a comment saying why). The other tables keep
theirs, since a transaction must always belong to a loaded account.

### Lessons

- Check that a SQL check can fail before trusting that it passes. Each query in `src/db/LedgerDb.ts`
  was run once on hand-made bad data (a debit with no matching credit, a balance change with no
  transaction) to confirm it reports the problem.
