import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "text"
  | "destructive-gradient"
  | "destructive-solid"
  | "destructive-translucent";

export type ButtonSize = "default" | "lg" | "sm";

export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "default",
  className?: string
): string {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-sans font-semibold transition-colors disabled:opacity-50 disabled:pointer-events-none";

  const sizes: Record<ButtonSize, string> = {
    sm: "px-5 py-2.5 text-sm",
    default: "px-6 py-3.5 text-base",
    lg: "px-10 py-[19px] text-lg",
  };

  const variants: Record<ButtonVariant, string> = {
    primary: "gradient-primary text-white shadow-cta",
    secondary: "border border-white/16 text-text-1 hover:bg-white/5",
    text: "text-text-4 hover:text-text-1 px-2 py-1",
    "destructive-gradient": "gradient-primary text-white",
    "destructive-solid": "bg-danger-solid text-white hover:brightness-110",
    "destructive-translucent": "bg-[rgba(226,58,58,0.35)] text-danger-translucent-text hover:bg-[rgba(226,58,58,0.45)]",
  };

  return cn(base, sizes[size], variants[variant], className);
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "default", className, ...props }, ref) => {
    return <button ref={ref} className={buttonClasses(variant, size, className)} {...props} />;
  }
);
Button.displayName = "Button";
