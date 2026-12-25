export const requireRow = <T>([row]: T[]) => {
  if (!row) throw new Error("Expected the database to return a row");
  return row;
};
