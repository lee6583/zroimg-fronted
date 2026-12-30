import assert from "node:assert/strict";
import test from "node:test";
import { normalizeRechargeAmountBreakdown } from "../src/utils/recharge.ts";

test("legacy orders fall back to the original amount breakdown", () => {
  assert.deepEqual(normalizeRechargeAmountBreakdown({ amountCent: 2990 }), {
    rechargeAmountCent: 2990,
    feeAmountCent: 0,
  });
  assert.deepEqual(
    normalizeRechargeAmountBreakdown({
      amountCent: 3065,
      rechargeAmountCent: 2990,
      feeAmountCent: 75,
    }),
    {
      rechargeAmountCent: 2990,
      feeAmountCent: 75,
    },
  );
});
