export function normalizeRechargeAmountBreakdown(input: {
  amountCent: number;
  rechargeAmountCent?: number | null;
  feeAmountCent?: number | null;
}) {
  return {
    rechargeAmountCent: input.rechargeAmountCent ?? input.amountCent,
    feeAmountCent: input.feeAmountCent ?? 0,
  };
}
