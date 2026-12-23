import type { DirectoryProduct } from "@/lib/servers/directorySearch";
import { CATEGORY_LABELS, type Editorial } from "@/lib/servers/editorial";
import { cpuCountLabel, isBareMetal, shortValue } from "@/lib/servers/format";

export type HardwareStripItem = {
  label: string;
  value: string;
  caption?: string;
};

/** Returns a specific badge label such as "Managed VPS" or "Unmanaged VPS" instead of only generic "VPS". */
export function specificPlanBadge(
  category: string,
  management: string,
  facts: { label: string; value: string }[] = [],
): string {
  if (category === "gpu") return "GPU Server";
  if (isBareMetal(facts)) return management === "managed" ? "Managed Bare Metal" : "Dedicated Server";
  if (category === "cloud") return management === "managed" ? "Managed Cloud" : "Cloud Server";
  if (management === "managed") return "Managed VPS";
  if (management === "self_managed") return "Unmanaged VPS";
  return CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS] || "VPS";
}

function cleanFactText(raw?: string): string {
  return (raw || "").replace(/\s*\badvertised\b/gi, "").trim();
}

function shortCaption(raw: string | undefined, max = 24): string | undefined {
  const s = cleanFactText(raw).split(/[;(]/)[0].trim();
  if (!s) return undefined;
  return s.length <= max ? s : undefined;
}

/** Builds up to 4 populated, uniform-length hardware cards with zero blank dashes or prose overflow. */
export function buildPlanHardwareStrip(plan: {
  category: string;
  management: string;
  vcpu: number | null;
  ram_gb: number | null;
  storage_gb: number | null;
  storage_type: string;
  gpu_model: string | null;
  gpu_count: number | null;
  vram_gb: number | null;
  content: Pick<Editorial, "facts">;
}): { items: HardwareStripItem[]; usedFacts: Set<{ label: string; value: string }> } {
  const facts = Array.isArray(plan.content?.facts) ? plan.content.facts : [];
  const findFact = (re: RegExp) => facts.find((f) => re.test(f.label) && Boolean(f.value?.trim()));

  const cpuFamilyFact = findFact(/cpu family|cpu model|processor/i);
  const bandwidthFact = findFact(/transfer|bandwidth/i);
  const networkPortFact = findFact(/network port/i);
  const controlPanelFact = findFact(/control panel/i);
  const ipFact = findFact(/dedicated ip|ipv4/i);
  const virtualizationFact = findFact(/virtuali[sz]ation/i);

  const usedFacts = new Set<{ label: string; value: string }>();
  if (cpuFamilyFact) usedFacts.add(cpuFamilyFact);

  const items: HardwareStripItem[] = [];

  if (plan.vcpu || isBareMetal(facts)) {
    items.push({
      label: isBareMetal(facts) ? "CPU" : "vCPU",
      value: cpuCountLabel(plan.vcpu, facts),
      caption: shortCaption(cpuFamilyFact?.value) || (isBareMetal(facts) ? "Physical CPU cores" : "Compute cores"),
    });
  }
  if (plan.ram_gb) {
    items.push({
      label: "RAM",
      value: `${plan.ram_gb} GB RAM`,
      caption: "System memory",
    });
  }
  if (plan.storage_gb) {
    const st = plan.storage_type && plan.storage_type !== "unknown" ? ` ${plan.storage_type.toUpperCase()}` : "";
    items.push({
      label: "Storage",
      value: `${plan.storage_gb} GB${st}`,
      caption: st ? "Dedicated disk" : "Cloud storage",
    });
  }

  if (plan.category === "gpu") {
    if (plan.gpu_model) {
      items.push({
        label: "GPU",
        value: `${plan.gpu_count ?? 1} x ${plan.gpu_model}`,
        caption: plan.vram_gb ? `${plan.vram_gb} GB VRAM` : "Dedicated GPU",
      });
    } else if (plan.vram_gb) {
      items.push({ label: "VRAM per GPU", value: `${plan.vram_gb} GB VRAM`, caption: "Dedicated VRAM" });
    }
  } else {
    const bwShort = bandwidthFact ? shortValue(bandwidthFact.value) : null;
    const isUnmetered = bandwidthFact && /unmetered|unlimited/i.test(bandwidthFact.value);
    if (bandwidthFact && (bwShort || isUnmetered)) {
      usedFacts.add(bandwidthFact);
      if (networkPortFact && shortCaption(networkPortFact.value)) usedFacts.add(networkPortFact);
      items.push({
        label: "Bandwidth",
        value: bwShort ? `${bwShort} Transfer` : "Unmetered BW",
        caption: shortCaption(networkPortFact?.value) || "Monthly bandwidth",
      });
    }
  }

  // Uniform 4th-card fallbacks (concise 1-2 word values, keeping full prose in Technical Specs table).
  const hasIncludedPanel =
    controlPanelFact &&
    /cpanel|plesk/i.test(controlPanelFact.value) &&
    !/optional|extra/i.test(controlPanelFact.value);

  const fallbacks: { cond: boolean; fact?: { label: string; value: string }; card: HardwareStripItem }[] = [
    {
      cond: Boolean(hasIncludedPanel),
      card: {
        label: "Control Panel",
        value: /cpanel\s*solo/i.test(controlPanelFact?.value ?? "")
          ? "cPanel Solo"
          : /cpanel/i.test(controlPanelFact?.value ?? "")
            ? "cPanel Included"
            : "Control Panel",
        caption: "Managed panel",
      },
    },
    {
      cond: plan.management !== "unknown",
      card: {
        label: "Management",
        value: plan.management === "managed" ? "Managed" : "Self-Managed",
        caption: plan.management === "managed" ? "Support included" : "Full root SSH",
      },
    },
    {
      cond: Boolean(ipFact && shortCaption(ipFact.value)),
      fact: ipFact,
      card: {
        label: "Dedicated IP",
        value: shortCaption(ipFact?.value) || "Included",
        caption: "Network address",
      },
    },
    {
      cond: Boolean(virtualizationFact && shortCaption(virtualizationFact.value)),
      fact: virtualizationFact,
      card: {
        label: "Virtualization",
        value: shortCaption(virtualizationFact?.value) || "KVM",
        caption: "Hypervisor",
      },
    },
    {
      cond: true,
      card: {
        label: "Bandwidth",
        value: "Not listed",
        caption: "Confirm with host",
      },
    },
  ];

  for (const fb of fallbacks) {
    if (items.length >= 4) break;
    if (!fb.cond) continue;
    if (fb.fact && usedFacts.has(fb.fact)) continue;
    if (items.some((it) => it.label === fb.card.label)) continue;
    if (fb.fact) usedFacts.add(fb.fact);
    items.push(fb.card);
  }

  return { items: items.slice(0, 4), usedFacts };
}

/** Weighted similarity matcher for Similar Alternatives on /servers/plans/[provider]/[plan]. */
export function findSimilarServerPlans(
  current: {
    id: number;
    category: string;
    management: string;
    provider_id: number;
    ram_gb: number | null;
    vcpu: number | null;
    price?: { amount: string | null } | null;
  },
  allProducts: DirectoryProduct[],
  limit = 3,
): DirectoryProduct[] {
  const candidates = allProducts.filter((p) => p.id !== current.id);
  const currentPrice = current.price?.amount != null ? Number(current.price.amount) : null;

  const scored = candidates.map((cand) => {
    let score = 0;
    if (cand.category === current.category) score += 1000;

    if (current.ram_gb && cand.ram_gb) {
      const ramDist = Math.abs(Math.log2(cand.ram_gb) - Math.log2(current.ram_gb));
      score -= ramDist * 140;
      if (cand.ram_gb === current.ram_gb) score += 90;
    } else if (current.vcpu && cand.vcpu) {
      score -= Math.abs(cand.vcpu - current.vcpu) * 15;
    }

    if (cand.management === current.management) score += 85;
    else if (current.ram_gb && cand.ram_gb === current.ram_gb) score += 45;

    if (cand.provider_id !== current.provider_id) score += 35;

    const candPrice = cand.price?.amount != null ? Number(cand.price.amount) : null;
    if (currentPrice && candPrice && currentPrice > 0 && candPrice > 0) {
      score -= Math.abs(Math.log(candPrice) - Math.log(currentPrice)) * 18;
    }

    return { cand, score };
  });

  scored.sort((a, b) => b.score - a.score || a.cand.id - b.cand.id);
  return scored.slice(0, limit).map((s) => s.cand);
}

export function sortProductsLowToHigh(products: DirectoryProduct[]): DirectoryProduct[] {
  return [...products].sort((a, b) => {
    const ap = a.price?.amount != null ? Number(a.price.amount) : null;
    const bp = b.price?.amount != null ? Number(b.price.amount) : null;
    if (ap !== null && bp !== null && ap !== bp) return ap - bp;
    if (ap !== null && bp === null) return -1;
    if (ap === null && bp !== null) return 1;
    return (a.ram_gb ?? 99999) - (b.ram_gb ?? 99999) || a.id - b.id;
  });
}

export type PlanGroup = {
  key: string;
  title: string;
  plans: DirectoryProduct[];
};

/** Groups provider plans cleanly by category/management, each sorted Price Low -> High. */
export function groupProviderPlans(products: DirectoryProduct[]): PlanGroup[] {
  const sorted = sortProductsLowToHigh(products);
  const groups: PlanGroup[] = [
    {
      key: "unmanaged_vps",
      title: "Unmanaged Linux VPS",
      plans: sorted.filter((p) => p.category === "vps" && p.management !== "managed"),
    },
    {
      key: "managed_vps",
      title: sorted.some(
        (p) =>
          p.category === "vps" &&
          p.management === "managed" &&
          /cpanel/i.test(`${p.name} ${p.facts.map((f) => f.value).join(" ")}`),
      )
        ? "Managed cPanel VPS"
        : "Managed VPS",
      plans: sorted.filter((p) => p.category === "vps" && p.management === "managed"),
    },
    {
      key: "gpu",
      title: "GPU Servers",
      plans: sorted.filter((p) => p.category === "gpu"),
    },
    {
      key: "cloud",
      title: "Cloud & Dedicated",
      plans: sorted.filter((p) => p.category === "cloud"),
    },
  ];
  return groups.filter((g) => g.plans.length > 0);
}
