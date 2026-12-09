"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { usePrivy } from "@privy-io/react-auth";
import { Logo } from "@/components/brand/logo";
import { press } from "@/components/motion";
import { privyConfigured } from "@/lib/privy/config";

const NAV = [
  { label: "How it works", id: "how" },
  { label: "For clients", id: "clients" },
  { label: "Questions", id: "faq" },
];

/**
 * Fixed site header. Full size and transparent over the hero; once you
 * scroll it settles into a compact frosted bar (4rem, which the pinned
 * sections leave room for) and marks the section you're reading.
 */
export function Header() {
  const { scrollY } = useScroll();
  const [compact, setCompact] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  useMotionValueEvent(scrollY, "change", (y) => setCompact(y > 24));

  // The section crossing the middle of the screen is the one being read
  useEffect(() => {
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) seen.set(e.target.id, e.isIntersecting);
        setActive(NAV.find((n) => seen.get(n.id))?.id ?? null);
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const n of NAV) {
      const el = document.getElementById(n.id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      {/* Frosted backing, only once scrolled */}
      <div
        aria-hidden
        className={`absolute inset-0 border-b bg-soil/95 backdrop-blur-xl transition-[opacity,border-color] duration-300 ${
          compact ? "border-line opacity-100" : "border-transparent opacity-0"
        }`}
      />
      <nav
        className={`relative mx-auto grid w-full max-w-[96rem] grid-cols-[1fr_auto] items-center px-5 text-clay transition-[height] duration-300 ease-[var(--ease-oware)] md:px-14 lg:grid-cols-[1fr_auto_1fr] ${
          compact ? "h-16" : "h-16 md:h-24"
        }`}
      >
        <Link
          href="/"
          aria-label="Oware home"
          className={`origin-left transition-transform duration-300 ease-[var(--ease-oware)] ${compact ? "scale-[0.66]" : "max-md:scale-[0.66]"}`}
        >
          <Logo dark height={58} priority />
        </Link>

        <ul className="hidden items-center gap-2 text-[15px] lg:flex xl:gap-5">
          {NAV.map((n) => {
            const on = active === n.id;
            return (
              <li key={n.id}>
                <a
                  href={`#${n.id}`}
                  aria-current={on ? "location" : undefined}
                  className={`relative block px-4 py-2 transition-colors hover:text-lime ${on ? "text-clay" : "text-clay/75"}`}
                >
                  {n.label}
                  {on && (
                    <motion.span
                      layoutId="header-active"
                      className="absolute -bottom-0.5 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-lime"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 34,
                      }}
                    />
                  )}
                </a>
              </li>
            );
          })}
        </ul>

        <motion.div {...press} className="justify-self-end">
          {privyConfigured ? <AuthLink compact={compact} /> : <TopLink compact={compact} signedIn={false} />}
        </motion.div>
      </nav>
    </header>
  );
}

/** "Sign in" for visitors, "Open Oware" once signed in. */
function AuthLink({ compact }: { compact: boolean }) {
  const { ready, authenticated } = usePrivy();
  return <TopLink compact={compact} signedIn={ready && authenticated} />;
}

function TopLink({ compact, signedIn }: { compact: boolean; signedIn: boolean }) {
  return (
    <Link
      href={signedIn ? "/app" : "/start"}
      className={`block rounded-full border font-semibold transition-all duration-300 hover:border-lime hover:text-lime ${
        compact ? "border-clay/40 px-4 py-2 text-sm" : "border-clay/80 px-4 py-2.5 text-sm md:px-6 md:py-3"
      }`}
    >
      {signedIn ? "Open Oware" : "Sign in"}
    </Link>
  );
}
