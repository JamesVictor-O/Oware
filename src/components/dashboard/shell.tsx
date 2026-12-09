"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  use,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from "motion/react";
import { CoingeckoAttribution } from "@/components/brand/attribution";
import { AppIcon } from "@/components/brand/logo";
import { ease, press } from "@/components/motion";
import { formatMoney, getCurrency } from "@/lib/currencies";
import { usePrivy } from "@privy-io/react-auth";
import type { Profile } from "@/lib/profile";
import { useProfile } from "./app-gate";
import { useActivity, usePortfolio, type ActivityResponse, type Portfolio } from "./data";
import { Icon, type IconName } from "./icons";

/* ---------- Shared state: live data, display currency and hidden amounts ---------- */

type Dash = {
  cur: string;
  setCur: (c: string) => void;
  hidden: boolean;
  setHidden: (h: boolean | ((h: boolean) => boolean)) => void;
  /** False until live rates arrive: show placeholders instead of numbers */
  ready: boolean;
  /** USD → display currency, as a number (live CoinGecko rate) */
  local: (usd: number) => number;
  /** USD → formatted display amount, masked when hidden */
  money: (usd: number) => string;
  /** USD → short display amount for tight spaces, e.g. ₦1.24M */
  short: (usd: number) => string;
  profile: Profile | null;
  portfolio: Portfolio | null;
  portfolioError: string | null;
  activity: ActivityResponse | null;
  refresh: () => void;
};

const DashContext = createContext<Dash | null>(null);

export function useDash() {
  const ctx = use(DashContext);
  if (!ctx) throw new Error("useDash must be used inside <DashboardShell>");
  return ctx;
}

/** Display name from the sign-in account: Google name, else the link handle. */
export function useDisplayName() {
  const { user } = usePrivy();
  const { profile } = useProfile();
  const name = user?.google?.name || profile?.handle || "there";
  const parts = name.split(/[\s-]+/).filter(Boolean);
  const initials = (parts.length > 1 ? parts[0][0] + parts.at(-1)![0] : name.slice(0, 2)).toUpperCase();
  return { name, first: parts[0] ?? name, initials };
}

/* ---------- Shell ---------- */

const TABS: { label: string; href: string; icon: IconName }[] = [
  { label: "Overview", href: "/app", icon: "home" },
  { label: "Pits", href: "/app/pits", icon: "pits" },
  { label: "Links", href: "/app/links", icon: "link" },
  { label: "Received", href: "/app/received", icon: "coins" },
  { label: "Activity", href: "/app/activity", icon: "receipt" },
  { label: "Cash out", href: "/app/cash-out", icon: "out" },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const { profile } = useProfile();
  const [picked, setCur] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const cur = picked ?? profile?.home_currency ?? "ngn";
  const portfolio = usePortfolio(!!profile);
  const activity = useActivity(!!profile);
  const { refresh: refreshPortfolio } = portfolio;
  const { refresh: refreshActivity } = activity;

  const value = useMemo<Dash>(() => {
    const rate = portfolio.data?.fx[cur]?.perUsd ?? null;
    const ready = rate !== null;
    const local = (usd: number) => usd * (rate ?? 0);
    return {
      cur,
      setCur,
      hidden,
      setHidden,
      ready,
      local,
      short: (usd) => {
        if (hidden) return "•••";
        if (!ready) return "—";
        const sym = getCurrency(cur)?.symbol ?? "";
        const n = new Intl.NumberFormat("en-US", {
          notation: "compact",
          maximumFractionDigits: 2,
        }).format(local(usd));
        return `${sym}${n}`;
      },
      money: (usd) => (hidden ? "••••••" : ready ? formatMoney(Math.round(local(usd)), cur) : "—"),
      profile,
      portfolio: portfolio.data,
      portfolioError: portfolio.error,
      activity: activity.data,
      refresh: () => {
        refreshPortfolio();
        refreshActivity();
      },
    };
  }, [cur, hidden, profile, portfolio.data, portfolio.error, activity.data, refreshPortfolio, refreshActivity]);

  return (
    <DashContext value={value}>
      <div className="font-dash min-h-screen overflow-x-clip bg-page text-soil">
        <div className="mx-auto flex max-w-[90rem] flex-col gap-6 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
          <TopBar />
          {portfolio.error && !portfolio.data && (
            <p role="alert" className="rounded-2xl bg-gold/15 px-4 py-3 text-sm">
              We couldn&apos;t load live prices: {portfolio.error}{" "}
              <button onClick={value.refresh} className="font-medium underline underline-offset-4">
                Try again
              </button>
            </p>
          )}
          {children}
          <footer className="flex justify-end pb-2">
            <CoingeckoAttribution />
          </footer>
        </div>
      </div>
    </DashContext>
  );
}

