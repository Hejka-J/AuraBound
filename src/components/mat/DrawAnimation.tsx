"use client";

import { useEffect, useRef } from "react";
import CardView, { CardBack } from "@/components/cards/CardView";
import type { CardDef, TurnDraw } from "@/game/types";

/** How big a drawn card gets in the middle of the screen, relative to a board card. */
const CENTER_SCALE = 2.4;
/** One card's trip: pile → center → hand. */
const DURATION = 1800;
/** The next card leaves the pile this long after the previous one (after the first has left the center). */
const STAGGER = 1000;

/**
 * Plays the start-of-turn draw: each card leaves its pile face down, flips and
 * grows in the middle of the screen, then shrinks into its place in the hand.
 * The hand keeps those cards invisible until they land (see `arriving`).
 * Click anywhere to skip.
 */
export default function DrawAnimation({
  draw,
  defs,
  onLand,
  onDone,
}: {
  draw: TurnDraw;
  defs: Map<string, CardDef>;
  /** A card has reached the hand. */
  onLand: (instanceId: string) => void;
  /** Every card has landed. */
  onDone: () => void;
}) {
  // Per card: the mover (position and size), the flipper (turns over) and the face.
  const refs = useRef<{ mover: HTMLDivElement | null; flipper: HTMLDivElement | null; face: HTMLDivElement | null }[]>([]);
  const running = useRef<Animation[]>([]);
  // Keep the latest callbacks without restarting the animation.
  const callbacks = useRef({ onLand, onDone });
  useEffect(() => {
    callbacks.current = { onLand, onDone };
  });

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const anims: Animation[] = [];
    let cancelled = false;

    draw.cards.forEach((c, i) => {
      const { mover: el, flipper, face } = refs.current[i] ?? {};
      const pile = document.querySelector(`[data-pile="${draw.player}:${c.pile}"]`);
      const slot = document.querySelector(`[data-hand-card="${c.instanceId}"]`);
      if (!el || !flipper || !face || !pile || !slot) return;

      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const from = pile.getBoundingClientRect();
      const to = slot.getBoundingClientRect();
      const cx = window.innerWidth / 2 - (w * CENTER_SCALE) / 2;
      const cy = window.innerHeight / 2 - (h * CENTER_SCALE) / 2;
      const place = (x: number, y: number, scale: number) => `translate(${x}px, ${y}px) scale(${scale})`;
      const timing: KeyframeAnimationOptions = {
        duration: reduceMotion ? 1 : DURATION,
        delay: reduceMotion ? 0 : i * STAGGER,
        fill: "both",
      };

      const anim = el.animate(
        // Each keyframe's easing shapes the leg that follows it:
        // pile → center (flip and grow), hold in the center, center → hand (shrink).
        [
          { transform: place(from.x, from.y, from.width / w), opacity: 1, offset: 0, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
          { transform: place(cx, cy, CENTER_SCALE), opacity: 1, offset: 0.3, easing: "linear" },
          { transform: place(cx, cy, CENTER_SCALE), opacity: 1, offset: 0.58, easing: "cubic-bezier(0.5, 0, 0.3, 1)" },
          { transform: place(to.x, to.y, to.width / w), opacity: 1, offset: 1 },
        ],
        timing,
      );
      // Turn the card over on the way out: squeeze to an edge, swap to the face, open up.
      const flip = flipper.animate(
        [
          { transform: "scaleX(1)", offset: 0, easing: "ease-in" },
          { transform: "scaleX(0)", offset: 0.12, easing: "ease-out" },
          { transform: "scaleX(1)", offset: 0.26 },
          { transform: "scaleX(1)", offset: 1 },
        ],
        timing,
      );
      const reveal = face.animate(
        [
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: 0.12 },
          { opacity: 1, offset: 0.1201 },
          { opacity: 1, offset: 1 },
        ],
        timing,
      );
      anims.push(anim);
      running.current.push(flip, reveal);
      anim.finished.then(
        () => {
          if (cancelled) return;
          el.style.visibility = "hidden";
          callbacks.current.onLand(c.instanceId);
        },
        () => {},
      );
    });

    running.current.push(...anims);
    Promise.all(anims.map((a) => a.finished)).then(
      () => !cancelled && callbacks.current.onDone(),
      () => {},
    );
    return () => {
      cancelled = true;
      running.current.forEach((a) => a.cancel());
      running.current = [];
    };
  }, [draw]);

  return (
    <div
      className="fixed inset-0 z-40 cursor-pointer"
      title="Click to skip"
      data-testid="draw-animation"
      onClick={(e) => {
        e.stopPropagation();
        running.current.forEach((a) => a.finish());
      }}
    >
      {draw.cards.map((c, i) => {
        const def = defs.get(c.cardId);
        return (
          <div
            key={c.instanceId}
            ref={(el) => {
              refs.current[i] = { ...refs.current[i], mover: el } as (typeof refs.current)[number];
            }}
            className="absolute left-0 top-0 origin-top-left"
            style={{ width: "var(--card-w)", height: "var(--card-h)", opacity: 0 }}
          >
            <div
              ref={(el) => {
                refs.current[i] = { ...refs.current[i], flipper: el } as (typeof refs.current)[number];
              }}
              className="absolute inset-0 rounded-lg shadow-2xl shadow-black/70"
            >
              <CardBack />
              {/* The face sits on a solid backing so the board doesn't show through. */}
              <div
                ref={(el) => {
                  refs.current[i] = { ...refs.current[i], face: el } as (typeof refs.current)[number];
                }}
                className="absolute inset-0 rounded-lg bg-stone-900"
                style={{ opacity: 0 }}
              >
                {def ? <CardView def={def} /> : <CardBack />}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
