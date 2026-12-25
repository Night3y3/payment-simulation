import type { Snapshot } from "../src/types";

const HIDDEN = "[hidden]";
const at = (day: number) => new Date(Date.UTC(2026, 0, 1 + day, 9, 30));
const uuid = (number: number) =>
  `11111111-1111-4111-8111-${number.toString().padStart(12, "0")}`;

/** Keeps balanceAfter right while listing amounts */
const chain = <T extends { amount: number }>(rows: T[]) => {
  let balanceAfter = 0;
  return rows.map((row) => {
    balanceAfter += row.amount;
    return { ...row, balanceAfter };
  });
};

const user = (id: number, name: string, number = `hidden-${id}`) => ({
  id,
  name,
  number,
  email: null,
  password: HIDDEN,
});

const newWallet: Snapshot = {
  owner: { app: "wallet", userId: 1 },
  tables: [
    { name: "User", rows: [user(1, "Alice", "1111111111")] },
    { name: "Merchant", rows: [] },
    { name: "Balance", rows: [{ id: 1, userId: 1, amount: 0, locked: 0 }] },
    {
      name: "LedgerEntry",
      rows: [
        {
          id: 1,
          userId: 1,
          type: "OpeningBalance",
          amount: 0,
          balanceAfter: 0,
          description: "Opening balance",
          createdAt: at(0),
        },
      ],
    },
  ],
};

const walletEntries = chain([
  { type: "OpeningBalance", amount: 2_000_000 },
  ...Array.from({ length: 400 }, (_, index) =>
    index % 3
      ? { type: "MerchantPayment", amount: -100 * (index % 7) - 100 }
      : { type: "Deposit", amount: 5_000 },
  ),
  { type: "TransferOut", amount: -7_500 },
  { type: "TransferIn", amount: 2_500 },
  { type: "Withdrawal", amount: -10_000 },
]).map((entry, index) => ({
  ...entry,
  id: 1_000 + index * 3,
  userId: 42,
  description: "It's real",
  createdAt: at(index / 2),
}));
const walletTotal = walletEntries.at(-1)?.balanceAfter ?? 0;

const richWallet: Snapshot = {
  owner: { app: "wallet", userId: 42 },
  tables: [
    {
      name: "User",
      rows: [
        user(42, "Sam", "9999999999"),
        user(3, "Asha Rao"),
        user(90, "Bob"),
      ],
    },
    {
      name: "Merchant",
      rows: [
        {
          id: 5,
          name: "Corner Cafe",
          email: "hidden-5",
          password: HIDDEN,
          balance: 0,
          locked: 0,
        },
      ],
    },
    {
      name: "Balance",
      rows: [
        { id: 17, userId: 42, amount: walletTotal - 8_000, locked: 8_000 },
      ],
    },
    { name: "LedgerEntry", rows: walletEntries.toReversed() },
    {
      name: "p2pTransfer",
      rows: [
        { id: 8, amount: 7_500, timestamp: at(3), fromUserId: 42, toUserId: 3 },
        {
          id: 9,
          amount: 2_500,
          timestamp: at(4),
          fromUserId: 90,
          toUserId: 42,
        },
      ],
    },
    {
      name: "OnRampTransaction",
      rows: (["Success", "Processing", "Failure"] as const).map(
        (status, index) => ({
          id: 30 + index,
          status,
          token: uuid(index),
          provider: "Passbook Bank",
          amount: 5_000,
          startTime: at(index),
          userId: 42,
          failureReason: null,
        }),
      ),
    },
    {
      name: "OffRampTransaction",
      rows: (["Success", "Processing"] as const).map((status, index) => ({
        id: 60 + index,
        status,
        reference: uuid(10 + index),
        accountNumber: "500000000001",
        amount: index ? 8_000 : 10_000,
        startTime: at(index),
        failureReason: null,
        userId: 42,
        merchantId: null,
      })),
    },
    {
      name: "PaymentRequest",
      rows: [20, 21].map((number) => ({
        id: uuid(number),
        merchantId: 5,
        amount: 600,
        description: "Order 207",
        status: "Paid",
        payerId: 42,
        createdAt: at(1),
      })),
    },
    {
      name: "bank.BankPayment",
      rows: ["Approved", "Approved", "Declined"].map((status, index) => ({
        id: uuid(index),
        amount: 5_000,
        returnUrl: "/transfer",
        status,
        expiresAt: at(index),
        createdAt: at(index),
        customerId: null,
      })),
    },
    {
      name: "bank.WebhookDelivery",
      rows: [
        {
          id: uuid(50),
          reference: uuid(1),
          payload: { type: "payment.captured" },
          status: "Dead",
          attempts: 10,
          nextAttemptAt: at(2),
          lastError: "Received HTTP 500",
          createdAt: at(1),
          traceSession: null,
        },
      ],
    },
  ],
};

