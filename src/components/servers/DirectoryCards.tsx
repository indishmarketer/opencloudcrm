"use client";

import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { Cpu, MemoryStick, HardDrive, Gauge, Zap, Check } from "lucide-react";
import { useEffect, useState, type ComponentType } from "react";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";
import { formatMoney } from "@/lib/servers/pricing";
import { useServerShortlist, rememberShortlistName } from "@/components/servers/ServerShortlist";
import { cpuCountLabel, isBareMetal, shortValue } from "@/lib/servers/format";
import { specificPlanBadge } from "@/lib/servers/alternatives";
import { planFullName } from "@/lib/seoTitle";

export function ProductPrice({ product, detailed = false }: { product: DirectoryProduct; detailed?: boolean }) {
  const [nowMs] = useState(() => Date.now());
  const p = product.price;
  if (!p || p.amount === null) return <p className="sd-price sd-muted">Price not listed</p>;
  const checked = Date.parse(p.checked_at ?? "");
  const verified = Number.isFinite(checked) && nowMs - checked < 30 * 86400000;
  const periodLabel = p.period === "month" ? "month" : "hour";
  const hasDifferentRenewal = p.renewal !== null && p.renewal !== p.amount;
  return (
    <div className="sd-price-block">
      <div className="sd-price-row">
        <p className="sd-price">
          {formatMoney(p.amount, p.currency)}
          <span> / {detailed ? periodLabel : p.period}</span>
        </p>
        {verified && (
          <span className="sd-verified-badge">
            <Check size={12} /> Verified
          </span>
        )}
      </div>
      {detailed && hasDifferentRenewal && (
        <p className="sd-renewal-amber">
          {p.commitment_months ? `Intro ${p.commitment_months}-mo rate · ` : "Intro rate · "}
          Renews at {formatMoney(p.renewal!, p.currency)}/{p.period}
        </p>
      )}
    </div>
  );
}

export function ProductCompare({ product, large = false }: { product: DirectoryProduct; large?: boolean }) {
  const { ids, toggle } = useServerShortlist();
  const active = ids.includes(product.id);
  const disabled = ids.length >= 4 && !active;

  useEffect(() => {
    rememberShortlistName(product.id, product.name);
  }, [product.id, product.name]);

  if (large) {
    return (
      <button
        type="button"
        className={`sf-button sf-button-secondary sd-cta-large sd-compare-btn${active ? " active" : ""}`}
        disabled={disabled}
        aria-pressed={active}
        onClick={() => toggle(product.id, product.name)}
      >
        {active ? "✓ Comparing" : "+ Compare Plan"}
      </button>
    );
  }
  return (
    <button
      type="button"
      className={`sf-button sf-button-secondary sd-compare-btn sd-compare-pill${active ? " active" : ""}`}
      disabled={disabled}
      aria-pressed={active}
      aria-label={`Compare ${planFullName(product.provider_name, product.name)}`}
      onClick={() => toggle(product.id, product.name)}
    >
      {active ? "✓ Comparing" : "+ Compare"}
    </button>
  );
}

export function bandwidthFact(p: DirectoryProduct) {
  return p.facts.find((f) => /transfer|bandwidth/i.test(f.label))?.value ?? null;
}

function controlPanelShort(p: DirectoryProduct): string | null {
  const val = p.facts.find((f) => /control panel/i.test(f.label))?.value;
  if (!val || /optional|extra/i.test(val)) return null;
  if (/cpanel\s*solo/i.test(val)) return "cPanel Solo";
  if (/cpanel/i.test(val)) return "cPanel Included";
  return null;
}

