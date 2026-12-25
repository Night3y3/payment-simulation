import { db } from "@repo/db/client";
import { traced } from "@repo/trace";
import {
  readBalance,
  readStatement,
  selectRecentDeposits,
  selectRecentWithdrawals,
  type StatementPage,
} from "./reads";

export const getBalance = traced(
  "getBalance",
  "Loads what is available and what is held",
  (userId: number) => readBalance(db, userId),
);

export const getStatement = traced(
  "getStatement",
  "Loads ledger entries, newest first",
  (userId: number, page?: StatementPage) => readStatement(db, userId, page),
);

export const getRecentDeposits = traced(
  "getRecentDeposits",
  "Loads the latest deposits",
  (userId: number) => selectRecentDeposits(db, userId),
);

export const getRecentWithdrawals = traced(
  "getRecentWithdrawals",
  "Loads the latest withdrawals",
  (userId: number) => selectRecentWithdrawals(db, userId),
);
