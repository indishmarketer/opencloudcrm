"use client";

import { useEffect, useState } from "react";
import { Check, Cpu, Globe, Layers, Mail, MessageSquare, PhoneCall, Sparkles, Terminal } from "lucide-react";

type StageId = 0 | 1 | 2;

const STAGES: { id: StageId; code: string; label: string; caption: string }[] = [
  {
    id: 0,
    code: "01",
    label: "Consolidate",
    caption: "Replace fragmented monthly subscriptions with one stack you own",
  },
  {
    id: 1,
    code: "02",
    label: "Build with AI",
    caption: "Describe the feature in plain English and ship it directly",
  },
  {
    id: 2,
    code: "03",
    label: "Run & Own",
    caption: "Every lead, email, page, and payment stays on your server",
  },
];

const REPLACED_TOOLS = [
  { name: "Funnel builder", icon: Layers },
  { name: "CRM seats", icon: Globe },
  { name: "Email tool", icon: Mail },
  { name: "WhatsApp API", icon: MessageSquare },
  { name: "Voice agent", icon: PhoneCall },
  { name: "Support desk", icon: Cpu },
];

const BUILD_STEPS = [
  { title: "Landing section & lead modal", detail: "Responsive layout + verification wired" },
  { title: "Contact record & tagging", detail: "Stored in your own Postgres database" },
  { title: "Automated guide delivery", detail: "Sent via your domain with zero list markup" },
];

const LIVE_EVENTS = [
  { label: "Guide requested", meta: "Verified visitor · Lead saved", time: "Just now", tone: "amber" },
  { label: "Welcome email sent", meta: "Pay-per-use API · $0.0001", time: "2s ago", tone: "emerald" },
  { label: "Course checkout ready", meta: "Direct payment · 0% platform fee", time: "14s ago", tone: "emerald" },
];

const STAGE_DURATION_MS = 4600;

/** Programmatic animated product-marketing showcase for dark heroes without a
 * static photo. Auto-advances through three crisp story beats (like an embedded
 * product GIF/video loop) while letting visitors click any stage directly. */
