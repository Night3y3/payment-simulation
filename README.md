# PaySim

A digital wallet, a bank and a merchant checkout that run entirely on your machine. No real money moves and no external service is called.

You can also look inside: every page shows the SQL and the functions behind it, and lets you practise SQL on a private copy of your data.

![The wallet overview](docs/wallet.png)

- [Quick start](#quick-start)
- [What to try](#what-to-try)
- [Inspector](#inspector)
- [Practise SQL](#practise-sql)
- [Architecture](#architecture)
- [Guarantees](#guarantees)
- [Limits](#limits)
- [Development](#development)

## Quick start

You need [Bun](https://bun.sh) 1.5 or later and Docker. Node is not required.

```sh
bun install
bun run setup
bun run dev
```

`bun run setup` writes a `.env` with random secrets, starts Postgres, applies migrations and adds demo data.

| App             | URL                   | Demo sign in                     |
| --------------- | --------------------- | -------------------------------- |
| Wallet          | http://localhost:3001 | `1111111111` / `alice123`        |
| Bank            | http://localhost:5173 | `alice@paysim.test` / `alice123` |
| Merchant        | http://localhost:3000 | `shop@paysim.test` / `shop12345` |
| Bank API        | http://localhost:3002 |                                  |
| Webhook handler | http://localhost:3003 |                                  |

Bob uses `2222222222`, `bob@paysim.test` and `bob12345`. Alice's bank account number is `500000000001`.

After pulling changes, run `bun install` and `bun run db:migrate`, then restart the apps.

### Without Docker

To use a Postgres you already have, copy `.env.example` to `.env`, set `DATABASE_URL`, replace each `change-me` with a random value of at least 16 characters, and run `bun run setup --skip-docker`.

With a hosted database, use its direct address. Many connection poolers refuse the time zone setting that the apps send when they connect.

## What to try

1. **Deposit.** In the wallet, open Bank transfers, add money, then approve it at the bank.
2. **Withdraw.** Send money to `500000000001` and watch the held amount settle. Use an unknown account number to see it come back.
3. **Send.** Pay Bob by phone number.
4. **Pay a merchant.** Create a request in the merchant app and open its payment page as Alice. Then withdraw the money to a bank account.
5. **Break it.** Start each app in its own terminal with `bun --env-file=.env run --filter <app> dev`. Stop `webhook-handler`, approve a deposit, then start it again. The deposit completes on the next retry.

New bank customers verify their email through the bank's simulated inbox.

The apps follow the light or dark setting of your device. The button in the header switches all three.

## Inspector

Press **Inspect** in any of the three apps. It stays open as you move between them.

- **Guide** says what the page is for and what each control does. The numbers match the pins on the page.
- **SQL** lists the queries each tap ran, in order. Switch between the skeleton with its placeholders and the actual query with the values filled in.
- **Flow** shows the functions each tap called, what each one is for and how long it took. It follows a deposit from the wallet to the bank, the webhook handler and back.
- **Practice** lets you run your own SQL on a private copy of your data.

Opening it also starts recording what your taps run: every SQL query with its values, for the last 100 taps, page loads and background steps. Only the browser that made a recording can read it, passwords are replaced by `[hidden]`, and recordings older than a day are deleted when the next browser starts recording. Set `INSPECTOR=off` to turn recording off.

## Practise SQL

![Running SQL on the practice copy, in the dark theme](docs/practice.png)

Open **Practice** in the inspector, sign in and press **Fetch real data**. You get an SQL editor over your own rows, and the page beside it shows what your SQL changed.

- **Tables** describes every table.
- **Missions** give you something to solve, from easy to hard: ten in the wallet, four in the merchant app and three at the bank.
- **Try it** on any recorded query opens it in the editor.

Your SQL never touches the real database. A refresh wipes your changes, and **Fetch real data** starts again from the current rows. While you practise, buttons that would change real data are blocked.

## Architecture

### Overview

```mermaid
flowchart LR
  subgraph browser [In the browser]
    walletui[Wallet pages]
    merchantui[Merchant pages]
    bankui[Bank site]
  end
  subgraph servers [On your machine]
    wallet[Wallet app]
    merchant[Merchant app]
    bank[Bank API]
    handler[Webhook handler]
  end
  subgraph postgres [Postgres]
    walletdb[(public schema)]
    bankdb[(bank schema)]
  end
  walletui --> wallet
  merchantui --> merchant
  bankui --> bank
  wallet -->|create payment or payout| bank
  merchant -->|create payout| bank
  bank -->|signed webhook| handler
  handler -->|retry payouts, ask for missed events| bank
  wallet --> walletdb
  merchant --> walletdb
  handler --> walletdb
  bank --> bankdb
```

The bank stands in for an outside company. It and the wallet share a Postgres instance but move money only by talking over HTTP: the wallet and merchant apps call the bank with an API key, and the bank answers later with signed webhooks. The one place that reads both sides is the practice copy, which includes the bank's records of your own transfers.

| Part                      | Built with                                                     |
| ------------------------- | -------------------------------------------------------------- |
| Wallet, merchant          | Next.js 16 with server components and server actions, NextAuth |
| Bank site                 | React 19, Vite, React Router                                   |
| Bank API, webhook handler | Express 5                                                      |
| Database                  | Postgres 16, Drizzle ORM                                       |
| Design                    | Tailwind CSS 3, shadcn/ui, Radix                               |
| Practice                  | PGlite in a web worker, CodeMirror                             |
| Tooling                   | Bun, Turborepo, TypeScript, Vitest, Playwright                 |

### Code

| Path                   | Purpose                                                    |
| ---------------------- | ---------------------------------------------------------- |
| `apps/user-app`        | Wallet                                                     |
| `apps/merchant-app`    | Merchant payments                                          |
| `apps/bank-fe`         | Net banking site                                           |
| `apps/bank-be`         | Bank API and webhook outbox                                |
| `apps/webhook-handler` | Applies bank events to the wallet, reconciles transfers    |
| `packages/wallet`      | Every operation that changes a wallet or merchant balance  |
| `packages/shared`      | Bank API contract and client, webhook signatures, money    |
| `packages/auth`        | Sign in for both Next.js apps                              |
| `packages/db`          | Drizzle schema, migrations, seed                           |
| `packages/inspector`   | The Inspect panel, and storage for its recordings          |
| `packages/practice`    | The in-browser Postgres, the rows copied into it, missions |
| `packages/trace`       | Follows a request through functions and SQL                |
| `packages/ui`          | Shared shadcn/ui components, themes and page transitions   |
| `e2e`                  | Browser tests across all running apps                      |

How the packages build on each other. An arrow means "uses", and links that follow from others are left out.

```mermaid
flowchart TD
  inspector --> ui
  auth --> ui
  ui --> practice
  ui --> shared
  practice --> db
  wallet --> db
  wallet --> shared
  db --> trace
  shared --> trace
```

### Database

One Postgres database with three schemas. The tables are defined in `packages/db/src/schema.ts`.

| Schema    | Used by                           | Holds                                                               |
| --------- | --------------------------------- | ------------------------------------------------------------------- |
| `public`  | Wallet, merchant, webhook handler | Users, balances, the ledger, transfers, merchants, payment requests |
| `bank`    | Bank API                          | Customers, accounts, statements, payments, payouts, webhooks, inbox |
| `inspect` | All four servers                  | What the inspector recorded                                         |

```mermaid
flowchart LR
  User -->|has one| Balance
  User -->|has many| LedgerEntry
  User -->|sends and receives| p2pTransfer
  User -->|deposits| OnRampTransaction
  User -->|withdraws| OffRampTransaction
  Merchant -->|withdraws| OffRampTransaction
  Merchant -->|creates| PaymentRequest
  PaymentRequest -->|paid by| Payer[User]
  OnRampTransaction -.->|token| BankPayment
  OffRampTransaction -.->|reference| BankPayout
  BankPayment -->|approved by| BankCustomer
  BankCustomer -->|has one| BankAccount
  BankAccount -->|has many| BankEntry
```

Solid lines are foreign keys. Nothing in the database links the wallet to the bank: the dotted lines are ids that both sides keep. A deposit's `token` is the id of its `BankPayment`, a withdrawal and its `BankPayout` have the same `reference`, and `WebhookDelivery` carries that value too.

### Deposit

```mermaid
sequenceDiagram
  participant W as Wallet
  participant B as Bank
  participant H as Webhook handler
  W->>B: Create payment
  B-->>W: Payment id, checkout URL
  W->>W: Save deposit as Processing
  Note over B: Customer approves
  B->>B: Debit account and queue event in one transaction
  loop Until acknowledged, up to 10 attempts
    B->>H: payment.captured (HMAC signed)
  end
  H->>H: Mark Success and credit wallet in one transaction
```

A payment that is declined, or not approved within 15 minutes, sends `payment.failed` and closes the deposit.

### Withdrawal

```mermaid
sequenceDiagram
  participant W as Wallet or merchant app
  participant B as Bank
  participant H as Webhook handler
  W->>W: Move the amount from available to held
  W->>B: Create payout with a unique reference
  B->>B: Credit account and queue event in one transaction
  B-->>W: Accepted
  B->>H: payout.settled or payout.failed (HMAC signed)
  H->>H: Release the held amount, or give it back
```

### When something is down

The bank queues each event in the same transaction as the money movement and retries it with growing pauses, ten times over about nine minutes. Every minute, the webhook handler looks for transfers that have been open for more than two minutes. It sends such payouts again under the same reference, and asks the bank to repeat the events of such deposits.

### How a tap is recorded

1. Opening the inspector gives the browser a session cookie. Without one, nothing is recorded.
2. Pages, server actions and API routes run inside a trace. Functions wrapped in `traced` and every query on the database pool add themselves to it.
3. Calls to another service carry the trace in the `x-paysim-trace` header, and queued webhooks remember it, so a deposit can be followed across all of them.
4. The finished trace is saved to `inspect.Trace` without the page waiting for it. A page that refreshes itself replaces its last entry.
5. The open SQL or Flow tab checks for new recordings every second.

### How practice works

The server sends the signed-in person's own rows, at most the newest 1,000 of each kind. Passwords are left out, and other people keep only their name. The browser loads the rows into [PGlite](https://pglite.dev), a real Postgres that runs in a web worker, with the schema generated from the same migrations.

While you practise, pages run the same Drizzle queries on that copy that they run on the server. SQL that runs for more than ten seconds is stopped, and the copy goes with it.

### Pages and design

- **Data comes before the page.** Next.js pages load it on the server, and the bank site loads it in route loaders. React's strict mode stays on without running a query twice.
- **Nothing jumps.** A small script sets the theme and makes room for an open inspector before the first paint.
- **One design system.** `packages/ui` holds shadcn/ui components and colour tokens. Each app sets its own colours for light and dark.
- **Motion shows what changed.** Pages fade into each other with the browser's view transitions, and panels and lists slide open. Nothing moves for people who ask their device for less motion.

## Guarantees

- **Amounts are integer paise.** Input is parsed from text, and balances never pass through floating point arithmetic.
- **Balances cannot go negative.** Debits are conditional updates, backed by a database constraint.
- **Every change to a wallet's total has a ledger entry** in the same transaction. A user's entries sum to their available plus held balance. Holding money for a withdrawal does not change the total, so it gets its entry when it settles.
- **Each event applies once.** Settlement is a conditional state change, so repeated webhooks do nothing.
- **Webhooks are signed.** The handler checks an HMAC over the body and its time, and refuses anything more than five minutes off.
- **Events are not lost when the wallet is down.** They are saved with the money movement, retried, and asked for again if the bank gives up.
- **Payouts are idempotent.** The bank pays each reference once, so a retry is safe.

## Limits

This is a simulator, not a template for production.

- The inspector shows real query values, including some about other people, such as the balance of someone you pay. Set `INSPECTOR=off` if anyone else can reach your copy.
- Sign in attempts are counted in memory, so the count restarts with the app and is not shared between instances.
- Merchants have a balance but no ledger.
- The simulated inbox stays in the browser that opened the account, for 24 hours. If you lose it before verifying, sign up again with another email and phone number.

## Development

| Command               | Purpose                                                 |
| --------------------- | ------------------------------------------------------- |
| `bun run dev`         | Start everything with reload                            |
| `bun run build`       | Build everything                                        |
| `bun run start`       | Start the production builds                             |
| `bun run test`        | Unit and integration tests, against `TEST_DATABASE_URL` |
| `bun run e2e`         | Browser tests, against the production builds            |
| `bun run lint`        | ESLint                                                  |
| `bun run typecheck`   | TypeScript                                              |
| `bun run format`      | Format with Prettier                                    |
| `bun run db:generate` | Create a migration after a schema change                |
| `bun run db:migrate`  | Apply migrations                                        |
| `bun run db:seed`     | Add the demo data again if it is missing                |
| `bun run db:studio`   | Browse the database                                     |

Use `bun run test`, not `bun test`, which starts Bun's own test runner.

Before the first `bun run e2e`, run `bun run build` and `bunx playwright install chromium`.

### Settings

`bun run setup` fills these in. They live in `.env`, which is not committed.

| Setting                                                                                  | Purpose                                              |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `DATABASE_URL`                                                                           | The database the apps use                            |
| `TEST_DATABASE_URL`                                                                      | A separate database for `bun run test`               |
| `USER_APP_URL`, `MERCHANT_APP_URL`, `BANK_APP_URL`, `BANK_API_URL`, `WALLET_WEBHOOK_URL` | Where each app is reached                            |
| `USER_AUTH_SECRET`, `MERCHANT_AUTH_SECRET`, `BANK_JWT_SECRET`                            | Sign the session cookies                             |
| `BANK_API_KEY`                                                                           | Lets the wallet and merchant apps call the bank      |
| `BANK_WEBHOOK_SECRET`                                                                    | Signs the bank's webhooks                            |
| `PAYOUT_SETTLEMENT_DELAY_MS`                                                             | How long a withdrawal stays held, 3 seconds at first |
| `INSPECTOR`                                                                              | `off` stops the inspector from recording             |

### Checks

Every push runs formatting, lint, types, all tests and a production build on GitHub Actions. It also fails when a schema change is missing its migration.
