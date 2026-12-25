"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_NAME } from "@/lib/config";

const LINKS = [
  { href: "/", label: "Run console" },
  { href: "/before-after", label: "Before and after" },
  { href: "/how-it-works", label: "How it works" },
];

export function Nav() {
  const pathname = usePathname();

  return (
    <header className="band bg-[var(--band)] text-[var(--band-ink)]">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2.5 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2.5 font-[family-name:var(--font-display)] text-[1.35rem] font-medium tracking-tight text-[var(--band-ink)] no-underline"
        >
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" className="shrink-0">
            <rect x="1" y="2" width="20" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M7.5 2v18M14.5 2v18" stroke="currentColor" strokeWidth="1.5" />
            <path d="M1 8h20" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <span>{APP_NAME}</span>
        </Link>
        <nav aria-label="Primary" className="flex flex-wrap items-center gap-x-1">
          {LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/runs/")
                : pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={
                  "inline-flex min-h-[44px] items-center px-2.5 py-2 text-[0.95rem] font-medium no-underline sm:px-3 " +
                  (active
                    ? "text-white underline decoration-2 underline-offset-[10px]"
                    : "text-[var(--band-muted)] hover:text-white")
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
