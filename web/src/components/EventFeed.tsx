export interface FeedEvent {
  id: string;
  type: string;
  detail: string;
}

export function EventFeed({ events, running }: { events: FeedEvent[]; running?: boolean }) {
  if (events.length === 0) return null;
  return (
    <section aria-label="Run event stream" className="rounded-[var(--radius-md)] border border-[var(--line)] bg-[var(--sheet)] px-5 py-4">
      <h2 className="m-0 font-[family-name:var(--font-sans)] text-[0.95rem] font-semibold">
        {running ? "Run in progress" : "Run stream"}
      </h2>
      <ol className="mt-2 mb-0 flex list-none flex-col gap-1.5 p-0 text-[0.875rem]">
        {events.map((ev) => (
          <li key={ev.id} className="feed-item flex flex-wrap gap-x-3 text-[var(--text)]">
            <span className="data min-w-[7.5rem] font-medium text-[var(--text-muted)]">{ev.type}</span>
            <span className="data break-words">{ev.detail}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
