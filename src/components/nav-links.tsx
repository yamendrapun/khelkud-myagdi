"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function NavLinks({ items, className }: { items: { href: string; label: string }[]; className?: string }) {
  const path = usePathname();
  return (
    <nav className={cn("gap-1", className)}>
      {items.map((i) => {
        const active = i.href === "/" ? path === "/" : path.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            className={cn(
              "shrink-0 rounded-md px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground",
              active && "bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary",
            )}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
