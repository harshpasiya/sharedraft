"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="message">
      <h1>This page didn&apos;t load</h1>
      <p>The server had a problem. Your saved documents are not affected.</p>
      <button className="primary" onClick={reset}>Try again</button>
    </main>
  );
}
