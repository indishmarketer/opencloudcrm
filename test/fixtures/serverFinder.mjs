export const FIXED_NOW = Date.parse("2026-12-19T12:00:00Z");
export function makeOffer(overrides = {}) {
  const { pricing = {}, plan = {}, provider = {}, ...rest } = overrides;
  return {
    id: 1, name: "Frankfurt standard", region: "Frankfurt", country_code: "DE",
    rental_type: "on_demand", availability: "available", availability_checked_at: new Date(FIXED_NOW).toISOString(),
    verified_at: new Date(FIXED_NOW).toISOString(), observation_id: "1", source_url: "https://example.com/pricing",
    provider: { name: "Example Cloud", slug: "example-cloud", description: "Independent fixture provider", ...provider },
    plan: { name: "Small VPS", slug: "small-vps", category: "vps", description: "A development server", vcpu: 2, ram_gb: 8, storage_gb: 80, storage_type: "nvme", architecture: "x86_64", cpu_allocation: "shared", management: "self_managed", gpu_model: null, gpu_count: null, vram_gb: null, ...plan },
    pricing: { schema_version: 1, currency: "USD", amount: "10", billing_unit: "month", price_scope: "instance", renewal_amount: null, upfront_amount: null, commitment_months: null, monthly_cap: null, setup_fee: "0", storage_gb_month: "0.1", transfer_gb: "0.01", ipv4_month: "1", backup_month: "2", included_transfer_gb: 100, tax_basis: "excluded", completeness: "complete", notes: "", ...pricing },
    ...rest,
  };
}