function TopBar() {
  const path = usePathname();
  // Show a divider once content starts sliding under the bar
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 8));
  const [open, setOpen] = useState(false);
  const { name, first, initials } = useDisplayName();
  const onSettings = path.startsWith("/app/settings");
  const isActive = (href: string) =>
    href === "/app" ? path === "/app" : path.startsWith(href);

  // While the menu is open: Escape closes it and the page behind doesn't scroll
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header
      className={`sticky top-0 z-40 -mx-4 -mt-5 bg-page/85 px-4 py-3 backdrop-blur-md transition-[border-color,box-shadow] duration-300 sm:-mx-6 sm:px-6 sm:py-4 lg:-mx-8 lg:-mt-6 lg:px-8 ${
        scrolled || open
          ? "border-b border-soil/[0.06] shadow-[0_8px_24px_-18px_rgba(16,22,15,0.35)]"
          : "border-b border-transparent"
      }`}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:gap-4 xl:grid-cols-[1fr_auto_1fr]">
        <Link
          href="/app"
          aria-label="Oware home"
          onClick={() => setOpen(false)}
          className="flex min-w-0 items-center gap-2.5 sm:gap-3.5"
        >
          <AppIcon size={44} />
          <p className="truncate text-xl tracking-[-0.01em] sm:text-[1.75rem]">
            Hello, {first}
          </p>
        </Link>

        {/* Wide screens: inline tabs with a sliding lime pill */}
        <nav
          aria-label="Dashboard"
          className="hidden items-center gap-1 xl:flex"
        >
          {TABS.map((t) => {
            const active = isActive(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`relative shrink-0 rounded-full px-4.5 py-2.5 text-[15px] transition-colors ${
                  active ? "text-soil" : "text-soil/50 hover:text-soil"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="tab-pill"
                    className="absolute inset-0 rounded-full bg-lime"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative">{t.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 justify-self-end sm:gap-2.5">
          <motion.button
            {...press}
            aria-label="Search"
            className="hidden size-12 place-items-center rounded-full bg-white sm:grid"
          >
            <Icon name="search" size={19} />
          </motion.button>
          <motion.div {...press} className="hidden sm:block">
            <Link
              href="/app/settings"
              aria-label="Your profile and settings"
              aria-current={onSettings ? "page" : undefined}
              className={`grid size-12 place-items-center rounded-full bg-board font-medium text-lime ring-offset-2 ring-offset-page transition-shadow ${
                onSettings ? "ring-2 ring-lime" : ""
              }`}
            >
              {initials}
            </Link>
          </motion.div>
          <MenuButton open={open} onClick={() => setOpen((o) => !o)} />
        </div>
      </div>

      {/* Phones and tablets: dropdown menu */}
      <AnimatePresence>
        {open && (
          <>
            <motion.button
              aria-label="Close menu"
              tabIndex={-1}
              onClick={() => setOpen(false)}
              className="fixed inset-0 -z-10 cursor-default bg-soil/25 xl:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            />
            <motion.nav
              id="dash-menu"
              aria-label="Dashboard"
              className="absolute inset-x-4 top-full mt-2 origin-top overflow-hidden rounded-[1.75rem] bg-white p-2 shadow-[0_24px_60px_-24px_rgba(16,22,15,0.45)] sm:inset-x-6 sm:right-6 sm:left-auto sm:w-80 xl:hidden"
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.22, ease }}
            >
              <motion.ul
                initial="hidden"
                animate="show"
                variants={{
                  hidden: {},
                  show: { transition: { staggerChildren: 0.03 } },
                }}
              >
                {TABS.map((t) => {
                  const active = isActive(t.href);
                  return (
                    <motion.li
                      key={t.href}
                      variants={{
                        hidden: { opacity: 0, x: -6 },
                        show: { opacity: 1, x: 0 },
                      }}
                      transition={{ duration: 0.2, ease }}
                    >
                      <Link
                        href={t.href}
                        onClick={() => setOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-3.5 rounded-2xl px-3 py-2.5 text-[17px] transition-colors ${
                          active ? "bg-lime" : "hover:bg-page"
                        }`}
                      >
                        <span
                          className={`grid size-10 place-items-center rounded-full ${active ? "bg-white/50" : "bg-page"}`}
                        >
                          <Icon name={t.icon} size={18} />
                        </span>
                        <span className="flex-1">{t.label}</span>
                        {active && (
                          <span className="size-2 rounded-full bg-board" />
                        )}
                      </Link>
                    </motion.li>
                  );
                })}
              </motion.ul>

              <Link
                href="/app/settings"
                onClick={() => setOpen(false)}
                aria-current={onSettings ? "page" : undefined}
                className={`mt-2 flex items-center gap-3.5 rounded-2xl border-t border-soil/[0.06] px-3 py-3 transition-colors ${
                  onSettings ? "bg-lime" : "hover:bg-page"
                }`}
              >
                <span className="grid size-10 place-items-center rounded-full bg-board text-sm font-medium text-lime">
                  {initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{name}</span>
                  <span className="block truncate text-sm text-soil/55">
                    Profile and settings
                  </span>
                </span>
                <Icon name="gear" size={18} />
              </Link>
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}

/** Hamburger that turns into a close cross. */
function MenuButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const line =
    "absolute left-1/2 h-[1.75px] w-[18px] -translate-x-1/2 rounded-full bg-current";
  const spring = { type: "spring", stiffness: 500, damping: 34 } as const;
  return (
    <motion.button
      {...press}
      onClick={onClick}
      aria-label={open ? "Close menu" : "Open menu"}
      aria-expanded={open}
      aria-controls="dash-menu"
      className={`relative grid size-10 place-items-center rounded-full transition-colors sm:size-12 xl:hidden ${
        open ? "bg-board text-lime" : "bg-white text-soil"
      }`}
    >
      <motion.span
        className={line}
        style={{ top: "calc(50% - 6px)" }}
        animate={open ? { y: 5, rotate: 45 } : { y: 0, rotate: 0 }}
        transition={spring}
      />
      <motion.span
        className={line}
        style={{ top: "calc(50% - 1px)" }}
        animate={{ opacity: open ? 0 : 1, scaleX: open ? 0.4 : 1 }}
        transition={{ duration: 0.15 }}
      />
      <motion.span
        className={line}
        style={{ top: "calc(50% + 4px)" }}
        animate={open ? { y: -5, rotate: -45 } : { y: 0, rotate: 0 }}
        transition={spring}
      />
    </motion.button>
  );
}
