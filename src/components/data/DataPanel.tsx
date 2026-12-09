"use client";

import { useRef, useState } from "react";
import { SOURCES, clearUpload, importWorkbook, saveUpload } from "@/game/cardData";
import type { LoadedData, SourceId } from "@/game/cardData";
import { RULES } from "@/game/config";

/**
 * Upload card files and deck lists exported from the spreadsheet, and see
 * whether each deck passes the deck rules. Uploads are saved in this browser.
 */
export default function DataPanel({
  data,
  onReload,
  onStart,
  onClose,
}: {
  data: LoadedData | null;
  /** Re-read all files after an upload or reset. */
  onReload: () => Promise<void>;
  /** Start a new game with the current decks. */
  onStart: () => void;
  onClose: (() => void) | null;
}) {
  const [busy, setBusy] = useState(false);
  const [workbookMsg, setWorkbookMsg] = useState<string | null>(null);
  const workbookInput = useRef<HTMLInputElement>(null);
  const bothValid = !!data?.decks.p1.deck && !!data?.decks.p2.deck;

  const upload = async (id: SourceId, file: File) => {
    setBusy(true);
    saveUpload(id, file.name, await file.text());
    await onReload();
    setBusy(false);
  };
  const uploadWorkbook = async (file: File) => {
    setBusy(true);
    try {
      const { imported, ignored } = await importWorkbook(file);
      setWorkbookMsg(
        imported.length
          ? `Imported ${imported.join(", ")}.${ignored.length ? ` Ignored: ${ignored.join(", ")}.` : ""}`
          : `No sheets matched. Name sheets Wizard, Spell, Curse, Artifact, Realm, Landscape (and optionally Deck P1, Deck P2).`,
      );
    } catch (e) {
      setWorkbookMsg(`Couldn't read that file: ${(e as Error).message}`);
    }
    await onReload();
    setBusy(false);
  };
  const resetAll = async () => {
    setBusy(true);
    SOURCES.forEach((s) => clearUpload(s.id));
    setWorkbookMsg(null);
    await onReload();
    setBusy(false);
  };
  const reset = async (id: SourceId) => {
    setBusy(true);
    clearUpload(id);
    await onReload();
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-stone-900 shadow-2xl">
        <div className="flex items-start justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold">Cards &amp; decks</h2>
            <p className="text-xs text-white/55">
              Upload the whole card workbook (.xlsx), or one CSV per sheet. Uploads are saved in this
              browser only; anything not uploaded uses the built-in card list.
            </p>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} className="text-xl leading-none text-white/50 hover:text-white">
              ×
            </button>
          )}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <section className="rounded-lg border border-amber-300/30 bg-amber-200/5 px-3 py-3">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1 text-xs">
                <div className="font-semibold">Card workbook (.xlsx)</div>
                <div className="text-white/55">
                  Sheets named Wizard, Spell, Curse, Artifact, Realm and Landscape replace those files.
                  Add sheets named &ldquo;Deck P1&rdquo; and &ldquo;Deck P2&rdquo; (Card Name, Copies) to
                  set the decks too.
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => workbookInput.current?.click()}
                className="shrink-0 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-stone-900 hover:bg-amber-400 disabled:opacity-40"
              >
                Upload workbook
              </button>
              <input
                ref={workbookInput}
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadWorkbook(f);
                  e.target.value = "";
                }}
              />
            </div>
            {workbookMsg && <div className="mt-2 text-xs text-amber-100/90">{workbookMsg}</div>}
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-50/60">
                Files
              </h3>
              <button
                type="button"
                disabled={busy}
                onClick={resetAll}
                className="text-[11px] text-white/50 underline-offset-2 hover:text-white hover:underline"
              >
                Reset all to built-in
              </button>
            </div>
            <div className="divide-y divide-white/5 rounded-lg border border-white/10">
              {SOURCES.map((s) => (
                <FileRow
                  key={s.id}
                  label={s.label}
                  columns={s.columns}
                  info={data?.files[s.id]}
                  isDeck={s.id.startsWith("deck-")}
                  disabled={busy}
                  onUpload={(f) => upload(s.id, f)}
                  onReset={() => reset(s.id)}
                />
              ))}
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-50/60">
              Deck check
            </h3>
            <p className="mb-2 text-xs text-white/50">
              Main deck: exactly {RULES.mainDeckSize}, max {RULES.maxCopiesPerCard} copies of a card, at
              least {RULES.minWizardsInDeck} wizards. Resource pile: exactly {RULES.resourcePileSize}, at
              least {RULES.minAuraInPile} aura and {RULES.minWisdomInPile} wisdom. Resource names:
              &ldquo;Aura&rdquo;, &ldquo;Colorless Wisdom&rdquo;, or a school + &ldquo;Wisdom&rdquo; (e.g.
              &ldquo;Hexcraft Wisdom&rdquo;).
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["p1", "p2"] as const).map((p) => {
                const r = data?.decks[p];
                return (
                  <div
                    key={p}
                    className={`rounded-lg border px-3 py-2.5 text-xs ${
                      r?.deck ? "border-emerald-400/40 bg-emerald-400/5" : "border-rose-400/40 bg-rose-400/5"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between font-semibold">
                      <span>{p === "p1" ? "Player 1" : "Player 2"}</span>
                      <span className={r?.deck ? "text-emerald-300" : "text-rose-300"}>
                        {r ? (r.deck ? "✓ Valid" : "✗ Not valid") : "…"}
                      </span>
                    </div>
                    {r && (
                      <div className="text-white/70">
                        Main {r.summary.main} · Wizards {r.summary.wizards} · Resources {r.summary.resources} (
                        {r.summary.aura} aura, {r.summary.wisdom} wisdom)
                      </div>
                    )}
                    {r?.errors.map((e) => (
                      <div key={e} className="mt-1 text-rose-200">
                        • {e}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-white/10 px-5 py-3">
          {!bothValid && (
            <span className="text-xs text-rose-200/80">Fix the deck errors above to start a game.</span>
          )}
          <button
            type="button"
            disabled={!bothValid || busy}
            onClick={onStart}
            className="rounded-md bg-amber-500 px-4 py-2 text-sm font-semibold text-stone-900 shadow hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-stone-600 disabled:text-white/50"
          >
            Start new game with these cards
          </button>
        </div>
      </div>
    </div>
  );
}

function FileRow({
  label,
  columns,
  info,
  isDeck,
  disabled,
  onUpload,
  onReset,
}: {
  label: string;
  columns: string;
  info: LoadedData["files"][SourceId] | undefined;
  isDeck: boolean;
  disabled: boolean;
  onUpload: (f: File) => void;
  onReset: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const uploaded = info && info.origin !== "sample";
  return (
    <div className="px-3 py-2.5 text-xs">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-semibold">
            {label}{" "}
            <span className="font-normal text-white/50">
              {info
                ? `· ${uploaded ? info.origin : "built-in"} · ${info.count} ${isDeck ? "cards" : "rows"}`
                : "· loading…"}
            </span>
          </div>
          <div className="truncate text-[10px] text-white/35" title={columns}>
            Columns: {columns}
          </div>
        </div>
        {uploaded && (
          <button
            type="button"
            disabled={disabled}
            onClick={onReset}
            className="shrink-0 text-white/50 underline-offset-2 hover:text-white hover:underline"
          >
            Use built-in
          </button>
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={() => input.current?.click()}
          className="shrink-0 rounded-md border border-white/20 bg-stone-800 px-2.5 py-1 font-semibold hover:bg-stone-700 disabled:opacity-40"
        >
          Upload CSV
        </button>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUpload(f);
            e.target.value = "";
          }}
        />
      </div>
      {info?.warnings.map((w) => (
        <div key={w} className="mt-1 text-amber-200/80">
          ⚠ {w}
        </div>
      ))}
    </div>
  );
}
