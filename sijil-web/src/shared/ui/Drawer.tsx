import { useRef, type ReactNode } from "react";
import { CloseIcon } from "@/shared/ui/icons";
import { useModalFocus } from "@/shared/ui/modal";
import { IconButton } from "@/shared/ui/IconButton";

export function Drawer({
  label,
  title,
  side = "right",
  width = "max-w-5xl",
  closeLabel = "Fermer",
  onClose,
  children,
}: {
  label: string;
  title?: ReactNode;
  side?: "left" | "right";
  width?: string;
  closeLabel?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useModalFocus(panel, onClose);

  return (
    <div
      className={`fixed inset-0 z-40 flex ${side === "right" ? "justify-end" : "justify-start"}`}
    >
      <div aria-hidden="true" className="absolute inset-0 bg-gray-900/40" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`relative flex h-full w-full flex-col bg-white shadow-2xl ${width}`}
      >
        <div className="flex min-h-16 items-center justify-between gap-3 border-b border-gray-200 px-5 py-3">
          <div className="min-w-0 flex-1">{title}</div>
          <IconButton data-autofocus label={closeLabel} onClick={onClose} title={undefined}>
            <CloseIcon />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
