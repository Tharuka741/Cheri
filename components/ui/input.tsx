import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          "w-full rounded-input border border-white/10 bg-white/5 px-5 py-[17px] font-sans text-base text-text-1 placeholder:text-text-7 outline-none transition-shadow",
          "focus:border-cherry/45 focus:shadow-[0_0_0_4px_rgba(255,46,147,0.12)]",
          className
        )}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        "w-full min-h-[190px] rounded-row border border-white/10 bg-white/5 px-5 py-4 font-sans text-base leading-relaxed text-text-1 placeholder:text-text-7 outline-none transition-shadow",
        "focus:border-cherry/45 focus:shadow-[0_0_0_4px_rgba(255,46,147,0.12)]",
        className
      )}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";
