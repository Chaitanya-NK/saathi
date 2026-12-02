import { cn } from "@/lib/utils";

export function Logo({ className, withWordmark = true }: { className?: string; withWordmark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden
        className="bg-accent font-display flex size-8 items-center justify-center rounded-[10px] text-[17px] font-semibold text-white"
      >
        S
      </span>
      {withWordmark && <span className="font-display text-xl font-semibold">Saathi</span>}
    </span>
  );
}
