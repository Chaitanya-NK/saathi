import { forwardRef } from "react";

import { cn } from "@/lib/utils";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "border-line-strong bg-surface text-ink placeholder:text-muted h-10 w-full min-w-0 rounded-[10px] border px-3 text-sm",
        className,
      )}
      {...props}
    />
  );
});
