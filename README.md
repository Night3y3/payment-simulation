# PaySim

A digital wallet, a bank and a merchant checkout that run entirely on your machine. No real money moves and no external service is called.

## Quick start

You need [Bun](https://bun.sh) 1.5 or later and Docker. Node is not required.

```sh
bun install
bun run setup
bun run dev
```

`bun run setup` writes a `.env` with random secrets, starts Postgres, applies migrations and adds demo data. If you already run Postgres, create `.env` from `.env.example`, set `DATABASE_URL`, and use `bun run setup --skip-docker`.

| App             | URL                   | Demo sign in                     |
| --------------- | --------------------- | -------------------------------- |
| Wallet          | http://localhost:3001 | `1111111111` / `alice123`        |
| Bank            | http://localhost:5173 | `alice@paysim.test` / `alice123` |
| Merchant        | http://localhost:3000 | `shop@paysim.test` / `shop12345` |
| Bank API        | http://localhost:3002 |                                  |
| Webhook handler | http://localhost:3003 |                                  |

Bob uses `2222222222`, `bob@paysim.test` and `bob12345`. Alice's bank account number is `500000000001`.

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

Open **Practice** in the inspector, sign in and press **Fetch real data**. You get an SQL editor over your own rows, and the page beside it shows what your SQL changed. **Tables** describes every table, missions give you something to solve, and **Try it** on any recorded query opens it in the editor.

Your SQL never touches the real database. A refresh wipes your changes, and **Fetch real data** starts again from the current rows. While you practise, buttons that would change real data are blocked.

The copy is a real Postgres, [PGlite](https://pglite.dev), in a web worker. The pages read it with the same Drizzle queries they run on the server. The code is in `packages/practice`.

## How it fits together

```mermaid
flowchart LR
  wallet[Wallet app] -->|create payment or payout| bank[Bank API]
  customer[Bank site] -->|approve or decline| bank
  bank -->|signed webhook| handler[Webhook handler]
  handler --> walletdb[(public schema)]
  handler -->|resubmit stale payouts| bank
  wallet --> walletdb
  merchant[Merchant app] --> walletdb
  bank --> bankdb[(bank schema)]
```

The bank and the wallet share a Postgres instance but never read each other's tables. They only talk over HTTP.

| Path                   | Purpose                                                   |
| ---------------------- | --------------------------------------------------------- |
| `apps/user-app`        | Wallet (Next.js)                                          |
| `apps/merchant-app`    | Merchant payments (Next.js)                               |
| `apps/bank-fe`         | Net banking site (Vite, React)                            |
| `apps/bank-be`         | Bank API and webhook outbox (Express)                     |
| `apps/webhook-handler` | Applies bank events to the wallet, reconciles payouts     |
| `packages/wallet`      | Every operation that changes a wallet or merchant balance |
| `packages/shared`      | Bank API contract and client, webhook signatures, money   |
| `packages/auth`        | Sign in for both Next.js apps                             |
| `packages/db`          | Drizzle schema, migrations, seed                          |
| `packages/inspector`   | The Inspect panel, and storage for its recordings         |
| `packages/practice`    | The in-browser Postgres and the rows copied into it       |
| `packages/trace`       | Follows a request through functions and SQL               |
| `packages/ui`          | Shared components and themes                              |
| `e2e`                  | Browser tests across all running apps                     |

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

A withdrawal runs the other way. The wallet moves the amount from available to held, asks the bank for a payout, and releases or returns the held amount when the bank reports back.

## Guarantees

- **Amounts are integer paise.** Input is parsed from text and never passes through floating point arithmetic on balances.
- **Balances cannot go negative.** Debits are conditional updates, backed by a database constraint.
- **Every balance change has a ledger entry** in the same transaction. A user's entries sum to their available plus held balance.
- **Each event applies once.** Settlement is a conditional state change, so repeated webhooks do nothing.
- **Events are not lost when the wallet is down.** The bank saves them with the money movement and retries with exponential backoff. If it gives up, the wallet asks for them again every minute while a deposit is open.
- **Payouts are idempotent.** The wallet resubmits any still unsettled after two minutes under the same reference.

## Limits

This is a simulator, not a template for production.

- The inspector shows real query values, including some about other people, such as the balance of someone you pay. Set `INSPECTOR=off` if anyone else can reach your copy.
- Sign in attempts are counted in memory, so the count restarts with the app and is not shared between instances.
- The simulated inbox stays in the browser that opened the account, for 24 hours. If you lose it before verifying, sign up again with another email.

## Commands

| Command               | Purpose                                                 |
| --------------------- | ------------------------------------------------------- |
| `bun run dev`         | Start everything with reload                            |
| `bun run build`       | Build everything                                        |
| `bun run start`       | Start the production builds                             |
| `bun run test`        | Unit and integration tests, against `TEST_DATABASE_URL` |
| `bun run e2e`         | Browser tests, against the production builds            |
| `bun run lint`        | ESLint                                                  |
| `bun run typecheck`   | TypeScript                                              |
| `bun run db:generate` | Create a migration after a schema change                |
| `bun run db:migrate`  | Apply migrations                                        |
| `bun run db:studio`   | Browse the database                                     |

Use `bun run test`, not `bun test`, which starts Bun's own test runner.

Before the first `bun run e2e`, run `bun run build` and `bunx playwright install chromium`.
