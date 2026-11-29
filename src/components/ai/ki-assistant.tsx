"use client";

/**
 * HEDONIST KI everywhere: floating button + chat panel. Knows the open page
 * (recipe, wine, cooking step) and the library. Speech input (dictation) and
 * read-aloud for the cooking mode.
 */
import { Camera, Mic, MicOff, Send, Sparkles, Trash2, Volume2, VolumeX, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildLibrary, onOpenKi, useKiContext } from "@/lib/ai/context";
import type { ChatTurn } from "@/lib/ai/schemas";
import { useDB } from "@/lib/data/hooks";
import { useStock, useWines } from "@/lib/data/lists";
import { cn } from "@/lib/utils";

const GENERAL_PROMPTS = ["Was soll ich heute kochen?", "Welcher Wein aus meinem Keller passt zu Kalbfleisch?", "Plane mir ein Menü mit 3 Gängen aus meinem Kochbuch"];


type SpeechRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};
function speechRecognition(): SpeechRec | null {
  if (typeof window === "undefined") return null;
  const C = (window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec }).SpeechRecognition ??
    (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition;
  return C ? new C() : null;
}

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/[*#_]/g, ""));
  u.lang = "de-CH";
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith("de"));
  if (voice) u.voice = voice;
  window.speechSynthesis.speak(u);
}

