import assert from "node:assert/strict";
import test from "node:test";
import { fallbackRegisterConfig, normalizeRegisterConfig } from "../src/utils/registration.ts";

test("register config keeps valid values", () => {
  assert.deepEqual(normalizeRegisterConfig({ registrationEnabled: false, rewardPoints: 10 }), {
    registrationEnabled: false,
    rewardPoints: 10,
  });
  assert.deepEqual(normalizeRegisterConfig({ registrationEnabled: true, rewardPoints: 0 }), {
    registrationEnabled: true,
    rewardPoints: 0,
  });
});

test("register config falls back to open registration without a reward", () => {
  assert.deepEqual(normalizeRegisterConfig(null), fallbackRegisterConfig);
  assert.deepEqual(normalizeRegisterConfig({ rewardPoints: -5 }), {
    registrationEnabled: true,
    rewardPoints: 0,
  });
  assert.deepEqual(normalizeRegisterConfig({ registrationEnabled: true, rewardPoints: 1.5 }), {
    registrationEnabled: true,
    rewardPoints: 0,
  });
});
