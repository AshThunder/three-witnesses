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
    <header className="bg-[var(--surface)] border-b border-[var(--line)]">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link
          href="/"
          className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-[var(--text)] no-underline"
        >
          {APP_NAME}
        </Link>
        <nav aria-label="Primary" className="flex flex-wrap items-center gap-1 sm:gap-2">
          {LINKS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/runs/")
                : pathname === item.href;
            const cls = active
              ? "bg-[var(--surface-alt)] text-[var(--text)]"
              : "text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]";
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={"inline-flex min-h-[44px] items-center rounded-[var(--radius-sm)] px-3 py-2 text-sm font-medium no-underline " + cls}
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
