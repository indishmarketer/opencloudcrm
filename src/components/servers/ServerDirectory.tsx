"use client";

import SkyBackdrop from "@/components/SkyBackdrop";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Search, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Turnstile from "@/components/Turnstile";
import DirectoryCards from "@/components/servers/DirectoryCards";
import ServerExtras from "@/components/servers/ServerExtras";
import ProviderCards from "@/components/servers/ProviderCards";
import ServerFilterBar from "@/components/servers/ServerFilterBar";
import type { DirectoryProvider } from "@/lib/servers/directory";
import { CATEGORY_LABELS } from "@/lib/servers/editorial";
import { DIRECTORY_PAGE_SIZE, type DirectoryProduct, type DirectoryQuery, type DirectoryResult } from "@/lib/servers/directorySearch";
import type { ServerFinderContent } from "@/lib/servers/contentSchema";
import { cpuCountLabel } from "@/lib/servers/format";
import { planFullName } from "@/lib/seoTitle";

const SEARCH_EXAMPLES = [
  "Try: 8GB RAM under $10, Managed cPanel, or Hostinger...",
  "cheapest VPS server",
  "managed VPS with 8 GB RAM",
  "Hostinger KVM 2",
  "VPS under $20/month",
  "cloud hosting for n8n automations",
];

const INITIAL_VISIBLE_PLANS = 6;

