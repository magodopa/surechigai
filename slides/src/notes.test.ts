import { expect, test } from "bun:test";
import { NOTES, TOTAL_SEC } from "./notes";

test("各ページの目安時間は増えていき、最後のページで全体の時間になる", () => {
  const untils = NOTES.map((n) => n.until);
  expect(untils).toEqual([...untils].sort((a, b) => a - b));
  expect(new Set(untils).size).toBe(untils.length);
  expect(untils.at(-1)).toBe(TOTAL_SEC);
});

test("すべてのページに見出しとセリフがある", () => {
  for (const note of NOTES) {
    expect(note.title.length).toBeGreaterThan(0);
    expect(note.script.length).toBeGreaterThan(0);
  }
});
