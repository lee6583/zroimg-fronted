import assert from "node:assert/strict";
import test from "node:test";
import { centsToYuan, parseYuanInput } from "../src/utils/money.ts";

test("existing ledger amounts keep their original RMB value", () => {
  assert.equal(centsToYuan(100), 1);
  assert.equal(centsToYuan(123), 1.23);
  assert.equal(centsToYuan(-29), -0.29);
});

test("RMB input preserves cents exactly and rejects extra precision", () => {
  assert.equal(parseYuanInput(" 0.29 "), 29);
  assert.equal(parseYuanInput("1.15"), 115);
  assert.equal(parseYuanInput(".29"), 29);
  assert.equal(parseYuanInput("100"), 10_000);
  assert.equal(parseYuanInput("2.3"), 230);
  assert.equal(parseYuanInput("0"), 0);
  for (const invalid of ["", "-1", "1.001", "1e2", "1,25", "90071992547410"]) {
    assert.equal(parseYuanInput(invalid), null);
  }
});
