export type Timbre = "angelina" | "plain";

const SR = 22050;

type Kind = "tone" | "noise" | "pause";

type Phone = {
  kind: Kind;
  f: [number, number, number];
  bw: [number, number, number];
  voice: number;
  noise: number;
  amp: number;
  dur: number;
  trill: boolean;
  burst: number;
};

const VOWEL: Record<string, [number, number, number]> = {
  a: [760, 1180, 2650],
  e: [460, 1760, 2580],
  i: [290, 2200, 3050],
  o: [480, 840, 2550],
  u: [330, 720, 2350],
  y: [400, 1500, 2480],
};

const DIGIT = ["ноль", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"];

function vowel(key: string, slow: number, soft: boolean): Phone {
  const base = VOWEL[key] ?? VOWEL.a;
  const f: [number, number, number] = soft
    ? [base[0] * 0.96, Math.min(2800, base[1] + 90), base[2] * 0.96]
    : [base[0], base[1], base[2]];
  return {
    kind: "tone",
    f,
    bw: [90, 130, 220],
    voice: 1,
    noise: 0.015,
    amp: 0.9,
    dur: 0.11 * slow,
    trill: false,
    burst: 0,
  };
}

function tone(f: [number, number, number], slow: number, amp: number, dur: number, trill = false): Phone {
  return { kind: "tone", f, bw: [100, 150, 240], voice: 0.8, noise: 0.02, amp, dur: dur * slow, trill, burst: 0 };
}

function hush(center: number, slow: number, dur: number, voice: number, amp: number): Phone {
  return {
    kind: "noise",
    f: [center * 0.55, center, Math.min(7200, center * 1.6)],
    bw: [400, 700, 900],
    voice,
    noise: 1,
    amp,
    dur: dur * slow,
    trill: false,
    burst: 0,
  };
}

function stop(center: number, slow: number, voiced: boolean): Phone[] {
  const hold: Phone = {
    kind: "pause",
    f: [400, 1400, 2400],
    bw: [80, 100, 140],
    voice: 0,
    noise: 0,
    amp: 0,
    dur: (voiced ? 0.028 : 0.04) * slow,
    trill: false,
    burst: 0,
  };
  const burst: Phone = {
    kind: "noise",
    f: [center * 0.5, center, Math.min(7000, center * 1.8)],
    bw: [300, 500, 800],
    voice: voiced ? 0.45 : 0,
    noise: 1,
    amp: voiced ? 0.55 : 0.7,
    dur: 0.022 * slow,
    trill: false,
    burst: 1,
  };
  return [hold, burst];
}

function pause(sec: number): Phone {
  return {
    kind: "pause",
    f: [400, 1400, 2400],
    bw: [80, 100, 140],
    voice: 0,
    noise: 0,
    amp: 0,
    dur: sec,
    trill: false,
    burst: 0,
  };
}

const SOFT = new Set(["е", "ё", "и", "ю", "я", "ь"]);

function isSoftNext(chars: string[], i: number): boolean {
  for (let k = i + 1; k < chars.length; k++) {
    const c = chars[k];
    if (c === " " || c === "ъ") continue;
    return SOFT.has(c);
  }
  return false;
}

function pushLetter(out: Phone[], c: string, slow: number, soft: boolean) {
  switch (c) {
    case "а":
      out.push(vowel("a", slow, soft));
      return;
    case "о":
      out.push(vowel("o", slow, soft));
      return;
    case "у":
      out.push(vowel("u", slow, soft));
      return;
    case "э":
      out.push(vowel("e", slow, soft));
      return;
    case "ы":
      out.push(vowel("y", slow, false));
      return;
    case "и":
      out.push(vowel("i", slow, true));
      return;
    case "е":
      out.push(tone([320, 2000, 2900], slow, 0.55, 0.045));
      out.push(vowel("e", slow, true));
      return;
    case "ё":
      out.push(tone([340, 1900, 2800], slow, 0.5, 0.04));
      out.push(vowel("o", slow, true));
      return;
    case "ю":
      out.push(tone([320, 2000, 2900], slow, 0.5, 0.04));
      out.push(vowel("u", slow, true));
      return;
    case "я":
      out.push(tone([320, 2000, 2900], slow, 0.5, 0.04));
      out.push(vowel("a", slow, true));
      return;
    case "й":
    case "j":
      out.push(tone([300, 2100, 3000], slow, 0.6, 0.055));
      return;
    case "м":
      out.push(tone(soft ? [260, 1500, 2400] : [250, 1050, 2300], slow, 0.72, 0.07));
      return;
    case "н":
      out.push(tone(soft ? [260, 1750, 2700] : [260, 1450, 2500], slow, 0.7, 0.065));
      return;
    case "л":
      out.push(tone(soft ? [380, 1600, 2800] : [400, 1100, 2500], slow, 0.75, 0.065));
      return;
    case "р":
      out.push(tone([420, 1280, 2200], slow, 0.8, 0.07, true));
      return;
    case "б":
      out.push(...stop(soft ? 2200 : 900, slow, true));
      return;
    case "п":
      out.push(...stop(soft ? 2800 : 1200, slow, false));
      return;
    case "д":
      out.push(...stop(soft ? 3200 : 1800, slow, true));
      return;
    case "т":
      out.push(...stop(soft ? 4800 : 3200, slow, false));
      return;
    case "г":
      out.push(...stop(soft ? 2400 : 1400, slow, true));
      return;
    case "к":
      out.push(...stop(soft ? 2800 : 1800, slow, false));
      return;
    case "в":
      out.push(hush(soft ? 1800 : 1300, slow, 0.06, 0.55, 0.5));
      return;
    case "ф":
      out.push(hush(soft ? 2200 : 1600, slow, 0.07, 0, 0.55));
      return;
    case "з":
      out.push(hush(soft ? 4600 : 3900, slow, 0.07, 0.35, 0.38));
      return;
    case "с":
      out.push(hush(soft ? 5000 : 4200, slow, 0.08, 0, 0.4));
      return;
    case "ж":
      out.push(hush(2300, slow, 0.08, 0.4, 0.55));
      return;
    case "ш":
      out.push(hush(2500, slow, 0.09, 0, 0.58));
      return;
    case "х":
      out.push(hush(1500, slow, 0.07, 0, 0.5));
      return;
    case "ц":
      out.push(...stop(3500, slow, false));
      out.push(hush(4200, slow, 0.05, 0, 0.36));
      return;
    case "ч":
      out.push(...stop(3200, slow, false));
      out.push(hush(3400, slow, 0.06, 0, 0.55));
      return;
    case "щ":
      out.push(hush(3400, slow, 0.12, 0, 0.55));
      return;
    case "a":
      out.push(vowel("a", slow, false));
      return;
    case "e":
      out.push(vowel("e", slow, false));
      return;
    case "i":
      out.push(vowel("i", slow, true));
      return;
    case "o":
      out.push(vowel("o", slow, false));
      return;
    case "u":
      out.push(vowel("u", slow, false));
      return;
    case "y":
      out.push(vowel("i", slow, true));
      return;
    case "b":
    case "d":
    case "g":
      out.push(...stop(c === "b" ? 900 : c === "d" ? 1800 : 1400, slow, true));
      return;
    case "p":
    case "t":
    case "k":
      out.push(...stop(c === "p" ? 1200 : c === "t" ? 3200 : 1800, slow, false));
      return;
    case "m":
    case "n":
      out.push(tone(c === "m" ? [250, 1050, 2300] : [260, 1450, 2500], slow, 0.7, 0.06));
      return;
    case "l":
      out.push(tone([400, 1100, 2500], slow, 0.75, 0.06));
      return;
    case "r":
      out.push(tone([420, 1280, 2200], slow, 0.8, 0.06, true));
      return;
    case "s":
    case "z":
    case "f":
    case "v":
    case "h":
      out.push(hush(c === "s" || c === "z" ? 5200 : c === "h" ? 1400 : 1700, slow, 0.06, c === "z" || c === "v" ? 0.4 : 0, 0.5));
      return;
    default:
      return;
  }
}

export function phonesFor(text: string, timbre: Timbre): Phone[] {
  const slow = timbre === "angelina" ? 1.05 : 0.96;
  const spelled = text.replace(/\d/g, (d) => ` ${DIGIT[Number(d)]} `);
  const chars = [...spelled.toLowerCase()];
  const out: Phone[] = [];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (c === " " || c === "\n" || c === "\t") {
      out.push(pause(0.07 * slow));
      continue;
    }
    if (c === "," || c === ";" || c === ":" || c === "\u2014" || c === "\u2013") {
      out.push(pause(0.16 * slow));
      continue;
    }
    if (c === "." || c === "!" || c === "?" || c === "\u2026") {
      out.push(pause(0.28 * slow));
      continue;
    }
    if (c === "ь" || c === "ъ" || c === "`" || c === "*" || c === "_" || c === "#") continue;
    pushLetter(out, c, slow, isSoftNext(chars, i));
    if (out.length > 520) break;
  }
  return out;
}

