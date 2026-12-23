import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluatePlanHealth,
  comparePlansLowToHigh,
  computeCatalogKpis,
} from "../src/lib/servers/adminHealth.ts";
import {
  buildPlanHardwareStrip,
  findSimilarServerPlans,
  groupProviderPlans,
  specificPlanBadge,
} from "../src/lib/servers/alternatives.ts";
import {
  directoryQuerySchema,
  nativeDirectorySearch,
  productDocumentSchema,
} from "../src/lib/servers/directorySearch.ts";
import { emptyEditorial } from "../src/lib/servers/editorial.ts";

const makePlan = (id, patch = {}) => ({
  id,
  version: 1,
  provider_id: 1,
  provider_name: "Hosting.com",
  name: `Plan ${id}`,
  slug: `plan-${id}`,
  url: null,
  search_keywords: [],
  category: "vps",
  description: "Cloud VPS plan",
  vcpu: 4,
  ram_gb: 8,
  storage_gb: 160,
  storage_type: "nvme",
  architecture: "x86_64",
  cpu_allocation: "dedicated",
  management: "self_managed",
  gpu_model: null,
  gpu_count: null,
  vram_gb: null,
  status: "published",
  offer_count: 0,
  content: {
    ...emptyEditorial(),
    facts: [{ label: "Bandwidth", value: "4 TB Transfer" }],
    manual_price: {
      amount: "9.99",
      currency: "USD",
      period: "month",
      renewal: null,
      upfront: null,
      commitment_months: null,
      terms: "Monthly",
      source_url: "https://example.com/pricing",
      checked_at: new Date().toISOString(),
    },
  },
  ...patch,
});

const makeProduct = (id, patch = {}) =>
  productDocumentSchema.parse({
    id,
    name: `Plan ${id}`,
    slug: `plan-${id}`,
    provider_id: 1,
    provider_name: "Hosting.com",
    provider_slug: "hosting-com",
    logo_url: null,
    category: "vps",
    summary: "VPS plan",
    aliases: [],
    tags: [],
    vcpu: 4,
    ram_gb: 8,
    storage_gb: 160,
    storage_type: "nvme",
    management: "self_managed",
    gpu_model: null,
    gpu_count: null,
    vram_gb: null,
    price: {
      amount: "9.99",
      currency: "USD",
      period: "month",
      renewal: null,
      upfront: null,
      commitment_months: null,
      terms: "",
      source_url: "https://example.com/pricing",
      checked_at: new Date().toISOString(),
    },
    version: 1,
    path: `/servers/plans/hosting-com/plan-${id}`,
    facts: [{ label: "Bandwidth", value: "4 TB" }],
    best_for: [],
    ...patch,
  });

test("evaluatePlanHealth flags Missing BW on VPS plans lacking transfer/bandwidth", () => {
  const managed16 = makePlan(1, {
    name: "Managed cPanel 16GB",
    management: "managed",
    content: {
      ...emptyEditorial(),
      facts: [{ label: "Control panel", value: "cPanel Solo" }],
      manual_price: {
        amount: "70",
        currency: "USD",
        period: "month",
        renewal: "140",
        upfront: null,
        commitment_months: 12,
        terms: "Intro 12-mo rate",
        source_url: "https://example.com/pricing",
        checked_at: new Date().toISOString(),
      },
    },
  });

  const health = evaluatePlanHealth(managed16);
  assert.equal(health.healthy, false);
  assert.deepEqual(health.missingLabels, ["Missing BW"]);

  const kpis = computeCatalogKpis({
    providers: [
      {
        id: 1,
        version: 1,
        name: "Hosting.com",
        slug: "hosting-com",
        url: "https://example.com/aff",
        reference_url: null,
        logo_url: null,
        affiliate_approved: true,
        description: "",
        content: emptyEditorial(),
        status: "published",
        plan_count: 1,
      },
    ],
    plans: [managed16],
    offers: [],
  });
  assert.equal(kpis.activeProviders, 1);
  assert.equal(kpis.publishedPlansCount, 1);
  assert.equal(kpis.incompleteCount, 1);
});

