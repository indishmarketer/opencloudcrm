"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const key = "server-product-shortlist";
const namesKey = "server-product-shortlist-names";
const event = "server-shortlist-change";
const empty = () => "[]";
const emptyObj = () => "{}";

function snapshot() {
  try {
    return sessionStorage.getItem(key) || "[]";
  } catch {
    return "[]";
  }
}

function namesSnapshot() {
  try {
    return sessionStorage.getItem(namesKey) || "{}";
  } catch {
    return "{}";
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(event, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(event, callback);
    window.removeEventListener("storage", callback);
  };
}

export function rememberShortlistName(id: number, name: string) {
  try {
    const raw = sessionStorage.getItem(namesKey) || "{}";
    const parsed = JSON.parse(raw) as Record<string, string>;
    if (parsed[String(id)] === name) return;
    parsed[String(id)] = name;
    sessionStorage.setItem(namesKey, JSON.stringify(parsed));
    window.dispatchEvent(new Event(event));
  } catch {
    /* Storage unavailable */
  }
}

export function useServerShortlist() {
  const raw = useSyncExternalStore(subscribe, snapshot, empty);
  const rawNames = useSyncExternalStore(subscribe, namesSnapshot, emptyObj);

  const ids = useMemo<number[]>(() => {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed)
        ? [...new Set(parsed.filter((n): n is number => Number.isInteger(n) && n > 0))].slice(0, 4)
        : [];
    } catch {
      return [];
    }
  }, [raw]);

  const names = useMemo<Record<string, string>>(() => {
    try {
      const parsed: unknown = JSON.parse(rawNames);
      return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
    } catch {
      return {};
    }
  }, [rawNames]);

  function write(next: number[]) {
    try {
      sessionStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(event));
    } catch {
      /* Browsing remains available when storage is blocked. */
    }
  }

  return {
    ids,
    names,
    toggle: (id: number, label?: string) => {
      if (label) rememberShortlistName(id, label);
      write(ids.includes(id) ? ids.filter((n) => n !== id) : ids.length < 4 ? [...ids, id] : ids);
    },
    clear: () => write([]),
  };
}

export default function ServerShortlist() {
  const { ids, names, clear } = useServerShortlist();
  const path = usePathname();
  if (!ids.length || path.startsWith("/servers/compare")) return null;

  const pickedNames = ids.map((id) => names[String(id)]).filter(Boolean);
  const summaryText =
    pickedNames.length >= 2
      ? `${ids.length} selected: ${pickedNames.join(" vs ")}`
      : pickedNames.length === 1
        ? `1 selected: ${pickedNames[0]} (pick 1 more to compare)`
        : `${ids.length} ${ids.length === 1 ? "plan" : "plans"} selected`;

  return (
    <aside className="sd-compare-tray" aria-label="Product comparison shortlist">
      <div className="sd-compare-tray-info">
        <strong>{summaryText}</strong>
        <span>Compare up to 4 server plans side by side.</span>
      </div>
      <div className="sd-compare-tray-actions">
        <button type="button" className="sf-text-link" onClick={clear}>
          Clear
        </button>
        <Link className="sf-button sf-button-primary" href={`/servers/compare?products=${ids.join(",")}`}>
          Compare Side-by-Side →
        </Link>
      </div>
    </aside>
  );
}
