"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import GlobalSearch from "./GlobalSearch";
import MobileSearch from "./MobileSearch";
import NotificationBell from "./NotificationBell";
import NavItemIcon from "./NavItemIcon";
import type { ChromeLink, HeaderItem } from "@/lib/siteChromeShape";

type TeaserItem = { slug: string; title: string };


type MobileSection = string;

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6" strokeLinecap="round" />
    </svg>
  );
}

/** The header CTA on phones. At full width the "Get in touch" pill sat
 * almost against the wordmark on a narrow screen, so below md the same
 * link becomes a round button the size of the menu toggle beside it. The
 * label still travels with it as aria-label, so it reads the same to a
 * screen reader and the destination is unchanged. */
function MessageIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
      <path d="M20 14.5a2.5 2.5 0 0 1-2.5 2.5H9l-4 3.5V7.5A2.5 2.5 0 0 1 7.5 5h10A2.5 2.5 0 0 1 20 7.5Z" strokeLinejoin="round" />
      <path d="M9 10.5h6M9 13.5h3.5" strokeLinecap="round" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MegaMenuItem({
  href,
  label,
  desc,
  onSelect,
}: {
  href: string;
  label: string;
  desc?: string;
  onSelect?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onSelect}
      className="group/item flex items-start gap-3.5 rounded-xl p-2.5 transition-colors duration-150 hover:bg-accent-soft/65"
    >
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-ink-soft shadow-2xs transition-colors duration-150 group-hover/item:border-accent/40 group-hover/item:bg-accent-soft group-hover/item:text-accent">
        <NavItemIcon href={href} label={label} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-snug text-ink transition-colors group-hover/item:text-accent">
          {label}
        </span>
        {desc && (
          <span className="mt-0.5 block line-clamp-2 text-xs leading-relaxed text-ink-soft">
            {desc}
          </span>
        )}
      </span>
    </Link>
  );
}

function ViewAllLink({ href, label, onClick, className = "" }: { href: string; label: string; onClick?: () => void; className?: string }) {
  return (
    <Link href={href} onClick={onClick} className={`group/arrow flex items-center gap-1 ${className}`}>
      {label}
      <span aria-hidden className="transition-transform group-hover/arrow:translate-x-0.5">
        &rarr;
      </span>
    </Link>
  );
}

/** One column of the 3-column Learn panel: a header link, up to 3 latest
 * items, then a "View all" link. Always shows exactly the 3 most recent
 * items passed in, whatever gets published in the future. */
function LearnColumn({ title, allHref, allLabel, items, itemHref, onSelect }: { title: string; allHref: string; allLabel: string; items: TeaserItem[]; itemHref: (slug: string) => string; onSelect?: () => void }) {
  return (
    <div className="p-2">
      <p className="px-2.5 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">{title}</p>
      <div className="space-y-1">
        {items.map((item) => (
          <MegaMenuItem key={item.slug} href={itemHref(item.slug)} label={item.title} onSelect={onSelect} />
        ))}
      </div>
      <ViewAllLink
        href={allHref}
        label={allLabel}
        onClick={onSelect}
        className="mt-2 rounded-xl border-t border-line px-2.5 py-2.5 pt-3 text-sm font-semibold text-accent underline-offset-2 transition-colors hover:bg-accent-soft/45 hover:underline"
      />
    </div>
  );
}

/** The site header. Menu items, their order, and the header button come
 * from Console -> Pages -> Menu & footer (passed in as `items`). */
