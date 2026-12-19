"use client";

import { useState } from "react";
import ConsoleModal from "@/components/ConsoleModal";
import { WORKLOADS, finderSchema, type Facets, type FinderFilters } from "@/lib/servers/finder";
import { ServerNumber, ServerSelect } from "@/components/servers/ServerControls";

export default function ServerGuide({ filters, facets, onClose, onApply }: { filters: FinderFilters; facets: Facets; onClose: () => void; onApply: (next: FinderFilters, explanation: string) => void }) {
  const [step, setStep] = useState(0);
  const [workload, setWorkload] = useState(WORKLOADS[0].id);
  const [value, setValue] = useState(filters);
  const [error, setError] = useState("");
  const selected = WORKLOADS.find((item) => item.id === workload)!;
  const patch = (next: Partial<FinderFilters>) => setValue((old) => ({ ...old, ...next }));
  function nextStep() {
    const parsed = finderSchema.safeParse(value);
    if (!parsed.success) { setError(parsed.error.issues.map((issue) => issue.message).join(" ")); return; }
    setError("");
    if (step < 2) { setStep(step + 1); return; }
    onApply({ ...parsed.data, category: selected.category, minCpu: selected.minCpu, minRam: selected.minRam, minStorage: selected.minStorage, minVram: selected.category === "gpu" ? value.minVram : 0, minGpuCount: 0, gpuModel: "", provider: "", q: "", page: 1 }, `${selected.title}: these are editable starting requirements, not a capacity or compatibility guarantee.`);
  }
  return <ConsoleModal title="Find a starting point" size="lg" onClose={onClose}><div className="sf-guide mt-5"><p className="sf-eyebrow">Step {step + 1} of 3</p>
    {step === 0 && <><h4>What would you like to run?</h4><p>Choose a starting point. You can edit every requirement afterward.</p><div className="sf-workload-grid">{WORKLOADS.map((item) => <button type="button" key={item.id} aria-pressed={workload === item.id} onClick={() => setWorkload(item.id)} className={workload === item.id ? "sf-workload-active" : ""}><strong>{item.title}</strong><span>{item.description}</span><small>{item.category.toUpperCase()}</small></button>)}</div></>}
    {step === 1 && <><h4>Set your budget and usage</h4><p>A budget is optional. Partial prices cannot be confirmed under budget.</p><div className="sf-two"><label className="sf-field"><span className="sf-label">Budget ceiling</span><input className="sf-input" inputMode="decimal" value={value.budget} onChange={(e) => patch({ budget: e.target.value })} placeholder="Optional" maxLength={20} /></label><ServerSelect label="Budget currency" value={value.currency} onChange={(v) => patch({ currency: v })} options={[{ value: "", label: "Choose currency" }, ...[...new Set(["USD", "EUR", "INR", ...facets.currencies])].map((v) => ({ value: v, label: v }))]} /><ServerSelect label="Budget basis" value={value.budgetBasis} onChange={(v) => patch({ budgetBasis: v as "month" | "hour" })} options={[{ value: "month", label: "Monthly estimate · includes setup" }, { value: "hour", label: "Hourly compute only · extras separate" }]} /><ServerNumber label="Billable hours per month" value={value.hours} min={1} max={744} step="1" onChange={(v) => patch({ hours: Number(v) })} /></div>{selected.category === "gpu" && <ServerNumber label="Minimum VRAM per GPU (GB)" value={value.minVram || ""} onChange={(v) => patch({ minVram: Number(v) })} hint="Leave blank if unknown. Check model, precision, context size, and runtime requirements before renting." />}</>}
    {step === 2 && <><h4>Choose location and support</h4><p>Self-managed servers require operating-system updates, security, and backups. Managed service scope varies by provider.</p><ServerSelect label="Preferred region" value={value.region} onChange={(v) => patch({ region: v })} options={[{ value: "", label: "Any location / I don't know" }, { value: "@europe", label: "Europe" }, ...facets.regions.map((v) => ({ value: v, label: v }))]} /><ServerSelect label="Server management" value={value.management} onChange={(v) => patch({ management: v as FinderFilters["management"] })} options={[{ value: "any", label: "Show both / I don't know yet" }, { value: "managed", label: "I need a managed server" }, { value: "self_managed", label: "I can manage my server" }]} /><label className="sf-check"><input type="checkbox" checked={value.allowInterruptible} onChange={(e) => patch({ allowInterruptible: e.target.checked })} /><span>My job can tolerate interruptions</span></label><div className="sf-guide-summary"><strong>{selected.title}</strong><p>{selected.category === "vps" ? `Editable starting specifications: ${selected.minCpu} vCPU, ${selected.minRam} GB RAM, ${selected.minStorage} GB storage.` : "GPU specifications depend on your chosen model and software. No model-fit guarantee is implied."}</p><p>{value.budget ? `${value.currency || "Choose a currency"} ${value.budget} / ${value.budgetBasis}` : "No budget limit"} · {value.hours} billable hours per month.</p></div></>}
    {error && <p role="alert" className="sf-notice">{error}</p>}
    <div className="sf-guide-actions"><button type="button" onClick={() => step ? setStep(step - 1) : onClose()} className="sf-button sf-button-light">{step ? "Back" : "Cancel"}</button><button type="button" onClick={nextStep} className="sf-button sf-button-primary">{step < 2 ? "Continue" : "Show matching servers"}</button></div>
  </div></ConsoleModal>;
}
