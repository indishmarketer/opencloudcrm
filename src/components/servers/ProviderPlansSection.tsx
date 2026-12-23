"use client";

import { useMemo, useState } from "react";
import { LayoutGrid, List } from "lucide-react";
import BrandSelect from "@/components/BrandSelect";
import DirectoryCards from "@/components/servers/DirectoryCards";
import { groupProviderPlans, sortProductsLowToHigh } from "@/lib/servers/alternatives";
import type { DirectoryProduct } from "@/lib/servers/directorySearch";

const SORT_OPTIONS = [
  { value: "cost", label: "Price Low -> High" },
  { value: "match", label: "Best match" },
];

type TabKey = "all" | "unmanaged_vps" | "managed_vps" | "gpu" | "cloud";

export default function ProviderPlansSection({
  products,
  providerName,
}: {
  products: DirectoryProduct[];
  providerName: string;
}) {
  const [tab, setTab] = useState<TabKey>("all");
  const [sort, setSort] = useState<"cost" | "match">("cost");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const counts = useMemo(() => {
    return {
      all: products.length,
      unmanaged_vps: products.filter((p) => p.category === "vps" && p.management !== "managed").length,
      managed_vps: products.filter((p) => p.category === "vps" && p.management === "managed").length,
      gpu: products.filter((p) => p.category === "gpu").length,
      cloud: products.filter((p) => p.category === "cloud").length,
    };
  }, [products]);

  const filtered = useMemo(() => {
    const base = products.filter((p) => {
      if (tab === "unmanaged_vps") return p.category === "vps" && p.management !== "managed";
      if (tab === "managed_vps") return p.category === "vps" && p.management === "managed";
      if (tab === "gpu") return p.category === "gpu";
      if (tab === "cloud") return p.category === "cloud";
      return true;
    });
    return sort === "cost" ? sortProductsLowToHigh(base) : base;
  }, [products, tab, sort]);

  const groups = useMemo(() => groupProviderPlans(filtered), [filtered]);
  const useGroupedDisclosure = view === "grid" && tab === "all" && products.length > 6 && groups.length > 1;

  if (!products.length) {
    return <p className="sf-notice">Products will appear here when they are published.</p>;
  }

  return (
    <>
      <div className="sd-provider-plan-controls">
        <nav className="sd-categories" aria-label="Filter provider plans">
          <button type="button" className={tab === "all" ? "active" : ""} onClick={() => setTab("all")}>
            All ({counts.all})
          </button>
          {counts.unmanaged_vps > 0 && (
            <button type="button" className={tab === "unmanaged_vps" ? "active" : ""} onClick={() => setTab("unmanaged_vps")}>
              Unmanaged VPS ({counts.unmanaged_vps})
            </button>
          )}
          {counts.managed_vps > 0 && (
            <button type="button" className={tab === "managed_vps" ? "active" : ""} onClick={() => setTab("managed_vps")}>
              Managed cPanel ({counts.managed_vps})
            </button>
          )}
          {counts.gpu > 0 && (
            <button type="button" className={tab === "gpu" ? "active" : ""} onClick={() => setTab("gpu")}>
              GPU ({counts.gpu})
            </button>
          )}
          {counts.cloud > 0 && (
            <button type="button" className={tab === "cloud" ? "active" : ""} onClick={() => setTab("cloud")}>
              Cloud ({counts.cloud})
            </button>
          )}
        </nav>

        <div className="sd-filter-right ml-auto">
          <label className="sd-filter-sort">
            Sort: <BrandSelect compact value={sort} onChange={(v) => setSort(v as "cost" | "match")} options={SORT_OPTIONS} />
          </label>
          <div className="sd-view-toggle">
            <button type="button" aria-label="Grid view" aria-pressed={view === "grid"} className={view === "grid" ? "active" : ""} onClick={() => setView("grid")}>
              <LayoutGrid size={15} />
            </button>
            <button type="button" aria-label="Table view" aria-pressed={view === "list"} className={view === "list" ? "active" : ""} onClick={() => setView("list")}>
              <List size={15} />
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="sf-notice">{providerName} has no plans in this category yet.</p>
      ) : useGroupedDisclosure ? (
        <div className="space-y-8">
          {groups.map((group) => {
            const expanded = Boolean(expandedGroups[group.key]);
            const visible = expanded || group.plans.length <= 3 ? group.plans : group.plans.slice(0, 3);
            const rest = group.plans.slice(3);
            const restRams = rest.map((p) => p.ram_gb).filter((r): r is number => Boolean(r));
            const expandLabel =
              rest.length === 1
                ? `+ Show ${rest[0].name}${rest[0].price?.amount ? ` ($${rest[0].price.amount}/${rest[0].price.period === "month" ? "mo" : "hr"})` : ""}`
                : restRams.length >= 2
                  ? `Show ${rest.length} larger plans (${Math.min(...restRams)}GB to ${Math.max(...restRams)}GB)`
                  : `Show ${rest.length} more plans`;

            return (
              <section key={group.key} className="sd-product-group">
                <h3>
                  {group.title} ({group.plans.length})
                </h3>
                <DirectoryCards products={visible} view="grid" />
                {rest.length > 0 && !expanded && (
                  <div className="sd-load-more">
                    <button
                      type="button"
                      className="sd-group-toggle"
                      onClick={() => setExpandedGroups((prev) => ({ ...prev, [group.key]: true }))}
                    >
                      {expandLabel} ↓
                    </button>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <DirectoryCards products={filtered} view={view} />
      )}
    </>
  );
}