export function KiAssistant() {
  const pathname = usePathname();
  const ctx = useKiContext();
  const db = useDB();
  const wines = useWines();
  const stock = useStock();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [readAloud, setReadAloud] = useState<boolean | null>(null);
  const threadKey = ctx?.label ?? "Allgemein";
  // One conversation per page context; kept while navigating.
  const [threads, setThreads] = useState<Record<string, ChatTurn[]>>({});
  const turns = useMemo(() => threads[threadKey] ?? [], [threads, threadKey]);
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const rec = useRef<SpeechRec | null>(null);
  const abort = useRef<AbortController | null>(null);
  const library = useMemo(() => buildLibrary(db, wines, stock), [db, wines, stock]);
  const speakOn = readAloud ?? !!ctx?.cooking;
  const canListen = useMemo(() => typeof window !== "undefined" && !!speechRecognition(), []);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [turns]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(
    () =>
      onOpenKi(({ question }) => {
        setOpen(true);
        if (question) setInput(question);
      }),
    [],
  );

  async function send(text = input) {
    const q = text.trim();
    if (!q || busy) return;
    const key = threadKey;
    const setTurns = (t: ChatTurn[]) => setThreads((all) => ({ ...all, [key]: t }));
    setInput("");
    setError(null);
    const next: ChatTurn[] = [...turns, { role: "user", content: q }];
    setTurns([...next, { role: "assistant", content: "" }]);
    setBusy(true);
    abort.current = new AbortController();
    let answer = "";
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ turns: next, context: ctx?.text ?? "", library, cooking: !!ctx?.cooking }),
        signal: abort.current.signal,
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? `Fehler ${res.status}`);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += dec.decode(value, { stream: true });
        setTurns([...next, { role: "assistant", content: answer }]);
      }
      if (speakOn && answer) speak(answer);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError((e as Error).message);
      setTurns(answer ? [...next, { role: "assistant", content: answer }] : next);
    } finally {
      setBusy(false);
    }
  }

  function toggleMic() {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const r = speechRecognition();
    if (!r) return;
    rec.current = r;
    r.lang = "de-CH";
    r.interimResults = true;
    r.continuous = false;
    let finalText = "";
    r.onresult = (e) => {
      const text = Array.from(e.results).map((x) => x[0].transcript).join(" ");
      setInput(text);
      if (e.results[e.results.length - 1].isFinal) finalText = text;
    };
    r.onend = () => {
      setListening(false);
      if (finalText.trim()) void send(finalText);
    };
    r.onerror = () => setListening(false);
    window.speechSynthesis?.cancel();
    setListening(true);
    r.start();
  }

  if (pathname.startsWith("/ai")) return null;
  const prompts = ctx?.prompts?.length ? ctx.prompts : GENERAL_PROMPTS;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-30 inline-flex h-14 items-center gap-2 rounded-full bg-inverse pl-4 pr-5 text-on-inverse shadow-lg shadow-black/20 transition hover:opacity-90 lg:bottom-8 lg:right-8 print:hidden"
        aria-label="HEDONIST KI öffnen"
      >
        <Sparkles className="size-5 text-gold" strokeWidth={1.7} />
        <span className="text-[14px] font-medium tracking-wide">{ctx?.cooking ? "Sous-Chef" : "HEDONIST KI"}</span>
      </button>

      <dialog
        ref={dialog}
        onClose={() => {
          setOpen(false);
          rec.current?.stop();
        }}
        onClick={(e) => e.target === dialog.current && setOpen(false)}
        aria-label="HEDONIST KI"
        className="m-0 mt-auto h-[88dvh] max-h-none w-full max-w-none rounded-t-2xl bg-background p-0 text-foreground backdrop:bg-black/35 sm:ml-auto sm:mt-0 sm:h-dvh sm:w-[440px] sm:rounded-none"
      >
        <div className="flex h-full flex-col">
          <header className="flex items-center gap-3 border-b border-line px-5 py-4">
            <Sparkles className="size-5 text-gold" strokeWidth={1.7} />
            <div className="min-w-0 flex-1">
              <p className="display text-xl leading-none">{ctx?.cooking ? "Sous-Chef" : "HEDONIST KI"}</p>
              <p className="mt-1 truncate text-[12px] text-muted">{ctx ? ctx.label : "Kochbuch, Weinkeller & Vorrat"}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setReadAloud(!speakOn);
                if (speakOn) window.speechSynthesis?.cancel();
              }}
              className={cn("inline-flex size-10 items-center justify-center rounded-full border", speakOn ? "border-accent text-accent-ink" : "border-line-strong text-muted")}
              aria-label={speakOn ? "Vorlesen aus" : "Antworten vorlesen"}
              title={speakOn ? "Antworten werden vorgelesen" : "Antworten vorlesen"}
            >
              {speakOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            </button>
            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  abort.current?.abort();
                  setThreads((all) => ({ ...all, [threadKey]: [] }));
                }}
                className="inline-flex size-10 items-center justify-center rounded-full border border-line-strong text-muted"
                aria-label="Gespräch löschen"
                title="Neues Gespräch"
              >
                <Trash2 className="size-4" />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} className="inline-flex size-10 items-center justify-center" aria-label="Schliessen">
              <X className="size-5" />
            </button>
          </header>

          <div ref={list} className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-5">
            {turns.length === 0 && (
              <div>
                <p className="text-[15px] leading-relaxed text-muted">
                  {ctx?.cooking
                    ? "Ich koche mit. Frag mich alles zum aktuellen Schritt – auch per Sprache."
                    : ctx
                      ? "Ich kenne, was du gerade offen hast, dein Kochbuch und deinen Keller. Was möchtest du wissen?"
                      : "Ich kenne dein Kochbuch, deinen Weinkeller und deine Vorräte. Frag mich, was du kochen, trinken oder planen möchtest."}
                </p>
                <div className="mt-4 flex flex-col items-start gap-2">
                  {prompts.map((p) => (
                    <button key={p} type="button" onClick={() => void send(p)} className="rounded-full border border-line-strong px-3.5 py-2 text-left text-[13.5px] hover:bg-sunken">
                      {p}
                    </button>
                  ))}
                  <Link href="/ai" onClick={() => setOpen(false)} className="inline-flex items-center gap-2 rounded-full border border-line-strong px-3.5 py-2 text-[13.5px] hover:bg-sunken">
                    <Camera className="size-4" /> Foto analysieren (Gericht, Wein, Rezept)
                  </Link>
                </div>
              </div>
            )}
            {turns.map((t, i) => (
              <div key={i} className={cn("max-w-[92%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-[15px] leading-relaxed", t.role === "user" ? "ml-auto bg-inverse text-on-inverse" : "bg-surface")}>
                {t.content || <span className="animate-pulse text-muted">denkt nach …</span>}
              </div>
            ))}
            {error && <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">{error}</p>}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="flex items-end gap-2 border-t border-line px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3"
          >
            {canListen && (
              <button
                type="button"
                onClick={toggleMic}
                className={cn("inline-flex size-12 shrink-0 items-center justify-center rounded-full border", listening ? "animate-pulse border-danger bg-danger-soft text-danger" : "border-line-strong")}
                aria-label={listening ? "Zuhören beenden" : "Sprechen"}
              >
                {listening ? <MicOff className="size-5" /> : <Mic className="size-5" />}
              </button>
            )}
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              placeholder={listening ? "Ich höre zu …" : ctx?.cooking ? "Frage zum Kochen …" : "Frage an HEDONIST KI …"}
              className="max-h-32 min-h-12 flex-1 resize-none rounded-2xl border border-line-strong bg-surface px-4 py-3 text-[15px]"
              aria-label="Nachricht"
            />
            <button type="submit" disabled={busy || !input.trim()} className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-[#f5f2eb] disabled:opacity-40" aria-label="Senden">
              <Send className="size-5" />
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
