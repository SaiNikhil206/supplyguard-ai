import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const TINT = {
  primary: "bg-foreground/5 text-muted",
  emerald: "bg-foreground/5 text-muted",
  amber: "bg-foreground/5 text-muted",
  orange: "bg-foreground/5 text-muted",
  rose: "bg-foreground/5 text-muted",
  violet: "bg-foreground/5 text-muted",
} as const;
export type Tint = keyof typeof TINT;

export function IconTile({
  tint = "primary",
  children,
  className,
}: {
  tint?: Tint;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-10 w-10 items-center justify-center rounded-xl [&_svg]:h-5 [&_svg]:w-5",
        TINT[tint],
        className,
      )}
    >
      {children}
    </span>
  );
}
