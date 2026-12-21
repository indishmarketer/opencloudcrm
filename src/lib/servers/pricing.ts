import type { Estimate, FinderFilters, PublicOffer } from "@/lib/servers/finder";

const CURRENCY_SYMBOLS: Record<string, string> = { USD: "$", INR: "₹", EUR: "€", GBP: "£", AUD: "A$", CAD: "C$", SGD: "S$", JPY: "¥" };
/** Admins type any ISO code (see manualPriceSchema); fall back to the code itself for one we don't recognize. */
export function formatMoney(amount: string, currency: string): string {
  const symbol = CURRENCY_SYMBOLS[currency];
  return symbol ? `${symbol}${amount}` : `${currency} ${amount}`;
}

const SCALE = BigInt(1000000);
export function moneyUnits(value: string): bigint {
  if (!/^\d{1,30}(\.\d{1,6})?$/.test(value)) throw new Error("Invalid decimal amount.");
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * SCALE + BigInt(fraction.padEnd(6, "0"));
}
export function decimalMoney(value: bigint): string {
  const fraction = (value % SCALE).toString().padStart(6, "0").replace(/0+$/, "");
  return `${value / SCALE}${fraction ? `.${fraction}` : ""}`;
}
function quantity(rate: bigint, units: number): bigint {
  const thousandths = BigInt(Math.round(units * 1000));
  return (rate * thousandths + BigInt(999)) / BigInt(1000);
}
const divideUp = (value: bigint, divisor: number) => (value + BigInt(divisor) - BigInt(1)) / BigInt(divisor);

export function estimateOffer(offer: PublicOffer, scenario: FinderFilters): Estimate {
  const p = offer.pricing;
  const warnings: string[] = [];
  const assumptions = ["One comparison month; hourly compute uses your selected billable hours. Fixed monthly plans are not prorated.", "Extra storage is retained for the full month, including time when compute is stopped.", "Setup fees are included once in the monthly estimate. Upfront payments are shown separately."];
  const items: Estimate["items"] = [];
  const result: Estimate = { monthly: null, recurring: null, upfront: null, hourlyCompute: null, currency: p.currency, complete: false, items, warnings, assumptions };
  if (p.amount === null) { warnings.push("Base price is unknown."); return result; }
  if (p.price_scope === "gpu" && !offer.plan.gpu_count) { warnings.push("GPU count is unknown."); return result; }
  const multiplier = p.price_scope === "gpu" ? offer.plan.gpu_count! : 1;
  const baseRate = moneyUnits(p.amount) * BigInt(multiplier);
  let compute = p.billing_unit === "hour" ? baseRate * BigInt(scenario.hours) : baseRate;
  if (p.billing_unit === "hour") {
    result.hourlyCompute = decimalMoney(baseRate);
    if (p.monthly_cap !== null) {
      const cap = moneyUnits(p.monthly_cap) * BigInt(multiplier);
      if (cap < compute) { compute = cap; assumptions.push("The monthly cap applies to base compute in the same per-instance or per-GPU scope as the base price."); }
    }
  }
  let committedBase: bigint | null = null;
  if (p.commitment_months !== null) {
    if (p.billing_unit !== "month" || p.upfront_amount === null) warnings.push("The commitment cannot be calculated from the recorded billing terms.");
    else {
      committedBase = moneyUnits(p.upfront_amount) * BigInt(multiplier);
      compute = divideUp(committedBase, p.commitment_months);
      assumptions.push(`Base compute is amortized over a ${p.commitment_months}-month commitment. The full base payment is due upfront.`);
    }
  } else if (p.upfront_amount !== null) warnings.push("An upfront charge is recorded without a commitment period; confirm what that payment covers.");
  items.push({ label: p.commitment_months ? "Base compute / month equivalent" : p.billing_unit === "hour" ? `Compute · ${scenario.hours} billable hours` : "Monthly compute", amount: decimalMoney(compute) });
  let extras = BigInt(0);
  const add = (label: string, rate: string | null, units = 1) => {
    if (units === 0) return;
    if (rate === null) { warnings.push(`${label} charge is unknown.`); return; }
    const amount = quantity(moneyUnits(rate), units);
    extras += amount; items.push({ label, amount: decimalMoney(amount) });
  };
  add(`Extra storage · ${scenario.extraStorageGb} GB-month`, p.storage_gb_month, scenario.extraStorageGb);
  if (scenario.transferGb > 0) {
    if (p.included_transfer_gb === null) warnings.push("Included monthly transfer is unknown; transfer overage cannot be confirmed.");
    else add("Transfer overage", p.transfer_gb, Math.max(0, scenario.transferGb - p.included_transfer_gb));
  }
  if (scenario.ipv4) add("IPv4 / month", p.ipv4_month);
  if (scenario.backups) add("Backups / month", p.backup_month);
  const recurring = compute + extras;
  const setup = p.setup_fee === null ? BigInt(0) : moneyUnits(p.setup_fee);
  if (p.setup_fee === null) warnings.push("One-time setup fee is unknown.");
  else items.push({ label: "One-time setup fee", amount: decimalMoney(setup) });
  result.recurring = decimalMoney(recurring);
  result.monthly = decimalMoney(recurring + setup);
  if (committedBase !== null) result.upfront = decimalMoney(committedBase + extras + setup);
  if (p.completeness === "partial") warnings.push("Billing is marked partial; required charges or provider-specific billing rules may be missing.");
  if (p.tax_basis === "unknown") warnings.push("Tax treatment is unknown.");
  assumptions.push(p.tax_basis === "included" ? "Recorded rates include taxes as stated by the provider." : "Taxes are excluded from this comparison; checkout may add them.");
  result.complete = warnings.length === 0 && p.completeness === "complete";
  if (offer.rental_type === "interruptible") warnings.push("Interruptible capacity can stop; this is an estimate at the last recorded rate, not a fixed quote.");
  return result;
}
