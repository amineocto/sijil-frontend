import { Button as AwbButton, type ButtonProps as AwbButtonProps } from "@awb/ui";
import { twMerge } from "tailwind-merge";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "neutral" | "danger";

export interface ButtonProps extends Omit<AwbButtonProps, "variant" | "isLoading"> {
  variant?: ButtonVariant;
  loading?: boolean;
}

export const READABLE: Record<ButtonVariant, string> = {
  primary: "bg-orange-700 hover:bg-orange-800 active:bg-orange-900 focus:ring-orange-700",
  secondary: "text-orange-700 border-orange-300 hover:text-orange-800 active:text-orange-900",
  ghost: "text-orange-700 border-orange-300",
  neutral: "text-gray-700 border-gray-300 bg-white hover:bg-gray-50 hover:text-gray-900",
  danger: "bg-red-700 text-white border-0 hover:bg-red-800 active:bg-red-900 focus:ring-red-700",
};

const AWB_VARIANT = {
  primary: "primary",
  secondary: "secondary",
  ghost: "ghost",
  neutral: "secondary",
  danger: "primary",
} as const;

export function Button({
  variant = "primary",
  loading = false,
  disabled,
  classes,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <AwbButton
      {...props}
      type={type}
      variant={AWB_VARIANT[variant]}
      disabled={disabled === true || loading}
      aria-busy={loading || undefined}
      classes={{ button: twMerge(READABLE[variant], classes?.button) }}
    />
  );
}
