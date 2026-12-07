import { CodeIcon, PARTY_ICONS } from "@/shared/ui/icons";

const SIZES = {
  md: { frame: "size-10", icon: "size-5" },
  lg: { frame: "size-14", icon: "size-7" },
};

export function PartyAvatar({ type, size = "lg" }: { type: string; size?: keyof typeof SIZES }) {
  return (
    <span
      data-party-avatar={type}
      className={`flex shrink-0 items-center justify-center rounded-full bg-orange-700 text-white ${SIZES[size].frame}`}
    >
      <CodeIcon icons={PARTY_ICONS} code={type} className={SIZES[size].icon} />
    </span>
  );
}