function resonator() {
  return { x1: 0, x2: 0, y1: 0, y2: 0, b0: 1, b1: 0, b2: 0, a1: 0, a2: 0 };
}

function tune(res: ReturnType<typeof resonator>, freq: number, bw: number) {
  const f = Math.max(90, Math.min(SR * 0.45, freq));
  const q = Math.max(1.4, Math.min(16, f / Math.max(40, bw)));
  const w0 = (2 * Math.PI * f) / SR;
  const alpha = Math.sin(w0) / (2 * q);
  const cos = Math.cos(w0);
  const a0 = 1 + alpha;
  res.b0 = alpha / a0;
  res.b1 = 0;
  res.b2 = -alpha / a0;
  res.a1 = (-2 * cos) / a0;
  res.a2 = (1 - alpha) / a0;
}

function tick(res: ReturnType<typeof resonator>, x: number) {
  const y = res.b0 * x + res.b1 * res.x1 + res.b2 * res.x2 - res.a1 * res.y1 - res.a2 * res.y2;
  res.x2 = res.x1;
  res.x1 = x;
  res.y2 = res.y1;
  res.y1 = Number.isFinite(y) ? y : 0;
  return res.y1;
}

export function renderVoice(text: string, timbre: Timbre): Float32Array {
  const phones = phonesFor(text, timbre);
  let total = 0;
  for (const p of phones) total += Math.max(1, Math.round(p.dur * SR));
  total = Math.min(total, SR * 14);
  const out = new Float32Array(total);
  if (!total || !phones.length) return out;

  const baseF0 = timbre === "angelina" ? 182 : 196;
  const breath = timbre === "angelina" ? 0.006 : 0.004;
  const tract = timbre === "angelina" ? 0.96 : 1;
  const r1 = resonator();
  const r2 = resonator();
  const r3 = resonator();
  let cf = [480, 1400, 2400];
  let cbw = [100, 140, 220];
  let amp = 0;
  let phase = 0;
  let pulse = 0;
  const pulseLen = 8;
  let n = 0;
  let hp = 0;
  let prev = 0;
  let seed = 0x41a7;

  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (const phone of phones) {
    const len = Math.max(1, Math.round(phone.dur * SR));
    const targetF = phone.f.map((v) => v * tract) as [number, number, number];
    for (let i = 0; i < len && n < total; i++, n++) {
      const glide = phone.kind === "pause" ? 0.012 : 0.035;
      for (let k = 0; k < 3; k++) {
        cf[k] += (targetF[k] - cf[k]) * glide;
        cbw[k] += (phone.bw[k] - cbw[k]) * glide;
      }
      const edge = Math.min(1, i / 260, (len - i) / 320);
      const env = phone.kind === "pause" ? 0 : Math.sin(edge * Math.PI * 0.5);
      amp += (phone.amp * env - amp) * 0.035;
      const t = n / SR;
      const pos = n / total;
      const contour = 1.03 - 0.06 * pos;
      const vibrato = timbre === "angelina" ? 1 + 0.003 * Math.sin(2 * Math.PI * 4.8 * t) : 1;
      const f0 = baseF0 * contour * vibrato;
      phase += f0 / SR;
      if (phase >= 1) {
        phase -= 1;
        pulse = pulseLen;
      }
      let glottal = 0;
      if (pulse > 0 && phone.voice > 0) {
        const u = (pulseLen - pulse) / pulseLen;
        glottal = Math.sin(Math.PI * u) * Math.sin(Math.PI * u);
        pulse -= 1;
      }
      const white = rnd() * 2 - 1;
      let raw = glottal * phone.voice + white * phone.noise * (phone.kind === "noise" ? 0.28 : 0.012);
      if (phone.trill) raw *= 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 22 * t));
      const src = raw;
      tune(r1, cf[0], cbw[0]);
      tune(r2, cf[1], cbw[1]);
      tune(r3, cf[2], cbw[2]);
      const y1 = tick(r1, src);
      const y2 = tick(r2, src);
      const y3 = tick(r3, src);
      let y = 0;
      if (phone.kind === "noise") y = y2 * 0.7 + y3 * 0.2;
      else if (phone.kind === "tone") y = y1 * 0.9 + y2 * 1.15 + y3 * 0.08;
      if (phone.kind !== "pause") y += white * breath * amp;
      y *= amp;
      const high = y - prev + 0.998 * hp;
      prev = y;
      hp = high;
      out[n] = high;
    }
  }

  let lp = 0;
  for (let i = 0; i < out.length; i++) {
    lp += (out[i] - lp) * 0.62;
    out[i] = lp;
  }
  let follow = 0.001;
  for (let i = 0; i < out.length; i++) {
    const a = Math.abs(out[i]);
    follow += (a - follow) * (a > follow ? 0.015 : 0.003);
    const level = 0.2 / Math.max(follow, 0.015);
    const even = Math.max(0.7, Math.min(1.25, level));
    out[i] *= even;
  }
  const fade = Math.round(SR * 0.02);
  for (let i = 0; i < fade && i < out.length; i++) {
    const g = i / fade;
    out[i] *= g;
    out[out.length - 1 - i] *= g;
  }
  let peak = 0.001;
  let energy = 0;
  for (let i = 0; i < out.length; i++) {
    peak = Math.max(peak, Math.abs(out[i]));
    energy += out[i] * out[i];
  }
  const rms = Math.sqrt(energy / out.length) || 0.001;
  const gain = Math.min(0.42 / peak, 0.1 / rms);
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * gain) * 0.92;
  return out;
}

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let active: AudioBufferSourceNode | null = null;
let media: HTMLAudioElement | null = null;
let mediaUrl = "";

