import { WORKLOADS, type Facets, type FinderFilters } from "@/lib/servers/finder";

/** A bounded phrase parser. Anything unrecognized stays an ordinary keyword. */
export function parseServerSearch(query: string, facets: Facets): { patch: Partial<FinderFilters>; text: string; notices: string[] } {
  let text = query.trim().slice(0, 200).toLowerCase();
  const patch: Partial<FinderFilters> = {};
  const notices: string[] = [];
  const consume = (pattern: RegExp, action: (match: RegExpMatchArray) => void) => {
    text = text.replace(pattern, (...args) => { action(args.slice(0, -2) as RegExpMatchArray); return " "; });
  };
  consume(/\b(?:cheapest|lowest price)\b/g, () => { patch.sort = "cost"; });
  consume(/\b(?:under|below|up to|max)\s*(usd|eur|inr|\$|€|₹)?\s*(\d+(?:\.\d{1,6})?)\s*(?:\/|per\s*)?(month|mo|hour|hr)?\b/g, (m) => {
    if (!m[1] || !m[3]) { notices.push("Choose a currency and a monthly or hourly basis to apply that budget."); return; }
    patch.currency = ({ "$": "USD", "€": "EUR", "₹": "INR" } as Record<string, string>)[m[1]] ?? m[1].toUpperCase();
    patch.budget = m[2]; patch.budgetBasis = /hour|hr/.test(m[3]) ? "hour" : "month";
  });
  consume(/\b(\d+(?:\.\d+)?)\s*(gb|tb)\s*(vram|ram|storage|disk)\b/g, (m) => {
    const value = Number(m[1]) * (m[2] === "tb" ? 1000 : 1);
    if (m[3] === "vram") { patch.minVram = value; patch.category = "gpu"; }
    else if (m[3] === "ram") patch.minRam = value;
    else patch.minStorage = value;
  });
  consume(/\b(\d+)\s*(?:vcpus?|cores?)\b/g, (m) => { patch.minCpu = Number(m[1]); });
  consume(/\b(\d+)\s*gpus?\b/g, (m) => { patch.minGpuCount = Number(m[1]); patch.category = "gpu"; });
  consume(/\b\d+(?:\.\d+)?\s*(?:gb|tb)\b/g, () => notices.push("Specify RAM, VRAM, or storage after a memory size so we can apply it correctly."));
  for (const model of [...facets.gpuModels].sort((a, b) => b.length - a.length)) {
    if (text.includes(model.toLowerCase())) { patch.gpuModel = model; patch.category = "gpu"; text = text.replace(model.toLowerCase(), " "); break; }
  }
  for (const provider of facets.providers) {
    if (text.includes(provider.label.toLowerCase())) { patch.provider = provider.value; text = text.replace(provider.label.toLowerCase(), " "); break; }
  }
  for (const region of [...facets.regions].sort((a, b) => b.length - a.length)) {
    if (text.includes(region.toLowerCase())) { patch.region = region; text = text.replace(region.toLowerCase(), " "); break; }
  }
  consume(/\beurope\b/g, () => { patch.region = "@europe"; });
  consume(/\b(?:vps|gpu)\b/g, (m) => {
    if (patch.category && patch.category !== m[0]) notices.push("The query contains both VPS and GPU requirements. Choose the category you intend.");
    else patch.category = m[0] as "vps" | "gpu";
  });
  consume(/\bself[ -]managed\b/g, () => { patch.management = "self_managed"; });
  consume(/\bmanaged\b/g, () => { if (!patch.management) patch.management = "managed"; });
  consume(/\bnvme\b/g, () => { patch.storageType = "nvme"; });
  consume(/\barm64\b/g, () => { patch.architecture = "arm64"; });
  consume(/\bx86_64\b/g, () => { patch.architecture = "x86_64"; });
  if (/\bn8n\b/.test(text)) {
    const workload = WORKLOADS.find((w) => w.id === "automation")!;
    patch.category = "vps"; patch.minCpu ??= workload.minCpu; patch.minRam ??= workload.minRam; patch.minStorage ??= workload.minStorage;
    notices.push("Applied editable starting specifications for light n8n use. Workload size and maintenance still need checking."); text = text.replace(/\bn8n\b/, " ");
  }
  if (patch.category === "vps") { patch.minVram = 0; patch.minGpuCount = 0; patch.gpuModel = ""; }
  text = text.replace(/\b(?:i|a|an|the|for|in|with|and|server|servers|hosting|host|please|find|me|best|looking|need|want)\b/g, " ").replace(/\s+/g, " ").trim();
  return { patch, text, notices };
}
