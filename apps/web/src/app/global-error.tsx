"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#09090b", color: "#f5efe9", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ textAlign: "center", padding: 24 }}>
          <p style={{ color: "#fa6436", fontFamily: "monospace" }}>500</p>
          <h1 style={{ fontSize: 32, margin: "8px 0" }}>DreamPulse could not load.</h1>
          <p style={{ color: "#a89c92" }}>Please try again in a moment.{error.digest ? ` Reference ${error.digest}.` : ""}</p>
          <button onClick={reset} style={{ marginTop: 24, padding: "10px 18px", borderRadius: 10, border: 0, background: "#fa6436", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