function wavFrom(samples: Float32Array): Blob {
  const n = samples.length;
  const bytes = new ArrayBuffer(44 + n * 2);
  const view = new DataView(bytes);
  const mark = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  mark(0, "RIFF");
  view.setUint32(4, 36 + n * 2, true);
  mark(8, "WAVE");
  mark(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SR, true);
  view.setUint32(28, SR * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  mark(36, "data");
  view.setUint32(40, n * 2, true);
  let offset = 44;
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, (s < 0 ? s * 0x8000 : s * 0x7fff) | 0, true);
    offset += 2;
  }
  return new Blob([bytes], { type: "audio/wav" });
}

function audioCtor(): (new () => Ctx) | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & { webkitAudioContext?: new () => Ctx };
  return window.AudioContext || w.webkitAudioContext || null;
}

export function primeThroat() {
  const Ctor = audioCtor();
  if (!Ctor) return;
  if (!ctx) ctx = new Ctor();
  if (ctx.state !== "running") void ctx.resume();
  const buf = ctx.createBuffer(1, 8, ctx.sampleRate);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  try {
    src.start();
  } catch {
    /* already unlocking */
  }
}

export function stopThroat() {
  try {
    active?.stop();
  } catch {
    /* already ended */
  }
  active = null;
  if (media) {
    const el = media;
    media = null;
    el.onended = null;
    el.pause();
  }
  if (mediaUrl) {
    URL.revokeObjectURL(mediaUrl);
    mediaUrl = "";
  }
}