export default function ServerDirectory({
  initial,
  initialQuery,
  content,
  providers,
}: {
  initial: DirectoryResult;
  initialQuery: DirectoryQuery;
  content: ServerFinderContent;
  providers: DirectoryProvider[];
}) {
  const [data, setData] = useState(initial);
  const [query, setQuery] = useState(initialQuery);
  const [text, setText] = useState(initialQuery.q);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [challenge, setChallenge] = useState<DirectoryQuery | null>(null);
  const [challengeKey, setChallengeKey] = useState(0);
  const [exampleIndex, setExampleIndex] = useState(0);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [expandedPage, setExpandedPage] = useState(false);

  const current = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  useEffect(() => () => current.current?.abort(), []);
  useEffect(() => {
    const id = setInterval(() => setExampleIndex((i) => (i + 1) % SEARCH_EXAMPLES.length), 2800);
    return () => clearInterval(id);
  }, []);

  const run = useCallback(async (next: DirectoryQuery, token = "") => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const turn = ++sequence.current;
    setBusy(true);
    setError("");
    setChallenge(null);
    setQuery(next);
    setText(next.q);
    setExpandedPage(false);
    if (!token) {
      const p = new URLSearchParams();
      if (next.q) p.set("q", next.q);
      if (next.category !== "all") p.set("category", next.category);
      if (next.page > 1) p.set("page", String(next.page));
      window.history.replaceState(null, "", `/servers${p.size ? "?" + p : ""}`);
    }
    try {
      const r = await fetch("/api/servers/directory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: next, token }),
        signal: controller.signal,
        cache: "no-store",
      });
      const b = await r.json();
      if (!r.ok) throw Error(b.error || "Could not search.");
      if (turn !== sequence.current) return;
      setData(b);
      if (b.needsVerification) {
        setChallengeKey((k) => k + 1);
        setChallenge(next);
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Could not search.");
    } finally {
      if (turn === sequence.current) setBusy(false);
    }
  }, []);

  const patch = useCallback((p: Partial<DirectoryQuery>) => void run({ ...query, ...p }), [query, run]);
  const visibleProviders = providers.filter((p) => query.category === "all" || p.categories.includes(query.category));
  const verified = useCallback(
    (token: string) => {
      if (challenge && token && token !== "turnstile-not-configured") void run(challenge, token);
    },
    [challenge, run],
  );
  const goPage = useCallback(
    (page: number) => {
      void run({ ...query, page });
      document.getElementById("server-plans")?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [query, run],
  );

  const totalPages = Math.max(1, Math.ceil(data.total / DIRECTORY_PAGE_SIZE));

  // Type-ahead suggestions
  const [suggest, setSuggest] = useState<DirectoryProduct[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [active, setActive] = useState(-1);
  useEffect(() => {
    const q = text.trim();
    if (!suggestOpen || q.length < 2) return;
    const c = new AbortController();
    const id = setTimeout(() => {
      fetch(`/api/servers/directory?q=${encodeURIComponent(q)}`, { signal: c.signal })
        .then((r) => r.json())
        .then((b) => setSuggest((b.products ?? []).slice(0, 5)))
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(id);
      c.abort();
    };
  }, [text, suggestOpen]);

  const lower = text.trim().toLowerCase();
  const shownSuggest = suggestOpen && text.trim().length >= 2 ? suggest : [];
  type Item = { key: string; label: string; sub?: string; href?: string; q?: string };
  const items: Item[] = [
    ...(lower
      ? providers.filter((p) => p.name.toLowerCase().includes(lower)).slice(0, 3)
      : []
    ).map((p) => ({ key: "p" + p.id, label: p.name, sub: "Provider", href: `/servers/providers/${p.slug}` })),
    ...shownSuggest.map((p) => ({
      key: "s" + p.id,
      label: planFullName(p.provider_name, p.name),
      sub: `${cpuCountLabel(p.vcpu,p.facts)} · ${p.ram_gb ?? "?"} GB RAM`,
      href: p.path,
    })),
    ...(lower
      ? SEARCH_EXAMPLES.slice(1).filter((e) => e.toLowerCase().includes(lower) && e.toLowerCase() !== lower).slice(0, 3)
      : SEARCH_EXAMPLES.slice(1, 5)
    ).map((e) => ({ key: "e" + e, label: e, q: e })),
  ];
  const pick = (it: Item) => {
    setSuggestOpen(false);
    if (it.href) window.location.href = it.href;
    else if (it.q) patch({ q: it.q, page: 1 });
  };

  // Balance provider row into 3 columns cleanly by showing up to 2 or 5 providers + View All card
  const maxProvidersInline = visibleProviders.length <= 2 ? visibleProviders.length : 5;
  const shownProviders = visibleProviders.slice(0, maxProvidersInline);
  const viewAllCard = (
    <Link href="/servers/providers" className="sd-provider-card sd-provider-viewall">
      <strong>View All Providers →</strong>
      <span>Compare hosting companies side by side</span>
    </Link>
  );

  // Progressive disclosure: show 6 cards initially unless expanded
  const shownPlans = expandedPage || data.products.length <= INITIAL_VISIBLE_PLANS
    ? data.products
    : data.products.slice(0, INITIAL_VISIBLE_PLANS);
  const remainingTotal = Math.max(0, data.total - shownPlans.length);

  return (
    <>
      <section className="sf-hero sd-hero sky-panel">
        <SkyBackdrop />
        <h1>{content.hero_title}</h1>
        <p className="sf-intro">{content.hero_description}</p>
        <form
          className="sf-search"
          role="search"
          action="/servers"
          onSubmit={(e) => {
            e.preventDefault();
            setSuggestOpen(false);
            patch({ q: text, page: 1 });
          }}
        >
          <label className="sr-only" htmlFor="directory-search">
            Find a hosting product
          </label>
          <Search size={22} aria-hidden />
          <input
            id="directory-search"
            name="q"
            maxLength={200}
            autoComplete="off"
            role="combobox"
            aria-expanded={suggestOpen && items.length > 0}
            aria-controls="directory-suggest"
            value={text}
            onFocus={() => setSuggestOpen(true)}
            onBlur={() => setTimeout(() => setSuggestOpen(false), 150)}
            onChange={(e) => {
              setText(e.target.value);
              setSuggestOpen(true);
              setActive(-1);
            }}
            onKeyDown={(e) => {
              if (!suggestOpen || !items.length) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActive((a) => (a + 1) % items.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => (a - 1 + items.length) % items.length);
              } else if (e.key === "Enter" && active >= 0) {
                e.preventDefault();
                pick(items[active]);
              } else if (e.key === "Escape") setSuggestOpen(false);
            }}
            placeholder={SEARCH_EXAMPLES[exampleIndex]}
          />
          <button type="submit">Search →</button>
          {suggestOpen && items.length > 0 && (
            <ul id="directory-suggest" className="sd-suggest" role="listbox">
              {items.map((it, i) => (
                <li key={it.key} role="option" aria-selected={i === active}>
                  <button
                    type="button"
                    className={i === active ? "active" : ""}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pick(it);
                    }}
                  >
                    <Search size={14} aria-hidden />
                    <span className="sd-suggest-label">{it.label}</span>
                    {it.sub && <span className="sd-suggest-sub">{it.sub}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </form>
        <nav className="sd-categories" aria-label="Hosting categories">
          <button className={query.category === "all" ? "active" : ""} onClick={() => patch({ q: "", category: "all", page: 1 })}>
            All servers
          </button>
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
            <Link key={key} className={query.category === key ? "active" : ""} href={`/servers/${key}`}>
              {label}
            </Link>
          ))}
        </nav>
      </section>

      {!query.q && (
        <section className="sd-results" aria-label="Hosting providers">
          <div className="sd-results-heading">
            <h2>Explore Providers</h2>
            <Link href="/servers/providers" className="sd-outline-btn">
              View all providers <ArrowRight size={15} />
            </Link>
          </div>
          {visibleProviders.length ? (
            <ProviderCards providers={shownProviders} trailing={viewAllCard} />
          ) : (
            <p className="sf-notice">Providers will appear here when they are published.</p>
          )}
        </section>
      )}

      <ServerFilterBar query={query} providers={providers} onChange={patch} view={view} onViewChange={setView} />

      <section className="sd-results" id="server-plans" aria-label="Server products" aria-busy={busy}>
        <div className="sd-results-heading">
          <h2>
            {query.q ? `Matching Plans (${data.total} results)` : `Explore Server Plans (${data.total} results)`}
          </h2>
          {query.q && (
            <button className="sf-text-link" onClick={() => patch({ q: "", category: "all", page: 1 })}>
              Clear search
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="sf-notice">
            {error}
          </p>
        )}
        {data.notice && <p className="sf-notice">{data.notice}</p>}
        {challenge && (
          <div className="sd-verification sd-verification-quiet">
            <Turnstile key={challengeKey} action="server-search" onToken={verified} />
          </div>
        )}
        {(busy || challenge) && !data.products.length ? (
          <div className="sd-searching" role="status">
            <span className="sd-spinner" aria-hidden />
            <p>Finding the best matches for &quot;{query.q}&quot;...</p>
          </div>
        ) : shownPlans.length ? (
          <DirectoryCards products={shownPlans} view={view} />
        ) : (
          <div className="sd-empty">
            <h3>{query.q ? "No exact matches yet" : "The directory is being prepared"}</h3>
            <p>
              {query.q
                ? "Try a provider, product name, or simpler requirements. We only recommend products listed in our catalog."
                : "Published hosting products will appear here. There is no need to search first."}
            </p>
            {data.suggestions.length > 0 && (
              <>
                <p>Try a new search:</p>
                <div className="sd-suggestions">
                  {data.suggestions.map((s) => (
                    <button key={s} onClick={() => patch({ q: s, page: 1 })}>
                      {s} →
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {!expandedPage && data.products.length > INITIAL_VISIBLE_PLANS && (
          <div className="sd-load-more">
            <button type="button" onClick={() => setExpandedPage(true)}>
              Show More Plans ({remainingTotal} remaining)
            </button>
          </div>
        )}

        {(expandedPage || data.products.length <= INITIAL_VISIBLE_PLANS) && totalPages > 1 && (
          <nav className="sd-pagination" aria-label="Server plan pages">
            <button type="button" disabled={busy || query.page <= 1} onClick={() => goPage(query.page - 1)}>
              <ChevronLeft size={16} /> Prev
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((n) => n === 1 || n === totalPages || Math.abs(n - query.page) <= 1)
              .map((n, i, arr) => (
                <span key={n} className="sd-page-group">
                  {i > 0 && n - arr[i - 1] > 1 && <span className="sd-page-gap">…</span>}
                  <button
                    type="button"
                    disabled={busy}
                    className={n === query.page ? "active" : ""}
                    aria-current={n === query.page ? "page" : undefined}
                    onClick={() => goPage(n)}
                  >
                    {n}
                  </button>
                </span>
              ))}
            <button type="button" disabled={busy || query.page >= totalPages} onClick={() => goPage(query.page + 1)}>
              Next <ChevronRight size={16} />
            </button>
          </nav>
        )}

        <p className="sd-disclosure">
          Our catalog covers listed partners. We may earn a commission through our links. Prices and requirements need checking before purchase. Some searches use AI to interpret your request using published catalog summaries; AI providers may process that request.
        </p>
      </section>
      <ServerExtras content={content} />
    </>
  );
}
