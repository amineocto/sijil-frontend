import type { ButtonHTMLAttributes, ReactNode } from "react";
import { twMerge } from "tailwind-merge";
import { FOCUS_RING } from "@/shared/ui/focus";

export function IconButton({
  label,
  children,
  className,
  type = "button",
  ...props
}: { label: string; children: ReactNode } & Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-label" | "children"
>) {
  return (
    <button
      {...props}
      type={type}
      aria-label={label}
      title={props.title ?? label}
      className={twMerge(
        `flex size-10 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 ${FOCUS_RING}`,
        className,
      )}
    >
      {children}
    </button>
  );
}
