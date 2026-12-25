import { sql } from "./sql";

const CLEAN = "mission_clean";
const BEFORE = "mission_before";

const TABLES = [
  `"User"`,
  `"Merchant"`,
  `"Balance"`,
  `"LedgerEntry"`,
  `"p2pTransfer"`,
  `"OnRampTransaction"`,
  `"OffRampTransaction"`,
  `"PaymentRequest"`,
  `bank."BankCustomer"`,
  `bank."BankAccount"`,
  `bank."BankEntry"`,
  `bank."BankPayment"`,
  `bank."BankPayout"`,
  `bank."WebhookDelivery"`,
];
const UUID_TABLES = [
  `"PaymentRequest"`,
  `bank."BankPayment"`,
  `bank."WebhookDelivery"`,
];

const copyIn = (schema: string, table: string) =>
  `${schema}.${table.replace("bank.", "")}`;

const forEach = (tables: string[], write: (table: string) => string) =>
  tables.map(write).join("\n");

/** The table as it was right after the scenario was added */
export const before = (table: string) => copyIn(BEFORE, table);

const restore = sql`
  TRUNCATE ${TABLES.join(", ")} CASCADE;
  ${forEach(TABLES, (table) => `INSERT INTO ${table} TABLE ${copyIn(CLEAN, table)};`)}
  ${forEach(
    TABLES.filter((table) => !UUID_TABLES.includes(table)),
    (table) =>
      `SELECT setval(pg_get_serial_sequence('${table}', 'id'), coalesce(max("id"), 1), max("id") IS NOT NULL) FROM ${table};`,
  )}
`;

/** Puts every table back to how it was before the first mission, then adds a scenario */
export const resetTo = (scenario: string) => sql`
  BEGIN;
  CREATE SCHEMA IF NOT EXISTS ${CLEAN};
  ${forEach(TABLES, (table) => `CREATE TABLE IF NOT EXISTS ${copyIn(CLEAN, table)} AS TABLE ${table};`)}
  ${restore}
  ${scenario}
  DROP SCHEMA IF EXISTS ${BEFORE} CASCADE;
  CREATE SCHEMA ${BEFORE};
  ${forEach(TABLES, (table) => `CREATE TABLE ${before(table)} AS TABLE ${table};`)}
  COMMIT;
`;

export const HAS_STARTED = `SELECT to_regnamespace('${CLEAN}') IS NOT NULL`;

/** Forgets the clean copy too, so the next mission starts from whatever is there by then */
export const LEAVE = sql`
  BEGIN;
  ${restore}
  DROP SCHEMA IF EXISTS ${CLEAN}, ${BEFORE} CASCADE;
  COMMIT;
`;
