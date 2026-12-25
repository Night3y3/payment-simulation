import type { GuideKey, PageGuide } from "@repo/inspector/guide";

const EVERYWHERE: GuideKey[] = [
  {
    target: 'nav[aria-label="Main"]',
    label: "Main menu",
    does: "Moves between your overview, sending money, bank transfers and history.",
  },
  {
    target: "header button:last-child",
    label: "Sign out",
    does: "Ends your session in this browser. Your money and history stay as they are.",
  },
];

export const guides: PageGuide[] = [
  {
    path: "/signin",
    title: "Sign in to your wallet",
    purpose: "Opens your wallet with your phone number and password.",
    keys: [
      {
        target: '[name="identifier"]',
        label: "Phone number",
        does: "The 10 digits you registered with. The demo account is 1111111111.",
      },
      {
        target: '[name="password"]',
        label: "Password",
        does: "Checked against a stored hash. The demo password is alice123.",
      },
      {
        target: 'main button[type="submit"]',
        label: "Sign in",
        does: "Opens your overview. Five wrong passwords block the account for a minute.",
      },
      {
        target: 'main a[href="/signup"]',
        label: "Create a wallet",
        does: "Goes to registration if you do not have a wallet yet.",
      },
    ],
  },
  {
    path: "/signup",
    title: "Create a wallet",
    purpose: "Registers you and opens a wallet with a balance of zero.",
    keys: [
      {
        target: '[name="name"]',
        label: "Name",
        does: "Shown to people you send money to.",
      },
      {
        target: '[name="number"]',
        label: "Phone number",
        does: "Your address for receiving money. One wallet per number.",
      },
      {
        target: '[name="password"]',
        label: "Password",
        does: "Stored only as a hash, never as you typed it.",
      },
      {
        target: 'main button[type="submit"]',
        label: "Create wallet",
        does: "Saves you and an empty balance together, then sends you to sign in.",
      },
      {
        target: 'main a[href="/signin"]',
        label: "Sign in",
        does: "Goes back if you already have a wallet.",
      },
    ],
  },
  {
    path: "/dashboard",
    title: "Overview",
    purpose: "Your balance and the last six changes to it.",
    keys: [
      {
        target: '[aria-label="Balance"]',
        label: "Balance",
        does: "What you can spend now. Money held for a withdrawal is shown apart until the bank confirms it.",
      },
      {
        target: 'main a[href="/p2p"]',
        label: "Send money",
        does: "Opens the form for paying another wallet.",
      },
      {
        target: 'main a[href="/transfer"]',
        label: "Add or withdraw",
        does: "Opens bank transfers, where money enters and leaves your wallet.",
      },
      {
        target: "main ul",
        label: "Recent activity",
        does: "Each line is one ledger entry. A plus sign means money came in.",
        appears: "It appears after your first deposit or transfer.",
      },
      ...EVERYWHERE,
    ],
  },
  {
    path: "/p2p",
    title: "Send money",
    purpose: "Moves money to another wallet at once, without a bank.",
    keys: [
      {
        target: '[name="toNumber"]',
        label: "Phone number",
        does: "Whose wallet to pay. Bob in the demo data is 2222222222.",
      },
      {
        target: '[name="amount"]',
        label: "Amount",
        does: "In rupees, up to two decimals. It cannot be more than you have available.",
      },
      {
        target: 'main button[type="submit"]',
        label: "Send money",
        does: "Takes the money from you and gives it to them in one transaction, so it can never be half done.",
      },
      ...EVERYWHERE,
    ],
  },
  {
    path: "/transfer",
    title: "Bank transfers",
    purpose:
      "Moves money between this wallet and Passbook Bank. The bank decides, and tells the wallet what happened.",
    keys: [
      {
        target: 'main section:nth-of-type(1) [name="amount"]',
        label: "Amount to add",
        does: "How much to bring in from your bank account.",
      },
      {
        target: 'main section:nth-of-type(1) button[type="submit"]',
        label: "Continue to the bank",
        does: "Creates a payment at the bank and takes you there to approve it. Your balance changes only after approval.",
      },
      {
        target: 'main section:nth-of-type(2) [name="amount"]',
        label: "Amount to withdraw",
        does: "How much to send out. It cannot be more than you have available.",
      },
      {
        target: '[name="accountNumber"]',
        label: "Bank account number",
        does: "The 12 digits on your account page at the bank. The demo account is 500000000001.",
      },
      {
        target: 'main section:nth-of-type(2) button[type="submit"]',
        label: "Withdraw to bank",
        does: "Holds the money, then asks the bank to pay it out. If the bank refuses, the money comes back.",
      },
      {
        target: "main ul",
        label: "Recent transfers",
        does: "In progress, completed or failed. The page updates itself while one is in progress.",
        appears: "It appears after your first deposit or withdrawal.",
      },
      ...EVERYWHERE,
    ],
  },
  {
    path: "/transactions",
    title: "History",
    purpose: "Every change to your balance, newest first.",
    keys: [
      {
        target: "main ul",
        label: "Entries",
        does: "What changed, by how much, why and when. Entries are never edited or deleted.",
        appears: "It appears after your first deposit or transfer.",
      },
      {
        target: 'main a[href^="/transactions?before"]',
        label: "Show older",
        does: "Loads the next 20 entries.",
        appears: "It appears when you have more than 20 entries.",
      },
      ...EVERYWHERE,
    ],
  },
  {
    path: "/pay/:id",
    title: "Pay a merchant",
    purpose: "Pays one request that a merchant shared with you.",
    keys: [
      {
        target: "main dl",
        label: "Request",
        does: "What the merchant asked for, and what you have available.",
        appears: "It appears when the link leads to a real request.",
      },
      {
        target: 'main form button[type="submit"]',
        label: "Pay",
        does: "Moves the money from your wallet to the merchant and marks the request paid, in one transaction.",
        appears: "It appears while the request is open.",
      },
      ...EVERYWHERE,
    ],
  },
];
