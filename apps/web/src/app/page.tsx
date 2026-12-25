/** Placeholder until the designed screens are built. */
export default function HomePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-4xl font-bold tracking-tight">Nexa</h1>
      <p className="text-muted">AI document workspace</p>
      <a
        href="/app"
        className="mt-4 rounded-lg border border-border bg-surface px-4 py-2 text-sm text-muted hover:text-text"
      >
        Open workspace
      </a>
    </main>
  );
}