function specBoxes(p: DirectoryProduct): { icon: ComponentType<{ size?: number }>; label: string }[] {
  const bandwidth = bandwidthFact(p);
  const management =
    p.management && p.management !== "unknown"
      ? p.management === "self_managed"
        ? "Self-managed"
        : "Managed"
      : null;

  if (p.category === "gpu") {
    return [
      { icon: Zap, label: p.gpu_model ? `${p.gpu_count ?? 1} × ${p.gpu_model}` : "GPU compute" },
      { icon: Zap, label: p.vram_gb ? `${p.vram_gb} GB VRAM` : "Dedicated VRAM" },
      { icon: MemoryStick, label: p.ram_gb ? `${p.ram_gb} GB RAM` : "System RAM" },
      {
        icon: HardDrive,
        label: p.storage_gb
          ? `${p.storage_gb} GB ${p.storage_type === "unknown" ? "" : p.storage_type.toUpperCase()}`.trim()
          : management || "Cloud disk",
      },
    ];
  }

  const bwShort = shortValue(bandwidth);
  const isUnmetered = bandwidth && /unmetered|unlimited/i.test(bandwidth);
  const fourthLabel = bwShort
    ? `${bwShort} Bandwidth`
    : isUnmetered
      ? "Unmetered BW"
      : controlPanelShort(p) || management || "Dedicated specs";

  return [
    { icon: Cpu, label: p.vcpu || isBareMetal(p.facts) ? cpuCountLabel(p.vcpu, p.facts) : "Flexible CPU" },
    { icon: MemoryStick, label: p.ram_gb ? `${p.ram_gb} GB RAM` : "Scalable RAM" },
    {
      icon: HardDrive,
      label: p.storage_gb
        ? `${p.storage_gb} GB ${p.storage_type === "unknown" ? "" : p.storage_type.toUpperCase()}`.trim()
        : "SSD Storage",
    },
    { icon: Gauge, label: fourthLabel },
  ];
}

export default function DirectoryCards({
  products,
  view = "grid",
}: {
  products: DirectoryProduct[];
  view?: "grid" | "list";
}) {
  if (view === "list") {
    return (
      <div className="sd-table-wrap">
        <table className="sd-plan-table">
          <thead>
            <tr>
              <th>Plan</th>
              <th>Type</th>
              <th>Specifications</th>
              <th>Price</th>
              <th>Compare</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const specs = specBoxes(p)
                .map((s) => s.label)
                .join(" · ");
              return (
                <tr key={p.id}>
                  <td>
                    <div className="sd-table-plan">
                      {p.logo_url && (
                        <SafeImage src={p.logo_url} alt={`${p.provider_name} logo`} width={28} height={28} />
                      )}
                      <div>
                        <Link href={p.path} className="sd-table-plan-name">
                          {p.name}
                        </Link>
                        <Link href={`/servers/providers/${p.provider_slug}`} className="sd-table-provider">
                          {p.provider_name}
                        </Link>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="sd-pill-muted">{specificPlanBadge(p.category, p.management, p.facts)}</span>
                  </td>
                  <td className="sd-table-specs">{specs}</td>
                  <td>
                    <ProductPrice product={p} />
                  </td>
                  <td>
                    <ProductCompare product={p} />
                  </td>
                  <td className="sd-table-action">
                    <Link href={p.path} className="sf-button sf-button-primary">
                      View →
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="sd-grid">
      {products.map((p) => (
        <article key={p.id} className="sd-card">
          <div className="sd-card-provider">
            {p.logo_url && (
              <SafeImage src={p.logo_url} alt={`${p.provider_name} logo`} width={36} height={36} />
            )}
            <Link href={`/servers/providers/${p.provider_slug}`}>{p.provider_name}</Link>
            <span>{specificPlanBadge(p.category, p.management, p.facts)}</span>
          </div>
          <h3>
            <Link href={p.path}>{p.name}</Link>
          </h3>
          <div className="sd-card-specs">
            {specBoxes(p).map((s, i) => (
              <div key={i}>
                <s.icon size={14} />
                <span>{s.label}</span>
              </div>
            ))}
          </div>
          {p.best_for[0] && (
            <p className="sd-card-bestfor">
              <strong>Best for:</strong> {p.best_for[0]}
            </p>
          )}
          <div className="sd-card-footer">
            <ProductPrice product={p} />
            <div className="sd-card-actions">
              <Link href={p.path} className="sf-button sf-button-primary">
                View details →
              </Link>
              <ProductCompare product={p} />
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
