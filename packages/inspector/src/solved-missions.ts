const KEY = "paysim-solved-missions";

/** Kept in this browser only. Storage can be switched off, and then nothing is remembered */
export const readSolved = (): string[] => {
  try {
    const solved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(solved) ? solved : [];
  } catch {
    return [];
  }
};

export const saveSolved = (id: string) => {
  const solved = [...new Set([...readSolved(), id])];
  try {
    localStorage.setItem(KEY, JSON.stringify(solved));
  } catch {
    // The list still counts for as long as the page is open
  }
  return solved;
};