export default function HeroMarketingVisual() {
  const [stage, setStage] = useState<StageId>(0);
  const [paused, setPaused] = useState(false);
  const [cycleKey, setCycleKey] = useState(0);

  useEffect(() => {
    if (paused) return;
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const timer = window.setInterval(() => {
      setStage((prev) => (((prev + 1) % 3) as StageId));
      setCycleKey((k) => k + 1);
    }, STAGE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [paused]);

  function selectStage(next: StageId) {
    setStage(next);
    setPaused(true);
    setCycleKey((k) => k + 1);
  }

  return (
    <div
      className="hero-animate hero-animate-3 relative mx-auto w-full max-w-[540px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Ambient studio halo behind the showcase card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[36px] bg-[radial-gradient(circle_at_60%_30%,rgba(252,211,77,0.22),transparent_62%),radial-gradient(circle_at_25%_80%,color-mix(in_srgb,var(--accent)_35%,transparent),transparent_65%)] blur-2xl"
      />

      <div className="relative overflow-hidden rounded-[24px] border border-white/15 bg-[#151411]/95 shadow-[0_32px_80px_-24px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-md">
        {/* Top stage selector bar */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Product workflow preview">
            {STAGES.map((item) => {
              const active = stage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => selectStage(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                    active
                      ? "bg-amber-300 text-[#1b1a17] shadow-[0_4px_14px_-4px_rgba(252,211,77,0.65)]"
                      : "text-white/60 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className={`font-mono text-[10px] ${active ? "text-[#1b1a17]/75" : "text-white/40"}`}>
                    {item.code}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </div>
          <span className="hidden items-center gap-1.5 text-[11px] font-medium text-emerald-300/90 sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Live model
          </span>
        </div>

        {/* Auto-advance progress line */}
        <div className="h-[2px] w-full bg-white/5">
          {!paused && (
            <div
              key={`${stage}-${cycleKey}`}
              className="stage-progress-bar h-full w-full bg-gradient-to-r from-amber-300/70 via-amber-300 to-orange-300"
            />
          )}
        </div>

        {/* Stage viewport */}
        <div className="min-h-[310px] p-5 sm:min-h-[325px] sm:p-6">
          {stage === 0 && (
            <div key="stage-0" className="stage-enter flex flex-col justify-between gap-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300/90">
                  Before &rarr; After
                </span>
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-white/65">
                  6 tools &rarr; 1 system
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {REPLACED_TOOLS.map(({ name, icon: Icon }, index) => (
                  <div
                    key={name}
                    style={{ animationDelay: `${index * 60}ms` }}
                    className="stage-enter flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs text-white/70"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-white/45" />
                    <span className="truncate">{name}</span>
                  </div>
                ))}
              </div>

              {/* Animated routing connector */}
              <div className="relative flex items-center justify-center py-0.5" aria-hidden="true">
                <svg viewBox="0 0 360 32" className="h-8 w-full max-w-[340px]" fill="none">
                  <path d="M40 2 C40 16, 180 12, 180 30" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" />
                  <path d="M180 2 L180 30" stroke="rgba(252,211,77,0.4)" strokeWidth="1.5" />
                  <path d="M320 2 C320 16, 180 12, 180 30" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" />
                  <path d="M40 2 C40 16, 180 12, 180 30" stroke="#fcd34d" strokeWidth="1.5" className="stage-flow-line" />
                  <path d="M320 2 C320 16, 180 12, 180 30" stroke="#fcd34d" strokeWidth="1.5" className="stage-flow-line" />
                </svg>
              </div>

              <div className="rounded-2xl border border-amber-300/35 bg-[linear-gradient(135deg,rgba(252,211,77,0.14),rgba(156,95,31,0.12))] p-4 shadow-[0_14px_32px_-16px_rgba(252,211,77,0.45)]">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-sm font-semibold text-white">One System You Own</p>
                    <p className="mt-0.5 text-xs text-white/70">1 VPS · Pay-per-use API keys · Built with AI</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-amber-300/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                    No seat tax
                  </span>
                </div>
              </div>
            </div>
          )}

          {stage === 1 && (
            <div key="stage-1" className="stage-enter flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300/90">
                  <Terminal className="h-3.5 w-3.5" />
                  Plain-English Build
                </span>
                <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  Deployed
                </span>
              </div>

              <div className="rounded-xl border border-white/12 bg-black/45 px-4 py-3 font-mono text-xs leading-relaxed text-white/90">
                <span className="mr-2 text-amber-300">&gt;</span>
                <span>Create a guide signup, save contacts, and email the PDF automatically</span>
                <span className="stage-caret ml-1 inline-block h-3.5 w-1.5 translate-y-0.5 bg-amber-300" />
              </div>

              <div className="space-y-2.5">
                {BUILD_STEPS.map((step, index) => (
                  <div
                    key={step.title}
                    style={{ animationDelay: `${index * 110}ms` }}
                    className="stage-enter flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-emerald-300">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">{step.title}</p>
                        <p className="truncate text-[11px] text-white/55">{step.detail}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] font-mono uppercase tracking-wider text-emerald-300/80">
                      Ready
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {stage === 2 && (
            <div key="stage-2" className="stage-enter flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300/90">
                  <Sparkles className="h-3.5 w-3.5" />
                  Live On Your Server
                </span>
                <span className="text-[11px] text-white/55">100% yours</span>
              </div>

              <div className="space-y-2.5">
                {LIVE_EVENTS.map((ev, index) => (
                  <div
                    key={ev.label}
                    style={{ animationDelay: `${index * 100}ms` }}
                    className="stage-enter flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          ev.tone === "amber" ? "bg-amber-300" : "bg-emerald-400"
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">{ev.label}</p>
                        <p className="truncate text-[11px] text-white/55">{ev.meta}</p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-white/45">{ev.time}</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                {[
                  { k: "Hosting", v: "1 VPS" },
                  { k: "Pricing", v: "Usage-only" },
                  { k: "Lock-in", v: "Zero" },
                ].map((stat) => (
                  <div key={stat.k} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-center">
                    <p className="text-[10px] uppercase tracking-wider text-white/45">{stat.k}</p>
                    <p className="mt-0.5 font-display text-xs font-semibold text-amber-200">{stat.v}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom caption bar */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-white/[0.02] px-5 py-3 text-xs text-white/60">
          <span className="truncate">{STAGES[stage].caption}</span>
          <span className="shrink-0 font-mono text-[11px] text-white/40">{stage + 1}/3</span>
        </div>
      </div>
    </div>
  );
}