const merchant = (id: number, balance: number, locked: number) => ({
  id,
  name: "Corner Cafe",
  email: "shop@paysim.test",
  password: HIDDEN,
  balance,
  locked,
});

const newMerchant: Snapshot = {
  owner: { app: "merchant", merchantId: 1 },
  tables: [
    { name: "User", rows: [] },
    { name: "Merchant", rows: [merchant(1, 0, 0)] },
    { name: "PaymentRequest", rows: [] },
  ],
};

const richMerchant: Snapshot = {
  owner: { app: "merchant", merchantId: 12 },
  tables: [
    { name: "User", rows: [user(3, "Asha Rao"), user(4, "Bob")] },
    { name: "Merchant", rows: [merchant(12, 75_000, 9_000)] },
    {
      name: "PaymentRequest",
      rows: Array.from({ length: 300 }, (_, index) => ({
        id: uuid(index),
        merchantId: 12,
        amount: 500 + (index % 9) * 100,
        description: index % 50 ? `Tea ${index % 20}` : "Order 1042",
        status: ["Paid", "Paid", "Open", "Cancelled"][index % 4],
        payerId: index % 4 < 2 ? 3 + (index % 2) : null,
        createdAt: at(index / 6),
      })),
    },
    {
      name: "OffRampTransaction",
      rows: [
        {
          id: 70,
          status: "Processing",
          reference: uuid(900),
          accountNumber: "500000000001",
          amount: 9_000,
          startTime: at(9),
          failureReason: null,
          userId: null,
          merchantId: 12,
        },
      ],
    },
  ],
};

const bankTables = (
  customerId: number,
  accountId: number,
  amounts: number[],
): Snapshot["tables"] => {
  const entries = chain(amounts.map((amount) => ({ amount })));
  return [
    {
      name: "bank.BankCustomer",
      rows: [
        {
          id: customerId,
          fullName: "Alice",
          email: "alice@paysim.test",
          phone: "1111111111",
          passwordHash: HIDDEN,
          verifiedAt: at(0),
          createdAt: at(0),
        },
      ],
    },
    {
      name: "bank.BankAccount",
      rows: [
        {
          id: accountId,
          accountNumber: "500000000001",
          balance: entries.at(-1)?.balanceAfter,
          customerId,
        },
      ],
    },
    {
      name: "bank.BankEntry",
      rows: entries
        .map((entry, index) => ({
          ...entry,
          id: accountId * 10 + index * 2,
          accountId,
          description: "Real entry",
          createdAt: at(index),
        }))
        .toReversed(),
    },
  ];
};

export const accounts: { name: string; snapshot: Snapshot }[] = [
  { name: "a new wallet", snapshot: newWallet },
  { name: "a wallet with a long history", snapshot: richWallet },
  { name: "a new merchant", snapshot: newMerchant },
  { name: "a merchant with a long history", snapshot: richMerchant },
  {
    name: "a new bank customer",
    snapshot: {
      owner: { app: "bank", customerId: 1 },
      tables: bankTables(1, 1, [5_000_000]),
    },
  },
  {
    name: "a bank customer with a long history",
    snapshot: {
      owner: { app: "bank", customerId: 8 },
      tables: [
        // The oldest entries are not in the copy, so the balance is more than their sum
        ...bankTables(8, 31, [
          5_000_000,
          ...Array.from({ length: 300 }, (_, index) =>
            index % 2 ? -3_000 : 2_500,
          ),
        ]).map((table) =>
          table.name === "bank.BankEntry"
            ? { ...table, rows: table.rows.slice(0, 200) }
            : table,
        ),
        {
          name: "bank.BankPayout",
          rows: [
            {
              id: 4,
              reference: uuid(70),
              accountNumber: "500000000001",
              amount: 2_500,
              status: "Settled",
              createdAt: at(4),
            },
          ],
        },
      ],
    },
  },
];
