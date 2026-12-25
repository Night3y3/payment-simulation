import type { GuideKey, PageGuide } from "@repo/inspector/guide";

const MENU: GuideKey = {
  target: 'nav[aria-label="Main"]',
  label: "Main menu",
  does: "Moves between your account and the simulated inbox.",
};

export const guides: PageGuide[] = [
  {
    path: "/login",
    title: "Sign in to Passbook Bank",
    purpose: "Opens your bank account. The bank is separate from the wallet.",
    keys: [
      {
        target: '[name="email"]',
        label: "Email",
        does: "The address you opened the account with. The demo customer is alice@paysim.test.",
      },
      {
        target: '[name="password"]',
        label: "Password",
        does: "Checked against a stored hash. The demo password is alice123.",
      },
      {
        target: 'main button[type="submit"]',
        label: "Sign in",
        does: "Starts a session of one hour. You must have verified your email first.",
      },
      {
        target: 'main a[href="/signup"]',
        label: "Open an account",
        does: "Goes to registration if you are not a customer yet.",
      },
      MENU,
    ],
  },
  {
    path: "/signup",
    title: "Open an account",
    purpose:
      "Registers you as a customer. The account opens once you verify your email.",
    keys: [
      {
        target: '[name="fullName"]',
        label: "Full name",
        does: "Shown at the top of your account.",
      },
      {
        target: '[name="email"]',
        label: "Email",
        does: "What you sign in with. The bank's message goes to the simulated inbox, not to a real one.",
      },
      {
        target: '[name="phone"]',
        label: "Phone number",
        does: "One bank account per number.",
      },
      {
        target: '[name="password"]',
        label: "Password",
        does: "Stored only as a hash, never as you typed it.",
      },
      {
        target: 'main button[type="submit"]',
        label: "Open account",
        does: "Saves you as a customer, writes the verification email and opens the inbox.",
      },
      {
        target: 'main a[href="/login"]',
        label: "Sign in",
        does: "Goes back if you are already a customer.",
      },
      MENU,
    ],
  },
  {
    path: "/inbox",
    title: "Simulated inbox",
    purpose: "Stands in for your email. Nothing is really sent.",
    keys: [
      {
        target: "main ul a",
        label: "Verify email",
        does: "Confirms your address, opens your account and puts ₹50,000 in it.",
        appears: "It appears after you open an account in this browser.",
      },
      MENU,
    ],
  },
  {
    path: "/verify",
    title: "Verify your email",
    purpose:
      "Checks the link from your inbox and opens the account. It moves on by itself.",
    keys: [MENU],
  },
  {
    path: "/",
    title: "Account",
    purpose: "Your bank balance and statement.",
    keys: [
      {
        target: "main dl > div:nth-child(1)",
        label: "Balance",
        does: "Money at the bank. It is separate from your wallet balance.",
      },
      {
        target: "main dl > div:nth-child(2)",
        label: "Account number",
        does: "Use this in the wallet or merchant app to withdraw to this account.",
      },
      {
        target: "main button",
        label: "Sign out",
        does: "Ends your bank session in this browser.",
      },
      {
        target: "main table, main ul",
        label: "Statement",
        does: "The last 30 changes, with the balance after each one.",
      },
      MENU,
    ],
  },
  {
    path: "/pay/:id",
    title: "Approve a payment",
    purpose:
      "The wallet sent you here to add money. Nothing moves until you decide.",
    keys: [
      {
        target: "main dl",
        label: "Payment",
        does: "Who gets the money, how much, and when the request expires.",
        appears: "It appears while the payment is waiting for you.",
      },
      {
        target: "main button:nth-of-type(1)",
        label: "Approve",
        does: "Takes the money from your account and tells the wallet, which then adds it to your balance.",
        appears: "It appears while the payment is waiting for you.",
      },
      {
        target: "main button:nth-of-type(2)",
        label: "Decline",
        does: "Closes the payment without moving money, and tells the wallet it failed.",
        appears: "It appears while the payment is waiting for you.",
      },
      {
        target: "main a",
        label: "Return to PaySim Wallet",
        does: "Goes back to the wallet.",
        appears:
          "It appears once the payment is approved, declined or expired.",
      },
      MENU,
    ],
  },
];
