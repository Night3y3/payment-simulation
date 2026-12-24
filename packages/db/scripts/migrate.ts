import { join } from "node:path";
import { DrizzleQueryError, sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, DatabaseError } from "pg";
import { db, requireRow } from "../src/client";

const DATABASE_MISSING = "3D000";
const LAST_PRISMA_MIGRATION = "20261223101000_stale_deposit_index";

const migrationsFolder = join(import.meta.dirname, "../migrations");

const isDatabaseMissing = async () => {
  try {
    await db.execute(sql`SELECT 1`);
    return false;
  } catch (error) {
    if (
      error instanceof DrizzleQueryError &&
      error.cause instanceof DatabaseError &&
      error.cause.code === DATABASE_MISSING
    ) {
      return true;
    }
    throw error;
  }
};

const createDatabase = async () => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  const name = decodeURIComponent(url.pathname.slice(1));
  url.pathname = "/postgres";
  const client = new Client({ connectionString: url.href });
  await client.connect();
  try {
    await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`);
  } finally {
    await client.end();
  }
};

const exists = async (table: string) => {
  const { rows } = await db.execute<{ exists: boolean }>(
    sql`SELECT to_regclass(${table}) IS NOT NULL AS "exists"`,
  );
  return requireRow(rows).exists;
};

// Prisma already created the tables in the first migration, so record it as applied
const adoptPrismaDatabase = async () => {
  const { rowCount } = await db.execute(sql`
    SELECT 1 FROM "_prisma_migrations"
    WHERE migration_name = ${LAST_PRISMA_MIGRATION} AND finished_at IS NOT NULL
  `);
  if (!rowCount) {
    throw new Error(
      `This database is missing Prisma migrations. Apply them up to ${LAST_PRISMA_MIGRATION} with an earlier version, then run this again`,
    );
  }
  const baseline = requireRow(readMigrationFiles({ migrationsFolder }));
  await db.transaction(async (tx) => {
    await tx.execute(sql`CREATE SCHEMA IF NOT EXISTS drizzle`);
    await tx.execute(sql`
      CREATE TABLE drizzle.__drizzle_migrations (
        id SERIAL PRIMARY KEY,
        hash text NOT NULL,
        created_at bigint
      )
    `);
    await tx.execute(sql`
      INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
      VALUES (${baseline.hash}, ${baseline.folderMillis})
    `);
  });
};

try {
  if (await isDatabaseMissing()) await createDatabase();
  const isPrismaDatabase = await exists('public."_prisma_migrations"');
  if (isPrismaDatabase && !(await exists("drizzle.__drizzle_migrations"))) {
    await adoptPrismaDatabase();
  }
  await migrate(db, { migrationsFolder });
} finally {
  await db.$client.end();
}
