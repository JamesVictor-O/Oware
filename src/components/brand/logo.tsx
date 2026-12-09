import Image from "next/image";

/**
 * Oware brand marks. Source files live in /public/oware-logo (svg + png).
 * The mark is three seeds growing left to right.
 */

type Tone = "dark" | "light" | "white";

/** Seed colours per tone, matching oware-mark.svg / oware-mark-dark.svg / oware-mark-white.svg */
const SEEDS: Record<
  Tone,
  { small: string; mid: string; big: string; o1: number; o2: number }
> = {
  dark: { small: "#10160F", mid: "#10160F", big: "#10160F", o1: 0.3, o2: 0.65 }, // on light backgrounds
  light: {
    small: "#F4F4EE",
    mid: "#F4F4EE",
    big: "#C8F135",
    o1: 0.35,
    o2: 0.7,
  }, // on dark backgrounds
  white: { small: "#FFFFFF", mid: "#FFFFFF", big: "#FFFFFF", o1: 0.4, o2: 0.7 },
};

/** The seed mark on its own. Drawn inline so it stays crisp at any size. */
export function LogoMark({
  size = 32,
  tone = "dark",
  className,
}: {
  size?: number;
  tone?: Tone;
  className?: string;
}) {
  const c = SEEDS[tone];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden
      className={className}
    >
      <circle cx="10" cy="40" r="4" fill={c.small} fillOpacity={c.o1} />
      <circle cx="24" cy="37" r="7" fill={c.mid} fillOpacity={c.o2} />
      <circle cx="46" cy="32" r="12" fill={c.big} />
    </svg>
  );
}

/** Rounded lime app icon (app-icon-rounded.svg), for compact places like the dashboard bar. */
export function AppIcon({
  size = 48,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`grid shrink-0 place-items-center bg-lime ${className}`}
      style={{ width: size, height: size, borderRadius: size * 0.225 }}
    >
      <LogoMark size={size * 0.9} />
    </span>
  );
}

const LOGO_RATIO = 423 / 120;

/** Full logo: mark + wordmark. `dark` = placed on a dark background. `height` in px. */
export function Logo({
  dark = false,
  height = 32,
  priority,
}: {
  dark?: boolean;
  height?: number;
  priority?: boolean;
}) {
  return (
    <Image
      src={
        dark
          ? "/oware-logo/svg/oware-logo-dark.svg"
          : "/oware-logo/svg/oware-logo.svg"
      }
      alt="Oware"
      width={Math.round(height * LOGO_RATIO)}
      height={height}
      priority={priority}
      unoptimized
      className="block"
      style={{ height, width: "auto" }}
    />
  );
}
