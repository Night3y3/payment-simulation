import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

const VARIANTS: Record<Variant, string> = {
  primary: "bg-accent text-surface hover:bg-accent/90",
  secondary: "border border-line bg-surface text-ink hover:border-muted",
};

export const buttonClass = (variant: Variant = "primary") =>
  `inline-flex min-h-11 items-center justify-center rounded px-5 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 ${VARIANTS[variant]}`;

export const Button = ({
  variant,
  className = "",
  type = "button",
  ...props
}: ButtonProps) => (
  <button
    type={type}
    className={`${buttonClass(variant)} ${className}`}
    {...props}
  />
);
