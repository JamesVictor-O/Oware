import { renderOgCard } from "@/components/brand/og-card";

export const alt = "Oware: get paid in any token, spend in your own currency";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return renderOgCard();
}
