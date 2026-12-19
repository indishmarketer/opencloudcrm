"use client";

import { useId, useState } from "react";
import BrandSelect from "@/components/BrandSelect";
import type { Facets, FinderFilters } from "@/lib/servers/finder";

export function ServerSelect({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) {
  return <div className="sf-field"><span className="sf-label">{label}</span><BrandSelect ariaLabel={label} value={value} onChange={onChange} options={options} searchable={options.length > 10} /></div>;
}

export function ServerNumber({ label, value, onChange, max = 1000000, min = 0, step = "0.001", hint }: { label: string; value: number | string; onChange: (value: string) => void; max?: number; min?: number; step?: string; hint?: string }) {
  const id = useId();
  const [display, setDisplay] = useState(String(value));
  // Preserve a partially typed decimal or blank input without resetting its
  // selection on focus. External changes still replace a different value.
  const current = Number(display) === Number(value) ? display : value;
  return <label htmlFor={id} className="sf-field"><span className="sf-label">{label}</span><input id={id} className="sf-input" type="number" min={min} max={max} step={step} value={current} onChange={(e) => { setDisplay(e.target.value); onChange(e.target.value); }} />{hint && <span className="sf-help">{hint}</span>}</label>;
}

export function ScenarioControls({ value, onChange, currencies = [], compact = false }: { value: FinderFilters; onChange: (next: FinderFilters) => void; currencies?: string[]; compact?: boolean }) {
  const set = <K extends keyof FinderFilters>(key: K, next: FinderFilters[K]) => onChange({ ...value, [key]: next, page: 1 });
  return <div className={compact ? "sf-scenario sf-scenario-compact" : "sf-scenario"}>
    <ServerNumber label="Billable hours / month" value={value.hours} min={1} max={744} step="1" onChange={(v) => set("hours", Number(v))} hint="For hourly compute; fixed monthly plans keep their full charge." />
    <ServerNumber label="Extra storage (GB-month)" value={value.extraStorageGb} max={100000} onChange={(v) => set("extraStorageGb", Number(v))} hint="Beyond storage included in the plan; retained all month." />
    <ServerNumber label="Transfer used (GB / month)" value={value.transferGb} onChange={(v) => set("transferGb", Number(v))} />
    <ServerSelect label="Price currency" value={value.currency} onChange={(v) => set("currency", v)} options={[{ value: "", label: "All · grouped by currency" }, ...[...new Set([...currencies, "USD", "EUR", "INR", value.currency].filter(Boolean))].sort().map((v) => ({ value: v, label: v }))]} />
    <label className="sf-check"><input type="checkbox" checked={value.ipv4} onChange={(e) => set("ipv4", e.target.checked)} /><span>Add IPv4</span></label>
    <label className="sf-check"><input type="checkbox" checked={value.backups} onChange={(e) => set("backups", e.target.checked)} /><span>Add backups</span></label>
  </div>;
}

export function HardwareFilters({ value, onChange, facets }: { value: FinderFilters; onChange: (next: FinderFilters) => void; facets: Facets }) {
  const set = <K extends keyof FinderFilters>(key: K, next: FinderFilters[K]) => onChange({ ...value, [key]: next, page: 1 });
  return <>
    <ServerSelect label="Provider" value={value.provider} onChange={(v) => set("provider", v)} options={[{ value: "", label: "Any listed partner" }, ...facets.providers]} />
    <ServerSelect label="Region" value={value.region} onChange={(v) => set("region", v)} options={[{ value: "", label: "Any location" }, { value: "@europe", label: "Europe · by country" }, ...facets.regions.map((v) => ({ value: v, label: v }))]} />
    <div className="sf-two"><ServerNumber label="Min. vCPU" value={value.minCpu || ""} step="1" max={100000} onChange={(v) => set("minCpu", Number(v))} /><ServerNumber label="Min. RAM (GB)" value={value.minRam || ""} onChange={(v) => set("minRam", Number(v))} /></div>
    <ServerNumber label="Min. included storage (GB)" value={value.minStorage || ""} onChange={(v) => set("minStorage", Number(v))} />
    {value.category !== "vps" && <><div className="sf-two"><ServerNumber label="Min. VRAM / GPU (GB)" value={value.minVram || ""} onChange={(v) => set("minVram", Number(v))} /><ServerNumber label="Min. GPU count" value={value.minGpuCount || ""} max={10000} step="1" onChange={(v) => set("minGpuCount", Number(v))} /></div><ServerSelect label="GPU model" value={value.gpuModel} onChange={(v) => set("gpuModel", v)} options={[{ value: "", label: "Any GPU model" }, ...facets.gpuModels.map((v) => ({ value: v, label: v }))]} /></>}
    <ServerSelect label="Management" value={value.management} onChange={(v) => set("management", v as FinderFilters["management"])} options={[{ value: "any", label: "Any management level" }, { value: "managed", label: "Managed" }, { value: "self_managed", label: "Self-managed" }]} />
    <details className="sf-advanced"><summary>Architecture & storage</summary><div className="sf-filter-stack"><ServerSelect label="CPU architecture" value={value.architecture} onChange={(v) => set("architecture", v as FinderFilters["architecture"])} options={[{ value: "any", label: "Any architecture" }, { value: "x86_64", label: "x86-64" }, { value: "arm64", label: "ARM64" }]} /><ServerSelect label="Storage type" value={value.storageType} onChange={(v) => set("storageType", v as FinderFilters["storageType"])} options={[{ value: "any", label: "Any storage type" }, { value: "nvme", label: "NVMe" }, { value: "ssd", label: "SSD" }, { value: "hdd", label: "HDD" }]} /><ServerSelect label="CPU allocation" value={value.cpuAllocation} onChange={(v) => set("cpuAllocation", v as FinderFilters["cpuAllocation"])} options={[{ value: "any", label: "Any CPU allocation" }, { value: "shared", label: "Shared" }, { value: "dedicated", label: "Dedicated" }]} /></div></details>
    <label className="sf-check"><input type="checkbox" checked={value.allowInterruptible} onChange={(e) => set("allowInterruptible", e.target.checked)} /><span>Include interruptible rentals</span></label>
    <label className="sf-check"><input type="checkbox" checked={value.availableOnly} onChange={(e) => set("availableOnly", e.target.checked)} /><span>Only recently observed available</span></label>
    <label className="sf-check"><input type="checkbox" checked={value.includeStale} onChange={(e) => set("includeStale", e.target.checked)} /><span>Also show stale prices, labeled separately</span></label>
  </>;
}