export default function NavClient({
  courses,
  categories,
  items,
  ctaLabel,
  ctaHref,
  siteName,
  logoUrl,
  showCourses = true,
}: {
  courses: TeaserItem[];
  categories: TeaserItem[];
  items: HeaderItem[];
  ctaLabel: string;
  ctaHref: string;
  siteName: string;
  logoUrl: string;
  showCourses?: boolean;
}) {
  // The "resources" mega-panel (Courses/Blog/Free resources) only ever
  // appears in the unsaved default chrome (see DEFAULT_SITE_CHROME) --
  // once nav is customized from the console it's a plain dropdown, already
  // filtered by getPublicSiteChrome. This column count still has to react
  // to the toggle directly since Courses here is a hardcoded panel column,
  // not a chrome link.
  const resourceColumnCount = 2 + (showCourses ? 1 : 0);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<number | null>(null);
  const [authMenuOpen, setAuthMenuOpen] = useState(false);
  const authCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [openMobileSections, setOpenMobileSections] = useState<Record<string, boolean>>({});
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const mobileNavRef = useRef<HTMLElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  function cancelClose() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function openMenuImmediate(index: number) {
    cancelClose();
    setAuthMenuOpen(false);
    setMenu(index);
  }

  function scheduleMenuClose() {
    cancelClose();
    closeTimerRef.current = window.setTimeout(() => {
      setMenu(null);
      closeTimerRef.current = null;
    }, 160);
  }

  useEffect(() => {
    return () => cancelClose();
  }, []);

  function closeMobile() {
    setOpen(false);
    setOpenMobileSections({});
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((body) => {
        if (!cancelled) setLoggedIn(!!body.user);
      })
      .catch(() => {
        if (!cancelled) setLoggedIn(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Lock background scroll when mobile drawer is open, and prevent touches outside from scrolling the background
  useEffect(() => {
    if (!open) return;
    const prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleTouchMove(e: TouchEvent) {
      if (mobileNavRef.current && mobileNavRef.current.contains(e.target as Node)) {
        return;
      }
      if (e.cancelable) {
        e.preventDefault();
      }
    }

    document.addEventListener("touchmove", handleTouchMove, { passive: false });

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.removeEventListener("touchmove", handleTouchMove);
    };
  }, [open]);

  // Close mobile drawer on desktop resize
  useEffect(() => {
    function handleResize() {
      if (window.innerWidth >= 768) {
        closeMobile();
      }
    }
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    function handleClick(e: MouseEvent | TouchEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setMenu(null);
        setAuthMenuOpen(false);
        closeMobile();
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMenu(null);
        setAuthMenuOpen(false);
        closeMobile();
      }
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("touchstart", handleClick, { passive: true });
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("touchstart", handleClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function toggle(index: number) {
    cancelClose();
    setMenu((v) => (v === index ? null : index));
  }

  const activeDesktopItem = menu !== null ? items[menu] : null;
  const desktopColumns: { title: string; links: ChromeLink[] }[] =
    activeDesktopItem?.type === "dropdown" ? activeDesktopItem.columns : [];
  const isWideDropdown =
    activeDesktopItem?.type === "dropdown" && activeDesktopItem.columns.length >= 2;

  function toggleMobile(name: MobileSection) {
    setOpenMobileSections((prev) => ({
      ...prev,
      [name]: !prev[name],
    }));
  }

  function isMobileSectionOpen(name: MobileSection) {
    return Boolean(openMobileSections[name]);
  }

  return (
    <header ref={navRef} className="sticky top-0 z-50 border-b border-line bg-paper/90 backdrop-blur">
      <div className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="font-display text-lg font-semibold tracking-tight">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- logo is an arbitrary uploaded URL, no fixed dimensions
            <img src={logoUrl} alt={siteName} className="h-9 w-auto" />
          ) : (
            <span className="text-xl font-bold tracking-tight text-accent">
              {siteName}
            </span>
          )}
        </Link>

        <nav
          className="hidden items-center gap-1 md:flex"
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleMenuClose}
        >
          {items.map((item, i) =>
            item.type === "link" ? (
              <Link
                key={i}
                href={item.href}
                onMouseEnter={() => {
                  cancelClose();
                  setMenu(null);
                }}
                className="rounded-lg px-3.5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-paper-soft hover:text-accent"
              >
                {item.label}
              </Link>
            ) : (
              <div
                key={i}
                className="relative"
                onMouseEnter={() => openMenuImmediate(i)}
              >
                <button
                  type="button"
                  onClick={() => toggle(i)}
                  aria-expanded={menu === i}
                  className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                    menu === i
                      ? "bg-paper-soft text-ink shadow-2xs"
                      : "text-ink hover:bg-paper-soft hover:text-accent"
                  }`}
                >
                  {item.label} <ChevronIcon open={menu === i} />
                </button>
                {/* Narrow single-column dropdowns stay cleanly under their own trigger button; wide multi-column mega-menus render centered below the header bar so they span comfortably like a full desktop mega-menu. */}
                {item.type === "dropdown" && item.columns.length === 1 && menu === i && (
                  <div
                    className={`menu-drop absolute top-full z-30 pt-2 ${
                      i >= items.length - 1 ? "right-0" : "left-0"
                    }`}
                  >
                    <div className="w-80 rounded-2xl border border-line/90 bg-white p-3.5 shadow-[0_24px_60px_-15px_rgba(27,26,23,0.18)]">
                      {item.columns[0].title && (
                        <h3 className="px-2.5 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                          {item.columns[0].title}
                        </h3>
                      )}
                      <div className="space-y-1">
                        {item.columns[0].links.map((l) => (
                          <MegaMenuItem
                            key={`${l.href}-${l.label}`}
                            href={l.href}
                            label={l.label}
                            desc={l.description}
                            onSelect={() => setMenu(null)}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          )}
        </nav>

        {/* Centered wide desktop mega-menu panel for multi-column dropdowns */}
        {isWideDropdown && (
          <div
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleMenuClose}
            className="menu-drop absolute left-1/2 top-full z-30 hidden w-[min(920px,calc(100vw-2rem))] -translate-x-1/2 pt-2 md:block"
          >
            <div
              className="grid gap-6 rounded-2xl border border-line/90 bg-white p-6 shadow-[0_28px_70px_-15px_rgba(27,26,23,0.22)]"
              style={{
                gridTemplateColumns: `repeat(${Math.min(desktopColumns.length, 4)}, minmax(0, 1fr))`,
              }}
            >
              {desktopColumns.map((column, columnIndex) => (
                <div
                  key={`${column.title}-${columnIndex}`}
                  className={`min-w-0 ${columnIndex > 0 ? "border-l border-line/70 pl-6" : ""}`}
                >
                  {column.title && (
                    <h3 className="px-2.5 pb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                      {column.title}
                    </h3>
                  )}
                  <div className="space-y-1">
                    {column.links.map((l) => (
                      <MegaMenuItem
                        key={`${l.href}-${l.label}`}
                        href={l.href}
                        label={l.label}
                        desc={l.description}
                        onSelect={() => setMenu(null)}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Default "resources" mega-menu when DB chrome is unsaved */}
        {menu !== null && items[menu]?.type === "resources" && (
          <div
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleMenuClose}
            className="menu-drop absolute left-1/2 top-full z-30 hidden max-w-[calc(100vw-2rem)] -translate-x-1/2 pt-2 md:block"
            style={{ width: `${resourceColumnCount * 280}px` }}
          >
            <div
              className="grid divide-x divide-line/70 rounded-2xl border border-line/90 bg-white p-5 shadow-[0_28px_70px_-15px_rgba(27,26,23,0.22)]"
              style={{ gridTemplateColumns: `repeat(${resourceColumnCount}, minmax(0, 1fr))` }}
            >
              {showCourses && (
                <LearnColumn
                  title="Courses"
                  allHref="/courses"
                  allLabel="View all courses"
                  items={courses}
                  itemHref={(slug) => `/courses/${slug}`}
                  onSelect={() => setMenu(null)}
                />
              )}
              <LearnColumn
                title="Blog"
                allHref="/blog"
                allLabel="View all posts"
                items={categories}
                itemHref={(slug) => `/blog/category/${slug}`}
                onSelect={() => setMenu(null)}
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <GlobalSearch />
          {loggedIn && <NotificationBell />}
          {loggedIn === true && (
            <Link
              href="/account"
              className="hidden items-center gap-2 rounded-full border border-line px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink/50 hover:bg-paper-soft md:flex"
            >
              <UserIcon />
              Account
            </Link>
          )}
          {loggedIn === false && (
            // Opens on hover like the other menus (click still toggles it for
            // keyboards and touch laptops); a short delay on leave so the
            // pointer can travel from the button into the panel.
            <div
              className="relative hidden md:block"
              onMouseEnter={() => { if (authCloseTimer.current) clearTimeout(authCloseTimer.current); setAuthMenuOpen(true); }}
              onMouseLeave={() => { authCloseTimer.current = setTimeout(() => setAuthMenuOpen(false), 160); }}
            >
              <button
                type="button"
                onClick={() => setAuthMenuOpen((value) => !value)}
                aria-expanded={authMenuOpen}
                className="flex items-center gap-2 rounded-full border border-accent/35 px-4 py-2 text-sm font-semibold text-accent transition-colors hover:border-accent hover:bg-accent-soft"
              >
                <UserIcon />
                Log in
                <ChevronIcon open={authMenuOpen} />
              </button>
              {authMenuOpen && (
                <div className="menu-drop absolute right-0 top-full z-30 pt-2">
                  <div className="w-72 rounded-2xl border border-line/90 bg-white p-3.5 shadow-[0_24px_60px_-15px_rgba(14,27,46,0.18)]">
                    <div className="space-y-1">
                      <MegaMenuItem href="/login" label="Log in" desc="Welcome back to your account" onSelect={() => setAuthMenuOpen(false)} />
                      <MegaMenuItem href="/signup" label="Sign up" desc="Create your free account" onSelect={() => setAuthMenuOpen(false)} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
          {ctaLabel && ctaHref && (
            <>
              {/* Phones: icon only, matching the menu toggle's 36px circle so
                  the two sit as a pair instead of a wide pill crowding the
                  wordmark. Hidden when signed in, exactly as the pill was. */}
              <Link
                href={ctaHref}
                aria-label={ctaLabel}
                title={ctaLabel}
                className={`${loggedIn ? "hidden" : "flex"} h-9 w-9 items-center justify-center rounded-full bg-accent text-accent-on shadow-[0_8px_20px_-10px_var(--accent)] transition-opacity hover:opacity-90 md:hidden`}
              >
                <MessageIcon />
              </Link>
              <Link
                href={ctaHref}
                className="btn-slide hidden rounded-lg bg-accent px-5 py-2 text-sm font-medium text-accent-on shadow-[0_8px_20px_-10px_var(--accent)] md:inline-block"
              >
                {ctaLabel}
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => (open ? closeMobile() : setOpen(true))}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line md:hidden"
          >
            <span className="relative block h-3 w-4">
              <span
                className={`absolute left-0 top-0 h-[1.5px] w-4 bg-ink transition-transform ${open ? "translate-y-[5px] rotate-45" : ""}`}
              />
              <span
                className={`absolute left-0 top-[5px] h-[1.5px] w-4 bg-ink transition-opacity ${open ? "opacity-0" : ""}`}
              />
              <span
                className={`absolute left-0 top-[10px] h-[1.5px] w-4 bg-ink transition-transform ${open ? "-translate-y-[5px] -rotate-45" : ""}`}
              />
            </span>
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <nav
          ref={mobileNavRef}
          aria-label="Mobile navigation"
          className="max-h-[calc(100vh-4.25rem)] max-h-[calc(100dvh-4.25rem)] overflow-y-auto overscroll-contain border-t border-line bg-paper px-6 pt-4 pb-12 md:hidden [-webkit-overflow-scrolling:touch]"
        >
          <MobileSearch onNavigate={closeMobile} />
          <ul className="flex flex-col gap-1">
            {items.map((item, i) => {
              if (item.type === "link") {
                return (
                  <li key={i} className={i > 0 ? "mt-1 border-t border-line pt-1" : ""}>
                    <Link
                      href={item.href}
                      onClick={closeMobile}
                      className="block rounded-lg px-1 py-2.5 text-sm font-medium text-ink"
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              }
              if (item.type === "dropdown") {
                const key = `menu-${i}`;
                const isOpen = isMobileSectionOpen(key);
                return (
                  <li key={i} className={i > 0 ? "mt-1 border-t border-line pt-1" : ""}>
                    <button
                      type="button"
                      onClick={() => toggleMobile(key)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between rounded-lg px-1 py-2.5 text-sm font-medium text-ink"
                    >
                      {item.label}
                      <ChevronIcon open={isOpen} />
                    </button>
                    {isOpen && (
                      <div className="divide-y divide-line pb-1 pl-1">
                        {item.columns.map((column, columnIndex) => (
                          <div key={`${column.title}-${columnIndex}`} className="py-1">
                            {column.title && (
                              <p className="px-1 py-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                                {column.title}
                              </p>
                            )}
                            {column.links.map((l) => (
                              <Link
                                key={`${l.href}-${l.label}`}
                                href={l.href}
                                onClick={closeMobile}
                                className="block px-1 py-2 text-sm text-ink transition-colors hover:text-ink-soft"
                              >
                                {l.label}
                              </Link>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </li>
                );
              }
              return (
                <li key={i} className={i > 0 ? "mt-1 border-t border-line pt-1" : ""}>
                  <p className="px-1 py-2.5 text-sm font-medium text-ink">{item.label}</p>
                  <div className="pl-1">
                    {showCourses && (
                    <>
                    <button
                      type="button"
                      onClick={() => toggleMobile("learn-courses")}
                      aria-expanded={isMobileSectionOpen("learn-courses")}
                      className="flex w-full items-center justify-between rounded-lg px-1 py-2 text-sm text-ink-soft"
                    >
                      Courses
                      <ChevronIcon open={isMobileSectionOpen("learn-courses")} />
                    </button>
                    {isMobileSectionOpen("learn-courses") && (
                      <div className="pb-1 pl-2">
                        <div className="divide-y divide-line">
                          {courses.map((c) => (
                            <Link
                              key={c.slug}
                              href={`/courses/${c.slug}`}
                              onClick={closeMobile}
                              className="block px-1 py-2 text-sm text-ink-soft transition-colors hover:text-ink"
                            >
                              {c.title}
                            </Link>
                          ))}
                        </div>
                        <ViewAllLink
                          href="/courses"
                          label="View all courses"
                          onClick={closeMobile}
                          className="border-t border-line px-1 py-2 pt-3 text-sm font-medium text-ink"
                        />
                      </div>
                    )}
                    </>
                    )}

                    <button
                      type="button"
                      onClick={() => toggleMobile("learn-blog")}
                      aria-expanded={isMobileSectionOpen("learn-blog")}
                      className="flex w-full items-center justify-between rounded-lg px-1 py-2 text-sm text-ink-soft"
                    >
                      Blog
                      <ChevronIcon open={isMobileSectionOpen("learn-blog")} />
                    </button>
                    {isMobileSectionOpen("learn-blog") && (
                      <div className="pb-1 pl-2">
                        <div className="divide-y divide-line">
                          {categories.map((c) => (
                            <Link
                              key={c.slug}
                              href={`/blog/category/${c.slug}`}
                              onClick={closeMobile}
                              className="block px-1 py-2 text-sm text-ink-soft transition-colors hover:text-ink"
                            >
                              {c.title}
                            </Link>
                          ))}
                        </div>
                        <ViewAllLink
                          href="/blog"
                          label="View all posts"
                          onClick={closeMobile}
                          className="border-t border-line px-1 py-2 pt-3 text-sm font-medium text-ink"
                        />
                      </div>
                    )}

                  </div>
                </li>
              );
            })}

            <li className="mt-2 border-t border-line pt-2">
              {loggedIn === true && (
                <Link
                  href="/account"
                  onClick={closeMobile}
                  className="mt-2 flex w-fit items-center gap-2 rounded-full border border-line px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-ink/50 hover:bg-paper-soft"
                >
                  <UserIcon /> Account
                </Link>
              )}
              {loggedIn === false && (
                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() => setAuthMenuOpen((value) => !value)}
                    aria-expanded={authMenuOpen}
                    className="flex w-full items-center justify-between rounded-lg px-1 py-2 text-sm font-medium text-ink"
                  >
                    Log in or sign up <ChevronIcon open={authMenuOpen} />
                  </button>
                  {authMenuOpen && (
                    <div className="ml-1 border-l border-line pl-3">
                      <Link href="/login" onClick={() => { closeMobile(); setAuthMenuOpen(false); }} className="block py-2 text-sm text-ink-soft hover:text-ink">Log in</Link>
                      <Link href="/signup" onClick={() => { closeMobile(); setAuthMenuOpen(false); }} className="block py-2 text-sm text-ink-soft hover:text-ink">Sign up</Link>
                    </div>
                  )}
                </div>
              )}
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
