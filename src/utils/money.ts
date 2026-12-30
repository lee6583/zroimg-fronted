// 金额在 API 和账本中都是整数分，只有输入和显示使用元。
export function centsToYuan(cents: number) {
  return cents / 100;
}

export function parseYuanInput(input: string): number | null {
  const text = input.trim().replace(/^\.(?=\d)/, "0.");
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(text);
  if (!match) return null;

  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

export function requireYuanInput(input: string, label: string) {
  const cents = parseYuanInput(input);
  if (cents === null) throw new Error(`${label}必须是非负金额，最多两位小数`);
  return cents;
}

const cnyFormatter = new Intl.NumberFormat("zh-CN", { style: "currency", currency: "CNY" });

export function formatCny(cents: number) {
  return cnyFormatter.format(centsToYuan(cents));
}
