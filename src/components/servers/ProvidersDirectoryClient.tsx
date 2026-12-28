"use client";

import SkyBackdrop from "@/components/SkyBackdrop";
import { useMemo, useState } from "react";
import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import type { DirectoryProvider } from "@/lib/servers/directory";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";
import { formatMoney } from "@/lib/servers/pricing";

type ProviderFilter = "all" | "unmanaged_vps" | "managed_vps" | "gpu";

function formatVerified(iso?: string | null): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function summarizeFact(plans: DirectoryProduct[], regex: RegExp, fallback: string): string {
  const vals = plans
    .flatMap((p) => p.facts.filter((f) => regex.test(f.label)).map((f) => f.value.trim()))
    .filter(Boolean);
  if (!vals.length) return fallback;
  const unique = [...new Set(vals)];
  if (unique.length === 1) return unique[0];
  return `${unique[0]} / ${unique[1]}`.slice(0, 56);
}

export default function ProvidersDirectoryClient({
  providers,
  products,
}: {
  providers: DirectoryProvider[];
  products: DirectoryProduct[];
}) {
  const [filter, setFilter] = useState<ProviderFilter>("all");

  const hasGpu = useMemo(() => products.some((p) => p.category === "gpu"), [products]);

  const enriched = useMemo(() => {
    return providers.map((prov) => {
      const own = products.filter((p) => p.provider_id === prov.id);
      const hasUnmanagedVps = own.some((p) => p.category === "vps" && p.management !== "managed");
      const hasManagedVps = own.some((p) => p.category === "vps" && p.management === "managed");
      const hasGpuPlans = own.some((p) => p.category === "gpu");
      const tags: string[] = [];
      if (hasUnmanagedVps) tags.push("Unmanaged Linux");
      if (hasManagedVps) tags.push("Managed cPanel");
      if (hasGpuPlans) tags.push("GPU Cloud");
      const nvme = own.some((p) => p.storage_type === "nvme");
      if (nvme && tags.length < 3) tags.push("Fast SSD NVMe");

      const controlPanel = summarizeFact(
        own,
        /control panel/i,
        hasManagedVps ? "cPanel / Managed" : "Self-managed / SSH",
      );
      const rootAccess = summarizeFact(
        own,
        /root access/i,
        hasUnmanagedVps && hasManagedVps
          ? "Root on unmanaged"
          : hasManagedVps
            ? "Managed panel"
            : "Full root SSH",
      );
      const locations = prov.regions?.length
        ? prov.regions.slice(0, 3).join(", ")
        : summarizeFact(own, /location|region/i, "Multiple regions");

      return {
        provider: prov,
        own,
        hasUnmanagedVps,
        hasManagedVps,
        hasGpuPlans,
        tags: tags.slice(0, 3),
        verifiedLabel: formatVerified(prov.latest_verified_at),
        controlPanel,
        rootAccess,
        locations,
      };
    });
  }, [providers, products]);

  const visible = useMemo(() => {
    if (filter === "all") return enriched;
    if (filter === "unmanaged_vps") return enriched.filter((e) => e.hasUnmanagedVps);
    if (filter === "managed_vps") return enriched.filter((e) => e.hasManagedVps);
    return enriched.filter((e) => e.hasGpuPlans);
  }, [enriched, filter]);

  return (
    <div className="space-y-10">
      {/* Compact Grid Hero */}
      <section className="sf-hero sd-hero sd-providers-hero sky-panel">
        <SkyBackdrop />
        <p className="sd-eyebrow">Directory</p>
        <h1>All Hosting Providers</h1>
        <p className="sf-intro">
          Compare verified VPS, GPU, and cloud providers by starting price, management type, and plan range.
        </p>
        <div className="sd-categories" role="tablist" aria-label="Filter providers">
          <button
            type="button"
            className={filter === "all" ? "active" : ""}
            onClick={() => setFilter("all")}
          >
            All Providers
          </button>
          <button
            type="button"
            className={filter === "unmanaged_vps" ? "active" : ""}
            onClick={() => setFilter("unmanaged_vps")}
          >
            Unmanaged VPS
          </button>
          <button
            type="button"
            className={filter === "managed_vps" ? "active" : ""}
            onClick={() => setFilter("managed_vps")}
          >
            Managed cPanel
          </button>
          {hasGpu && (
            <button
              type="button"
              className={filter === "gpu" ? "active" : ""}
              onClick={() => setFilter("gpu")}
            >
              GPU Cloud
            </button>
          )}
        </div>
      </section>

      {/* 2-Column Provider Cards */}
      {visible.length === 0 ? (
        <p className="sf-notice">No providers match this category filter yet.</p>
      ) : (
        <section className="sd-providers-grid-2" aria-label="Hosting provider list">
          {visible.map(({ provider: p, verifiedLabel, tags }) => (
            <article key={p.id} className="sd-provider-card-lg">
              <div className="sd-provider-card-top">
                {p.logo_url ? (
                  <SafeImage src={p.logo_url} alt={`${p.name} logo`} width={48} height={48} />
                ) : (
                  <span className="sd-provider-initial">{p.name[0]}</span>
                )}
                <div className="min-w-0 flex-1">
                  <h2>
                    <Link href={`/servers/providers/${p.slug}`}>{p.name}</Link>
                  </h2>
                  {verifiedLabel && (
                    <span className="sd-verified-badge mt-1 inline-flex">
                      <Check size={12} /> Verified {verifiedLabel}
                    </span>
                  )}
                </div>
              </div>

              <p className="sd-provider-card-stat">
                <strong>
                  {p.product_count} {p.product_count === 1 ? "plan" : "plans"}
                </strong>
                {p.starting_price && (
                  <>
                    {" · From "}
                    <strong>
                      {formatMoney(p.starting_price.amount, p.starting_price.currency)}/
                      {p.starting_price.period === "month" ? "mo" : "hr"}
                    </strong>
                  </>
                )}
              </p>

              {tags.length > 0 && (
                <div className="sd-provider-tags">
                  {tags.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              )}

              {p.summary && <p className="sd-provider-card-desc">{p.summary}</p>}

              <div className="sd-provider-card-actions">
                <Link href={`/servers/providers/${p.slug}`} className="sf-button sf-button-primary">
                  Explore {p.product_count} {p.product_count === 1 ? "Plan" : "Plans"} <ArrowRight size={14} />
                </Link>
                <a
                  href={`/servers/visit-provider/${p.id}`}
                  target="_blank"
                  rel="sponsored nofollow"
                  className="sf-button sf-button-secondary"
                >
                  Visit Site <ArrowUpRight size={14} />
                </a>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Quick Provider Comparison Matrix */}
      {visible.length >= 2 && (
        <section className="sd-provider-compare-matrix" aria-labelledby="provider-matrix-heading">
          <h2 id="provider-matrix-heading">Quick Provider Comparison</h2>
          <div className="sd-table-wrap">
            <table className="sd-plan-table">
              <thead>
                <tr>
                  <th>Feature</th>
                  {visible.map(({ provider: p }) => (
                    <th key={p.id}>{p.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>Starting Price</th>
                  {visible.map(({ provider: p }) => (
                    <td key={p.id}>
                      {p.starting_price
                        ? `${formatMoney(p.starting_price.amount, p.starting_price.currency)}/${p.starting_price.period === "month" ? "mo" : "hr"}`
                        : "Varies"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th>Total Plans</th>
                  {visible.map(({ provider: p }) => (
                    <td key={p.id}>
                      {p.product_count} {p.product_count === 1 ? "plan" : "plans"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th>Management</th>
                  {visible.map(({ provider: p }) => (
                    <td key={p.id}>{p.management_summary || "VPS & Cloud"}</td>
                  ))}
                </tr>
                <tr>
                  <th>Control Panel</th>
                  {visible.map((row) => (
                    <td key={row.provider.id}>{row.controlPanel}</td>
                  ))}
                </tr>
                <tr>
                  <th>Locations</th>
                  {visible.map((row) => (
                    <td key={row.provider.id}>{row.locations}</td>
                  ))}
                </tr>
                <tr>
                  <th>Root Access</th>
                  {visible.map((row) => (
                    <td key={row.provider.id}>{row.rootAccess}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className="sd-disclosure">More VPS, GPU, and Cloud providers are verified and added regularly.</p>
    </div>
  );
}
