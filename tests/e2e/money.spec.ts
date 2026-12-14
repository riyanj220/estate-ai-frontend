import { expect, test } from "@playwright/test";
import { pkrWords, shortPkr } from "../../src/lib/listing/money";

/** Prices read in lakh and crore. Pure functions: no page and no backend. */
test("an exact amount reads in lakh and crore and loses nothing", () => {
  const cases: [string, string][] = [
    ["0.00", "0"],
    ["85000", "85,000"],
    ["150000", "1.5 lakh"],
    ["6800000.00", "68 lakh"],
    ["10000000", "1 crore"],
    ["36500000", "3.65 crore"],
    ["48286000", "4 crore 82 lakh 86,000"],
    ["12345678", "1 crore 23 lakh 45,678"],
    ["10000500", "1 crore 500"],
    ["1500000.50", "1,500,000.50"],
    ["not a number", "not a number"],
  ];
  for (const [amount, words] of cases) expect(pkrWords(amount), amount).toBe(words);
});

test("an estimate is rounded to two decimals of its unit", () => {
  expect(shortPkr(48286000)).toBe("4.83 crore");
  expect(shortPkr(2433000)).toBe("24.33 lakh");
  expect(shortPkr(10000000)).toBe("1 crore");
});
