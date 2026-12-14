"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** A QR code drawn locally as SVG (no third-party image service sees the link). */
export function Qr({ value, label, className = "size-56" }: { value: string; label: string; className?: string }) {
  const [svg, setSvg] = useState<{ for: string; markup: string } | null>(null);
  useEffect(() => {
    let live = true;
    QRCode.toString(value, {
      type: "svg",
      margin: 0,
      errorCorrectionLevel: "M",
      color: { dark: "#10160f", light: "#ffffff" },
    }).then((markup) => live && setSvg({ for: value, markup }));
    return () => {
      live = false;
    };
  }, [value]);
  return svg?.for === value ? (
    // Generated locally from our own link
    <div role="img" aria-label={label} className={`${className} [&>svg]:size-full`} dangerouslySetInnerHTML={{ __html: svg.markup }} />
  ) : (
    <div className={`${className} animate-pulse rounded-2xl bg-page`} />
  );
}
