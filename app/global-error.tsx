"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "sans-serif", margin: 0, padding: "48px 24px", color: "#15231f", background: "#f7f9f5" }}>
        <main style={{ maxWidth: 620, margin: "0 auto" }}>
          <h1>We couldn’t load BEEVO.</h1>
          <p>The page did not finish loading. Please try again or return to the home page.</p>
          <button type="button" onClick={reset} style={{ padding: "12px 20px", borderRadius: 999, border: 0, background: "#0b5547", color: "white", cursor: "pointer" }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
