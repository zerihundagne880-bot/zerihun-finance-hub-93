import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9", className)} aria-hidden="true">
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <path d="M19 20h26v6L28 40h17v6H19v-6l17-14H19z" className="fill-primary-foreground" />
      <circle cx="48" cy="16" r="5" className="fill-gold" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <LogoMark className="shrink-0" />
      <span className="truncate font-display text-sm font-bold tracking-wide">
        ZERIHUN <span className="text-primary">AI</span> FINANCE
      </span>
    </span>
  );
}
