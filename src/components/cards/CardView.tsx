import {
  AURA_FRAME,
  ELEMENT_COLORS,
  NEUTRAL_FRAME,
  SCHOOL_EMBLEMS,
  TYPE_ICONS,
} from "@/game/constants";
import type { CardDef } from "@/game/types";

export type CardSize = "board" | "hand" | "realm";

const SIZE_VARS: Record<CardSize, { w: string; h: string }> = {
  board: { w: "var(--card-w)", h: "var(--card-h)" },
  hand: { w: "var(--hand-w)", h: "var(--hand-h)" },
  realm: { w: "var(--realm-w)", h: "var(--realm-h)" },
};

export function frameColor(def: CardDef): string {
  if (def.type === "Aura") return AURA_FRAME;
  return def.element ? ELEMENT_COLORS[def.element] : NEUTRAL_FRAME;
}

export function cardIcon(def: CardDef): string {
  if (def.type === "Wizard") return def.school ? SCHOOL_EMBLEMS[def.school] : "✧";
  if (def.type === "Wisdom" && def.school) return SCHOOL_EMBLEMS[def.school];
  return TYPE_ICONS[def.type];
}

/**
 * A compact card face, sized to fit a mat slot. All text is in `em`, and the
 * font size follows the card width, so the same layout works at every size.
 * Full details show in the Card Inspector on hover.
 */
export default function CardView({
  def,
  size = "board",
  faceDown = false,
  hp,
}: {
  def: CardDef;
  size?: CardSize;
  faceDown?: boolean;
  /** Current HP, for wizards in play. Defaults to the card's printed HP. */
  hp?: number;
}) {
  const { w, h } = SIZE_VARS[size];

  if (faceDown) return <CardBack size={size} />;

  const color = frameColor(def);
  return (
    <div
      className="relative flex select-none flex-col overflow-hidden rounded-lg text-white shadow-md shadow-black/50"
      style={{
        width: w,
        height: h,
        fontSize: `calc(${w} * 0.115)`,
        border: `0.3em solid ${color}`,
        background: `linear-gradient(160deg, ${color}55 0%, #1c1917 55%, #0c0a09 100%)`,
      }}
    >
      <div
        className="line-clamp-2 px-[0.35em] pt-[0.2em] text-[0.95em] font-bold leading-[1.1]"
        style={{ background: `${color}cc` }}
      >
        {def.name}
      </div>
      <div className="flex flex-1 items-center justify-center text-[2.4em] leading-none opacity-90">
        {cardIcon(def)}
      </div>
      <div className="flex items-end justify-between px-[0.35em] pb-[0.25em] text-[0.8em] leading-none">
        <span className="uppercase tracking-wide text-white/70">{def.type}</span>
        {def.type === "Wizard" && def.hp !== undefined && (
          <span
            className={`rounded px-[0.3em] py-[0.15em] font-bold ${
              hp !== undefined && hp < def.hp ? "bg-rose-700 text-white" : "bg-black/60 text-rose-200"
            }`}
          >
            {hp ?? def.hp}
          </span>
        )}
      </div>
      {def.type === "Wizard" && def.range !== undefined && (
        <span
          className="absolute right-[0.3em] top-[2.6em] rounded-full bg-black/60 px-[0.4em] text-[0.75em] font-semibold text-sky-200"
          title="Range"
        >
          R{def.range}
        </span>
      )}
    </div>
  );
}

export function CardBack({ size = "board" }: { size?: CardSize }) {
  const { w, h } = SIZE_VARS[size];
  return (
    <div
      className="flex select-none items-center justify-center rounded-lg border border-indigo-300/50 bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 shadow-md shadow-black/50"
      style={{ width: w, height: h, fontSize: `calc(${w} * 0.115)` }}
    >
      <span className="text-[2em] font-black tracking-tighter text-indigo-200/60">AB</span>
    </div>
  );
}
