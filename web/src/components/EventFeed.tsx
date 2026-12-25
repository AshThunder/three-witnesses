export interface FeedEvent {
  id: string;
  type: string;
  detail: string;
}

export function EventFeed({ events }: { events: FeedEvent[] }) {
  if (events.length === 0) return null;
  return (
    <section aria-label="Run event stream" className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--surface)] p-4">
      <h2 className="m-0 text-base font-semibold">Run stream</h2>
      <ol className="mt-3 mb-0 flex flex-col gap-2 pl-0 list-none font-mono text-xs">
        {events.map((ev) => (
          <li key={ev.id} className="flex flex-wrap gap-2 text-[var(--text)]">
            <span className="font-semibold text-[var(--text-muted)]">{ev.type}</span>
            <span className="break-words">{ev.detail}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
