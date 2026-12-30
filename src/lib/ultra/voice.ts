import { synthesizeIrina } from "./irina";
import { playBlob, playThroat, primeThroat, stopThroat, type Timbre } from "./throat";
import { previewPathPrefix } from "../preview-path-prefix";

export type { Timbre };
export type Mood = "calm" | "warm" | "joy" | "sad" | "firm";

type Recog = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type RecogCtor = new () => Recog;

function ctor(): RecogCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & { SpeechRecognition?: RecogCtor; webkitSpeechRecognition?: RecogCtor };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function canListen(): boolean {
  return ctor() !== null;
}

export function listenOnce(
  onText: (text: string, final: boolean) => void,
  onEnd: () => void,
  continuous = false,
): { stop: () => void } | null {
  const C = ctor();
  if (!C) return null;
  const rec = new C();
  rec.lang = "ru-RU";
  rec.continuous = continuous;
  rec.interimResults = true;
  rec.onresult = (ev) => {
    let text = "";
    let final = false;
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      text += ev.results[i][0].transcript;
      if (ev.results[i].isFinal) final = true;
    }
    onText(text.trim(), final);
  };
  rec.onerror = () => onEnd();
  rec.onend = () => onEnd();
  try {
    rec.start();
  } catch {
    onEnd();
    return null;
  }
  return {
    stop: () => {
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
    },
  };
}

function spokenForm(text: string): string[] {
  const stripped = text
    .replace(/```[\s\S]*?```/g, " Дальше идёт код, я его не читаю. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/[*_#>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const parts = stripped
    .split(/(?<=[.!?…])\s+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 3);
  return parts.length ? parts : [];
}



let voiceApiAvailable: boolean | null = null;

async function checkVoiceApi(): Promise<boolean> {
  if (voiceApiAvailable !== null) return voiceApiAvailable;
  try {
    const prefix = previewPathPrefix(window.location.hostname, window.location.pathname) ?? "";
    const res = await fetch(`${prefix}/api/voice`, { method: "HEAD" });
    voiceApiAvailable = res.ok;
  } catch {
    voiceApiAvailable = false;
  }
  return voiceApiAvailable;
}

let epoch = 0;
let flight: AbortController | null = null;

function routeToSpeaker() {
  primeThroat();
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  try {
    if (nav.audioSession) nav.audioSession.type = "playback";
  } catch {
    /* older browsers have no audio session */
  }
}

export function speak(text: string, timbre: Timbre, onEnd: () => void, mood: Mood = "calm"): { cancel: () => void } {
  const parts = spokenForm(text);
  if (!parts.length) {
    onEnd();
    return { cancel: () => undefined };
  }
  const line = parts.join(" ");
  const token = ++epoch;
  flight?.abort();
  const ac = new AbortController();
  flight = ac;
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* no synth */
  }
  stopThroat();
  routeToSpeaker();
  const prefix = previewPathPrefix(window.location.hostname, window.location.pathname) ?? "";
  let handle: { cancel: () => void } = { cancel: () => undefined };
  const finish = () => {
    if (token === epoch) onEnd();
  };
  fetch(`${prefix}/api/voice`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: line.slice(0, 400), mood }),
    signal: ac.signal,
  })
    .then(async (res) => {
      if (!res.ok || token !== epoch) throw new Error("voice unavailable");
      const type = res.headers.get("content-type") ?? "";
      if (!type.includes("wav") && !type.includes("audio") && !type.includes("octet-stream")) {
        throw new Error("not audio");
      }
      return res.blob();
    })
    .then((blob) => {
      if (token !== epoch || blob.size < 1000) return;
      handle = playBlob(blob, finish);
    })
    .catch(async () => {
      if (token !== epoch || ac.signal.aborted) return;
      try {
        const blob = await synthesizeIrina(line, mood, prefix);
        if (token !== epoch || ac.signal.aborted || blob.size < 1000) return;
        handle = playBlob(blob, finish);
      } catch {
        if (token !== epoch || ac.signal.aborted) return;
        handle = playThroat(line, timbre, finish);
      }
    });
  return {
    cancel: () => {
      ac.abort();
      handle.cancel();
      stopThroat();
    },
  };
}

export function stopSpeech() {
  epoch += 1;
  stopThroat();
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* no synth */
  }
}

export function primeVoice() {
  routeToSpeaker();
}

export function warmVoices() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener("voiceschanged", () => {
    window.speechSynthesis.getVoices();
  });
}
