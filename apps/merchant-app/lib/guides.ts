import type { GuideKey, PageGuide } from "@repo/inspector/guide";

const EVERYWHERE: GuideKey[] = [
  {
    target: 'nav[aria-label="Main"]',
    label: "Main menu",
    does: "Moves between your payment requests and withdrawals.",
  },
  {
    target: "header button:last-child",
    label: "Sign out",
    does: "Ends your session in this browser. Requests and money stay as they are.",
  },
];

const BALANCE: GuideKey = {
  target: '[aria-label="Balance"]',
  label: "Balance",
  does: "What customers have paid you and you have not withdrawn. Money on its way to your bank is shown as held.",
};

export const guides: PageGuide[] = [
  {
    path: "/signin",
    title: "Sign in to your business",
    purpose: "Opens your merchant account.",
    keys: [
      {
        target: '[name="identifier"]',
        label: "Email",
        does: "The address you registered with. The demo shop is shop@paysim.test.",
      },
      {
        target: '[name="password"]',
        label: "Password",
        does: "Checked against a stored hash. The demo password is shop12345.",
      },
      {
        target: 'main button[type="submit"]',
        label: "Sign in",
        does: "Opens your payments. Five wrong passwords block the account for a minute.",
      },
      {
        target: 'main a[href="/signup"]',
        label: "Register a business",
        does: "Goes to registration if you do not have an account yet.",
      },
    ],
  },
  {
    path: "/signup",
    title: "Register a business",
    purpose: "Creates a merchant account that can request payments.",
    keys: [
      {
        target: '[name="name"]',
        label: "Business name",
        does: "Customers see this on the payment page.",
      },
      {
        target: '[name="email"]',
        label: "Email",
        does: "What you sign in with. One account per address.",
      },
      {
        target: '[name="password"]',
        label: "Password",
        does: "Stored only as a hash, never as you typed it.",
      },
      {
        target: 'main button[type="submit"]',
        label: "Register business",
        does: "Saves the account with a balance of zero, then sends you to sign in.",
      },
      {
        target: 'main a[href="/signin"]',
        label: "Sign in",
        does: "Goes back if you are already registered.",
      },
    ],
  },
  {
    path: "/",
    title: "Payments",
    purpose: "Ask customers for money and see who has paid.",
    keys: [
      BALANCE,
      {
        target: '[name="amount"]',
        label: "Amount",
        does: "What the customer will pay, in rupees.",
      },
      {
        target: '[name="description"]',
        label: "What is it for?",
        does: "Shown to the customer, and saved in their history.",
      },
      {
        target: 'main form button[type="submit"]',
        label: "Create request",
        does: "Saves an open request with its own payment link. No money moves yet.",
      },
      {
        target: "main ul a",
        label: "Payment page",
        does: "Opens the page your customer sees, in the wallet app.",
        appears: "It appears while a request is open.",
      },
      {
        target: "main ul button:nth-of-type(1)",
        label: "Copy link",
        does: "Copies the payment link so you can share it.",
        appears: "It appears while a request is open.",
      },
      {
        target: "main ul button:nth-of-type(2)",
        label: "Cancel request",
        does: "Closes the request so nobody can pay it. A paid request cannot be cancelled.",
        appears: "It appears while a request is open.",
      },
      ...EVERYWHERE,
    ],
  },
  {
    path: "/withdraw",
    title: "Withdraw to your bank",
    purpose: "Sends what customers paid you to a bank account.",
    keys: [
      BALANCE,
      {
        target: '[name="amount"]',
        label: "Amount",
        does: "How much to send. It cannot be more than you have available.",
      },
      {
        target: '[name="accountNumber"]',
        label: "Bank account number",
        does: "The 12 digits on the account page at the bank. The demo account is 500000000001.",
      },
      {
        target: 'main form button[type="submit"]',
        label: "Withdraw to bank",
        does: "Holds the money, then asks the bank to pay it out. If the bank refuses, the money comes back.",
      },
      {
        target: "main ul",
        label: "Recent withdrawals",
        does: "In progress, completed or failed. The page updates itself while one is in progress.",
        appears: "It appears after your first withdrawal.",
      },
      ...EVERYWHERE,
    ],
  },
];
