import type { ReactNode } from "react";

interface CardSlotProps {
  label: string;
  /** "realm" slots are drawn larger than standard card slots. */
  size?: "card" | "realm";
  /** Tint for special slots (center row). */
  tone?: "default" | "center";
  children?: ReactNode;
  style?: React.CSSProperties;
}

/** An empty, card-shaped outline on the mat. A card placed here renders as its child. */
export default function CardSlot({
  label,
  size = "card",
  tone = "default",
  children,
  style,
}: CardSlotProps) {
  const dims =
    size === "realm"
      ? { width: "var(--realm-w)", height: "var(--realm-h)" }
      : { width: "var(--card-w)", height: "var(--card-h)" };

  const toneClass =
    tone === "center"
      ? "border-amber-300/40 bg-amber-200/5"
      : "border-emerald-100/25 bg-black/15";

  return (
    <div
      className={`relative flex items-center justify-center rounded-lg border-2 border-dashed ${toneClass}`}
      style={{ ...dims, ...style }}
      data-slot={label}
    >
      {children ?? (
        <span className="px-1 text-center text-[10px] font-medium uppercase tracking-wider text-emerald-50/45">
          {label}
        </span>
      )}
    </div>
  );
}
