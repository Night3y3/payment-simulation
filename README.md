# PaySim

A digital wallet, a bank and a merchant checkout that run entirely on your machine. No real money moves and no external service is called.

## Quick start

You need Node 22.12 or later and Docker.

```sh
npm ci
npm run setup
npm run dev
```

`npm run setup` writes a `.env` with random secrets, starts Postgres, applies migrations and adds demo data. If you already run Postgres, create `.env` from `.env.example`, set `DATABASE_URL`, and use `npm run setup -- --skip-docker`.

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
5. **Break it.** Start each app in its own terminal with `npx dotenv -- npm run dev --workspace <app>`. Stop `webhook-handler`, approve a deposit, then start it again. The deposit completes on the next retry.

New bank customers verify their email through the bank's simulated inbox.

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
| `packages/db`          | Prisma schema, migrations, seed                           |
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

- Sign in attempts are counted in memory, so the count restarts with the app and is not shared between instances.
- The simulated inbox stays in the browser that opened the account, for 24 hours. If you lose it before verifying, sign up again with another email.

## Commands

| Command              | Purpose                                                 |
| -------------------- | ------------------------------------------------------- |
| `npm run dev`        | Start everything with reload                            |
| `npm run build`      | Build everything                                        |
| `npm start`          | Start the production builds                             |
| `npm test`           | Unit and integration tests, against `TEST_DATABASE_URL` |
| `npm run e2e`        | Browser tests, against the production builds            |
| `npm run lint`       | ESLint                                                  |
| `npm run typecheck`  | TypeScript                                              |
| `npm run db:migrate` | Create a migration after a schema change                |
| `npm run db:studio`  | Browse the database                                     |

Before the first `npm run e2e`, run `npm run build` and `npx playwright install chromium`.
