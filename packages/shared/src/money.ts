const PAISE_PER_RUPEE = 100;

export const MAX_AMOUNT = 100_000 * PAISE_PER_RUPEE;

const AMOUNT_PATTERN = /^\d{1,7}(\.\d{1,2})?$/;

const formatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

export const isValidAmount = (paise: number) =>
  Number.isInteger(paise) && paise > 0 && paise <= MAX_AMOUNT;

export const parseRupees = (input: string): number | null => {
  const value = input.trim();
  if (!AMOUNT_PATTERN.test(value)) return null;
  const paise = Math.round(Number(value) * PAISE_PER_RUPEE);
  return isValidAmount(paise) ? paise : null;
};

export const formatPaise = (paise: number | null) =>
  paise === null || Number.isNaN(paise)
    ? "Unknown amount"
    : formatter.format(paise / PAISE_PER_RUPEE);
