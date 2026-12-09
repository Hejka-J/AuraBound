"use client";

import { useEffect, useRef } from "react";
import type { LogEntry } from "@/game/types";
import { useGame } from "./GameContext";

const KIND_STYLE: Record<LogEntry["kind"], string> = {
  system: "text-amber-200/90 font-semibold",
  auto: "text-sky-200/80",
  action: "text-white/85",
  manual: "text-fuchsia-200/80 italic",
};

/** Everything that has happened this match, newest at the bottom. */
export default function ActionLog() {
  const { state } = useGame();
  const box = useRef<HTMLDivElement>(null);
  // Keep the newest entry in view (scrolls only the log, never the page).
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [state.log.length]);

  return (
    <div className="flex max-h-[70vh] flex-col overflow-hidden rounded-xl border border-white/10 bg-black/30">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-50/60">
          Action log
        </span>
        <span className="text-[10px] text-white/35">{state.log.length}</span>
      </div>
      <div ref={box} className="flex-1 space-y-1 overflow-y-auto px-3 py-2 text-xs leading-snug">
        {state.log.map((e) => (
          <div key={e.id} className={KIND_STYLE[e.kind]}>
            {e.text}
          </div>
        ))}
      </div>
    </div>
  );
}
