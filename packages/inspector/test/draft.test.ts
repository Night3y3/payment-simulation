import { expect, it } from "vitest";
import { addToDraft, getDraft, keepDraft } from "../src/draft";

it("adds a query below what was written, and replaces the one added before", () => {
  addToDraft("SELECT 1;");
  expect(getDraft()).toEqual({ text: "SELECT 1;" });
  addToDraft("SELECT 2;");
  expect(getDraft()).toEqual({ text: "SELECT 2;" });

  keepDraft("UPDATE mine");
  for (const sql of ["SELECT 3;", "SELECT 3;", "SELECT 4;"]) addToDraft(sql);
  expect(getDraft()).toEqual({
    text: "UPDATE mine\n\nSELECT 4;",
    selectFrom: 13,
  });

  keepDraft("UPDATE mine\n\nSELECT 4; -- edited");
  addToDraft("SELECT 5;");
  expect(getDraft()?.text).toBe(
    "UPDATE mine\n\nSELECT 4; -- edited\n\nSELECT 5;",
  );
});
