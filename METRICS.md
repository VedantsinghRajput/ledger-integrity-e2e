# Metrics

All numbers come from real runs of `.github/workflows/playwright.yml` on GitHub Actions.
Since run 50666507106, every CI job tests its own copy of ParaBank (the official
`parasoft/parabank` Docker image) instead of the shared public demo. See FLAKY_TESTS.md #3.

"Passed" includes the known-defect tests marked `test.fail()`: Playwright counts them as passed
when they fail as expected. A green run means no unexpected failures and no unexpected passes.

## CI runs

| Date | Run | Commit | Chromium | Firefox | WebKit | API + SQL | Total | Notes |
|---|---|---|---|---|---|---|---|---|
| 2026-12-21 | [50808932394](https://github.com/VedantsinghRajput/ledger-integrity-e2e/actions/runs/50808932394) | `2496295` | 30/30 (37.2s) | 30/30 (52.6s) | 30/30 (50.5s) | 10/10 (1.7s) | **100/100** | API and SQL tests added. 6 known defects fail as expected, 0 flaky |
| 2026-12-21 | [50769816079](https://github.com/VedantsinghRajput/ledger-integrity-e2e/actions/runs/50769816079) | `4ce13e3` | 30/30 (32.1s) | 30/30 (46.1s) | 30/30 (57.0s) | - | 90/90 | Nightly scheduled run, 0 flaky |
| 2026-12-20 | [50667840863](https://github.com/VedantsinghRajput/ledger-integrity-e2e/actions/runs/50667840863) | `4ce13e3` | 30/30 (32.1s) | 30/30 (57.3s) | 30/30 (1.0m) | - | 90/90 | Bill Pay edge cases and session tests added |
| 2026-12-20 | [50666923745](https://github.com/VedantsinghRajput/ledger-integrity-e2e/actions/runs/50666923745) | `318ba47` | 22/22 (20.5s) | 22/22 (26.0s) | 22/22 (33.3s) | - | 66/66 | |
| 2026-12-20 | [50666507106](https://github.com/VedantsinghRajput/ledger-integrity-e2e/actions/runs/50666507106) | `9705885` | 22/22 (20.6s) | 22/22 (29.3s) | 22/22 (38.6s) | - | 66/66 | First green run: warm-up step and 1 worker (FLAKY_TESTS.md #4) |
| 2026-12-20 | [50666074455](https://github.com/VedantsinghRajput/ledger-integrity-e2e/actions/runs/50666074455) | `b137bc0` | 20/22 | 20/22 | 20/22 | - | 60/66 | First run on the private container: first registrations returned "Error!" (FLAKY_TESTS.md #4) |
| 2026-12-20 | [50664886637](https://github.com/VedantsinghRajput/ledger-integrity-e2e/actions/runs/50664886637) | `0c4a198` | 14/22 | 17/22, 1 flaky | 14/22 | - | 45/66 | Public demo rate-limited the runners (FLAKY_TESTS.md #3) |
| 2026-12-20 | [50664195802](https://github.com/VedantsinghRajput/ledger-integrity-e2e/actions/runs/50664195802) | `765bb3f` | 13/22, 1 flaky | 15/22, 1 flaky | 16/22 | - | 44/66 | Public demo rate-limited the runners (FLAKY_TESTS.md #2) |

Wall-clock time of the whole workflow in the latest run: about 2 minutes (the 4 jobs run in parallel).

## Current suite

| Project | Tests | Of which known defects (`test.fail()`) |
|---|---|---|
| chromium, firefox, webkit (UI) | 30 each, 90 in total | 4 each |
| api (REST API + SQL, no browser) | 10 | 2 |
| **Total per CI run** | **100** | |

## Defects found

| # | Found by | Defect |
|---|---|---|
| 1 | UI | A bill payment of -$25.00 is accepted and adds $25.00 to the paying account |
| 2 | UI | Double-clicking "Send Payment" submits two payments |
| 3 | UI | A transfer larger than the balance is accepted (no overdraft limit) |
| 4 | UI | A $0.00 bill payment is accepted as "complete" |
| 5 | API | `POST /transfer` with `amount=-5.00` succeeds and moves $5 the wrong way |
| 6 | SQL | A new customer's first account opens with $515.50 but has no transaction for that deposit, so its balance cannot be rebuilt from its history |

## Flaky tests

0 flaky tests in the last 5 green runs. Investigated failures, all fixed: see FLAKY_TESTS.md (6 entries).
