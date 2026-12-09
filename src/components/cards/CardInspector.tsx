import type { CardDef, CardInstance } from "@/game/types";
import { cardIcon, frameColor } from "./CardView";

/** Large read-out of the hovered card, so small cards on the mat stay readable. */
export default function CardInspector({
  def,
  card,
}: {
  def: CardDef | undefined;
  card: CardInstance | undefined;
}) {
  if (!def || !card) {
    return (
      <div className="rounded-xl border border-dashed border-white/15 p-4 text-center text-xs text-white/40">
        Hover a card to see its details
      </div>
    );
  }

  const color = frameColor(def);
  return (
    <div
      className="overflow-hidden rounded-xl text-sm shadow-xl shadow-black/50"
      style={{ border: `4px solid ${color}`, background: "#1c1917" }}
    >
      <div className="flex items-start justify-between gap-2 px-3 py-2" style={{ background: `${color}cc` }}>
        <div>
          <div className="text-base font-bold leading-tight">{def.name}</div>
          <div className="text-[11px] uppercase tracking-wider text-white/80">
            {[def.type, def.element, def.school].filter(Boolean).join(" · ")}
          </div>
        </div>
        <span className="text-2xl leading-none">{cardIcon(def)}</span>
      </div>

      <div className="space-y-2 px-3 py-2.5">
        {def.type === "Wizard" && (
          <div className="flex flex-wrap gap-1.5 text-xs">
            <Stat label="HP" value={def.hp} tone="text-rose-200" />
            <Stat label="Range" value={def.range} tone="text-sky-200" />
            <Stat label="Evanish" value={def.evanishCost} tone="text-violet-200" />
          </div>
        )}
        {def.attack && (
          <div>
            <div className="flex justify-between font-semibold">
              <span>⚔ {def.attack.name}</span>
              <span className="text-rose-200">{def.attack.damage}</span>
            </div>
            <div className="text-xs text-amber-200/80">Cost: {def.attack.auraCost} Aura</div>
          </div>
        )}
        {def.ability && (
          <div>
            <div className="font-semibold">✧ {def.ability.name}</div>
            <div className="text-xs text-amber-200/80">Cost: {def.ability.cost}</div>
            <div className="mt-0.5 text-xs leading-snug text-white/80">{def.ability.text}</div>
          </div>
        )}
        {def.text && <div className="text-xs leading-snug text-white/80">{def.text}</div>}
        <div className="border-t border-white/10 pt-1.5 text-[10px] text-white/40">
          {card.owner === "p1" ? "Player 1" : "Player 2"}&apos;s card · {def.id}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value?: string | number; tone: string }) {
  if (value === undefined || value === "") return null;
  return (
    <span className="rounded bg-black/40 px-2 py-0.5">
      <span className="text-white/50">{label} </span>
      <span className={`font-bold ${tone}`}>{value}</span>
    </span>
  );
}
