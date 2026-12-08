"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" data-theme="dark">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#0d0f11",
          color: "#f3f5f6",
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          padding: 20,
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: "100%",
            background: "#15181b",
            border: "1px solid #272c31",
            borderRadius: 14,
            padding: "28px 24px",
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontSize: 11,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: "#f3aa0f",
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            CAASUC 3 RCAF 2026
          </div>
          <h1 style={{ margin: "0 0 8px", fontSize: 22 }}>Temporary Display Error</h1>
          <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "#99a2aa", lineHeight: 1.5 }}>
            The scoreboard encountered an unexpected issue. Tap below to reload the live tally.
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                background: "#f3aa0f",
                color: "#0d0f11",
                border: 0,
                borderRadius: 6,
                padding: "10px 18px",
                fontWeight: 700,
                fontSize: 13.5,
                cursor: "pointer",
              }}
            >
              Reload Scoreboard
            </button>
            <a
              href="/"
              style={{
                background: "#1c2024",
                color: "#f3f5f6",
                border: "1px solid #272c31",
                borderRadius: 6,
                padding: "10px 16px",
                fontWeight: 600,
                fontSize: 13,
                textDecoration: "none",
              }}
            >
              Home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