test("buildPlanHardwareStrip produces 4 populated cards with no empty dashes", () => {
  const { items } = buildPlanHardwareStrip({
    category: "vps",
    management: "managed",
    vcpu: 8,
    ram_gb: 16,
    storage_gb: 300,
    storage_type: "nvme",
    gpu_model: null,
    gpu_count: null,
    vram_gb: null,
    content: {
      facts: [
        { label: "Control panel", value: "cPanel Solo (one account)" },
        { label: "Backups", value: "Daily backups" },
      ],
    },
  });

  assert.equal(items.length, 4);
  for (const item of items) {
    assert.ok(item.value && item.value !== "—" && item.value !== "-");
  }
  assert.equal(items[3].label, "Control Panel");
  assert.equal(items[3].value, "cPanel Solo");
  assert.equal(specificPlanBadge("vps", "managed"), "Managed VPS");
  assert.equal(specificPlanBadge("vps", "self_managed"), "Unmanaged VPS");
});

test("physical dedicated plans keep their hardware identity in the cloud category", () => {
  const facts = [
    { label: "Server type", value: "Physical dedicated bare metal; not a VPS" },
    { label: "CPU model", value: "AMD EPYC 4245P" },
  ];
  const { items } = buildPlanHardwareStrip({
    category: "cloud",
    management: "self_managed",
    vcpu: null,
    ram_gb: 32,
    storage_gb: 960,
    storage_type: "nvme",
    gpu_model: null,
    gpu_count: null,
    vram_gb: null,
    content: { facts },
  });

  assert.equal(specificPlanBadge("cloud", "self_managed", facts), "Dedicated Server");
  assert.equal(specificPlanBadge("cloud", "managed", facts), "Managed Bare Metal");
  assert.equal(items[0].value, "AMD EPYC 4245P");
  assert.equal(items[0].label, "CPU");
});

test("findSimilarServerPlans matches closest RAM tier & management over small cheap plans", () => {
  const managed16 = makeProduct(1, {
    name: "Managed cPanel 16GB",
    management: "managed",
    vcpu: 8,
    ram_gb: 16,
    price: { ...makeProduct(1).price, amount: "70" },
  });
  const kvm4 = makeProduct(2, {
    name: "Hostinger KVM 4",
    provider_id: 2,
    provider_name: "Hostinger",
    provider_slug: "hostinger",
    management: "self_managed",
    vcpu: 4,
    ram_gb: 16,
    price: { ...makeProduct(1).price, amount: "12.99" },
  });
  const managed8 = makeProduct(3, {
    name: "Managed cPanel 8GB",
    management: "managed",
    vcpu: 4,
    ram_gb: 8,
    price: { ...makeProduct(1).price, amount: "45" },
  });
  const tiny4 = makeProduct(4, {
    name: "Linux VPS 4GB",
    management: "self_managed",
    vcpu: 2,
    ram_gb: 4,
    price: { ...makeProduct(1).price, amount: "6.99" },
  });

  const picks = findSimilarServerPlans(managed16, [managed16, tiny4, managed8, kvm4], 2);
  assert.deepEqual(
    picks.map((p) => p.name),
    ["Hostinger KVM 4", "Managed cPanel 8GB"],
  );
});

test("nativeDirectorySearch defaults to Price Low -> High and groupProviderPlans preserves order", () => {
  const pExpensive = makeProduct(10, {
    name: "Managed cPanel 32GB",
    management: "managed",
    ram_gb: 32,
    price: { ...makeProduct(1).price, amount: "99" },
  });
  const pMid = makeProduct(11, {
    name: "Linux VPS 4GB",
    management: "self_managed",
    ram_gb: 4,
    price: { ...makeProduct(1).price, amount: "6.99" },
  });
  const pCheap = makeProduct(12, {
    name: "Linux VPS 2GB",
    management: "self_managed",
    ram_gb: 2,
    price: { ...makeProduct(1).price, amount: "3.49" },
  });

  const q = directoryQuerySchema.parse({});
  assert.equal(q.sort, "cost");
  const res = nativeDirectorySearch([pExpensive, pMid, pCheap], q, "1").result;
  assert.deepEqual(
    res.products.map((p) => p.name),
    ["Linux VPS 2GB", "Linux VPS 4GB", "Managed cPanel 32GB"],
  );

  const groups = groupProviderPlans([pExpensive, pMid, pCheap]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].title, "Unmanaged Linux VPS");
  assert.deepEqual(groups[0].plans.map((p) => p.name), ["Linux VPS 2GB", "Linux VPS 4GB"]);

  const sortedAdmin = [makePlan(1, { content: { ...emptyEditorial(), manual_price: { ...makePlan(1).content.manual_price, amount: "70" } } }), makePlan(2, { content: { ...emptyEditorial(), manual_price: { ...makePlan(1).content.manual_price, amount: "3.49" } } })].sort(comparePlansLowToHigh);
  assert.equal(sortedAdmin[0].id, 2);
});