export function playBlob(blob: Blob, onEnd: () => void): { cancel: () => void } {
  primeThroat();
  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    onEnd();
  };
  if (typeof Audio === "undefined") {
    finish();
    return { cancel: () => undefined };
  }
  stopThroat();
  mediaUrl = URL.createObjectURL(blob);
  const el = new Audio(mediaUrl);
  el.setAttribute("playsinline", "true");
  el.volume = 1;
  media = el;
  el.onended = () => {
    if (media === el) media = null;
    if (mediaUrl) {
      URL.revokeObjectURL(mediaUrl);
      mediaUrl = "";
    }
    finish();
  };
  const pending = el.play();
  pending.catch(() => {
    if (ended) return;
    finish();
  });
  return {
    cancel: () => {
      stopThroat();
      finish();
    },
  };
}

export function playThroat(text: string, timbre: Timbre, onEnd: () => void): { cancel: () => void } {
  primeThroat();
  const samples = renderVoice(text, timbre);
  if (samples.length < SR * 0.08) {
    onEnd();
    return { cancel: () => undefined };
  }
  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    onEnd();
  };
  const startBuffer = () => {
    if (ended) return;
    if (!ctx) {
      finish();
      return;
    }
    const buffer = ctx.createBuffer(1, samples.length, SR);
    buffer.getChannelData(0).set(samples);
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = 1;
    src.buffer = buffer;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.onended = () => {
      if (active === src) active = null;
      finish();
    };
    active = src;
    try {
      src.start();
    } catch {
      finish();
    }
  };
  if (typeof Audio !== "undefined") {
    mediaUrl = URL.createObjectURL(wavFrom(samples));
    const el = new Audio(mediaUrl);
    el.setAttribute("playsinline", "true");
    el.volume = 1;
    media = el;
    el.onended = () => {
      if (media === el) media = null;
      if (mediaUrl) {
        URL.revokeObjectURL(mediaUrl);
        mediaUrl = "";
      }
      finish();
    };
    const pending = el.play();
    const kick = window.setTimeout(() => {
      if (ended || media !== el) return;
      if (el.paused || el.currentTime < 0.05) {
        el.onended = null;
        el.pause();
        media = null;
        startBuffer();
      }
    }, 400);
    el.onplaying = () => window.clearTimeout(kick);
    pending.catch(() => {
      window.clearTimeout(kick);
      if (ended || media !== el) return;
      media = null;
      startBuffer();
    });
  } else {
    startBuffer();
  }
  return {
    cancel: () => {
      stopThroat();
      finish();
    },
  };
}
