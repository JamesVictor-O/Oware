"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ease } from "@/components/motion";
import type { ActivityRow } from "../data";
import { Icon } from "../icons";
import { useDash } from "../shell";
import { PageHead, Segmented, card, initials } from "../ui";

type Day = "Today" | "Yesterday" | "Earlier";
type Item = { id: string; kind: ActivityRow["kind"]; who: string; what: string; usd: number; when: string; day: Day };
type Filter = "all" | Item["kind"];

/** Ledger row → list item, with the day group and time in the viewer's time zone. */
function toItem(r: ActivityRow): Item {
  const d = new Date(r.at);
  const now = new Date();
  const day: Day =
    d.toDateString() === now.toDateString()
      ? "Today"
      : d.toDateString() === new Date(now.getTime() - 86_400_000).toDateString()
        ? "Yesterday"
        : "Earlier";
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return {
    id: r.id,
    kind: r.kind,
    who: r.title,
    what: r.detail ?? "",
    usd: r.usd,
    when: day === "Earlier" ? `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${time}` : time,
    day,
  };
}

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "in", label: "Money in" },
  { value: "out", label: "Cash outs" },
  { value: "sow", label: "Investing" },
];

const DAYS: Day[] = ["Today", "Yesterday", "Earlier"];

export function ActivityPage() {
  const { money, activity } = useDash();
  const all = (activity?.rows ?? []).map(toItem);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  const query = q.trim().toLowerCase();
  const rows = all.filter(
    (a) =>
      (filter === "all" || a.kind === filter) &&
      (!query ||
        a.who.toLowerCase().includes(query) ||
        a.what.toLowerCase().includes(query)),
  );
  const totalIn = rows
    .filter((a) => a.kind === "in")
    .reduce((s, a) => s + a.usd, 0);
  const totalOut = rows
    .filter((a) => a.kind === "out")
    .reduce((s, a) => s + a.usd, 0);

  return (
    <>
      <PageHead
        title="Activity"
        sub="Everything that came in, went out or was put to work."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          id="activity-pill"
          label="Filter activity"
          options={FILTERS}
          value={filter}
          onChange={setFilter}
        />
        <label className="flex h-12 w-full items-center gap-2.5 rounded-full bg-white px-4.5 sm:w-72">
          <Icon name="search" size={17} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by client or note"
            aria-label="Search activity"
            className="w-full bg-transparent text-[15px] outline-none placeholder:text-soil/40"
          />
        </label>
      </div>

      <section className={card}>
        <div className="flex flex-wrap gap-x-8 gap-y-2 border-b border-soil/[0.06] pb-5 text-[15px]">
          <span>
            <span className="text-soil/55">In </span>
            <span className="text-gain tabular-nums">+{money(totalIn)}</span>
          </span>
          <span>
            <span className="text-soil/55">Out </span>
            <span className="text-loss tabular-nums">−{money(totalOut)}</span>
          </span>
          <span className="text-soil/55">{rows.length} items</span>
        </div>

        {!activity ? (
          <p className="py-14 text-center text-soil/55">Loading your activity…</p>
        ) : all.length === 0 ? (
          <p className="py-14 text-center text-soil/55">
            No activity yet. Payments, cash outs and buys show up here as they happen.
          </p>
        ) : rows.length === 0 ? (
          <p className="py-14 text-center text-soil/55">
            Nothing matches that. Try another word or filter.
          </p>
        ) : (
          DAYS.map((day) => {
            const items = rows.filter((a) => a.day === day);
            if (!items.length) return null;
            return (
              <div key={day} className="pt-5">
                <p className="mb-1 px-1 text-sm text-soil/45">{day}</p>
                <ul>
                  <AnimatePresence initial={false}>
                    {items.map((t) => (
                      <motion.li
                        key={t.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25, ease }}
                        className="flex items-center gap-3.5 rounded-2xl px-1 py-3.5 transition-colors hover:bg-page sm:px-3"
                      >
                        <span
                          className={`grid size-11 shrink-0 place-items-center rounded-full text-sm font-medium ${
                            t.kind === "in"
                              ? "border border-soil/10"
                              : t.kind === "out"
                                ? "bg-page"
                                : "bg-lime/40"
                          }`}
                        >
                          {t.kind === "in" ? (
                            initials(t.who)
                          ) : (
                            <Icon
                              name={t.kind === "out" ? "out" : "coins"}
                              size={17}
                            />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate">{t.who}</p>
                          <p className="truncate text-sm text-soil/45">
                            {t.what}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p
                            className={`tabular-nums ${
                              t.kind === "in"
                                ? "text-gain"
                                : t.kind === "out"
                                  ? "text-loss"
                                  : "text-soil/70"
                            }`}
                          >
                            {t.kind === "in"
                              ? "+"
                              : t.kind === "out"
                                ? "−"
                                : ""}
                            {money(t.usd)}
                          </p>
                          <p className="text-xs text-soil/45">{t.when}</p>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </div>
            );
          })
        )}
      </section>
    </>
  );
}
