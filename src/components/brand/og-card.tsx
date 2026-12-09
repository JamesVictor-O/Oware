import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/** Shared 1200×630 social card for Open Graph and Twitter. Rendered at build time. */
export const ogSize = { width: 1200, height: 630 };
export const ogAlt = "Oware: get paid in any token, spend in your own currency";

export async function renderOgCard() {
  const svg = await readFile(
    join(process.cwd(), "public/oware-logo/svg/oware-logo-dark.svg"),
  );
  const logo = `data:image/svg+xml;base64,${svg.toString("base64")}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#10160F",
        padding: "56px 72px",
        position: "relative",
      }}
    >
      {/* Seeds growing off the right edge */}
      <div
        style={{
          position: "absolute",
          right: -160,
          bottom: -90,
          display: "flex",
          alignItems: "center",
        }}
      >
        <div
          style={{
            width: 90,
            height: 90,
            borderRadius: 999,
            background: "rgba(244,244,238,0.12)",
            marginRight: 34,
          }}
        />
        <div
          style={{
            width: 170,
            height: 170,
            borderRadius: 999,
            background: "rgba(244,244,238,0.22)",
            marginRight: 40,
          }}
        />
        <div
          style={{
            width: 360,
            height: 360,
            borderRadius: 999,
            background: "#C8F135",
          }}
        />
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logo}
          width={423}
          height={120}
          alt=""
          style={{ marginLeft: -16 }}
        />
        <span style={{ fontSize: 26, color: "#A9B3A6" }}>Built on Solana</span>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 78,
          lineHeight: 1.02,
          letterSpacing: -2.5,
          maxWidth: 820,
        }}
      >
        <span style={{ color: "#F4F4EE" }}>Get paid in any token.</span>
        <span style={{ color: "#C8F135" }}>Spend in your own currency.</span>
      </div>

      <div style={{ display: "flex", fontSize: 28, color: "#A9B3A6" }}>
        Payment links for African freelancers
      </div>
    </div>,
    ogSize,
  );
}
