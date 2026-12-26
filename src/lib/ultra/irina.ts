import { initialize, setVoice, getPhonemes } from "espeak-phonemizer";
import type { Mood } from "./voice";

type IdMap = Record<string, number[]>;

const SCALES: Record<Mood, [number, number, number]> = {
  calm: [0.32, 1.05, 0.4],
  warm: [0.58, 1.16, 0.66],
  joy: [0.8, 0.88, 0.92],
  sad: [0.16, 1.32, 0.2],
  firm: [0.2, 0.96, 0.26],
};

const VOLUME: Record<Mood, number> = {
  calm: 0.82,
  warm: 0.8,
  joy: 0.92,
  sad: 0.66,
  firm: 0.94,
};

type OrtTensor = { data: Float32Array };
type OrtSession = { run: (feeds: Record<string, unknown>) => Promise<Record<string, OrtTensor>> };
type OrtTensorCtor = new (type: string, data: unknown, dims: number[]) => unknown;

let ready: Promise<void> | null = null;
let idMap: IdMap | null = null;
let keys: string[] = [];
let session: OrtSession | null = null;
let Tensor: OrtTensorCtor | null = null;

async function boot(prefix: string) {
  if (!ready) {
    ready = (async () => {
      const base = `${prefix}/espeak`;
      await initialize(
        {
          wasm: `${base}/wasm/espeak-ng.wasm`,
          manifest: `${base}/data/manifest.json`,
          data: `${base}/data/data.data`,
          ru: `${base}/data/ru.data`,
        },
        true,
      );
      await setVoice("ru");
      const cfg = (await (await fetch(`${prefix}/voices/ru_RU-irina-medium.onnx.json`)).json()) as {
        phoneme_id_map: IdMap;
      };
      idMap = cfg.phoneme_id_map;
      keys = Object.keys(idMap).sort((a, b) => b.length - a.length);
      const ort = (await import("onnxruntime-web")) as {
        env: { wasm: { wasmPaths: string; numThreads: number; simd: boolean } };
        InferenceSession: {
          create: (url: string, opts: { executionProviders: string[] }) => Promise<OrtSession>;
        };
        Tensor: OrtTensorCtor;
      };
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.simd = true;
      ort.env.wasm.wasmPaths = `${prefix}/ort/`;
      Tensor = ort.Tensor;
      session = await ort.InferenceSession.create(`${prefix}/voices/ru_RU-irina-medium.onnx`, {
        executionProviders: ["wasm"],
      });
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  await ready;
}

function phonemeIds(text: string): number[] {
  const map = idMap;
  if (!map) throw new Error("voice map missing");
  const ids = [map["^"][0]];
  const push = (token: string) => {
    const row = map[token];
    if (row) ids.push(row[0], map["_"][0]);
  };
  for (const clause of getPhonemes(text)) {
    const s = clause.phonemes;
    let i = 0;
    while (i < s.length) {
      let hit = "";
      for (const key of keys) {
        if (key && s.startsWith(key, i)) {
          hit = key;
          break;
        }
      }
      if (!hit) {
        i += 1;
        continue;
      }
      push(hit);
      i += hit.length;
    }
    if (clause.terminator) push(clause.terminator);
  }
  ids.push(map["$"][0]);
  return ids;
}

function wavBlob(samples: Float32Array, rate: number, volume: number): Blob {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  const gain = (peak > 0.01 ? 0.9 / peak : 1) * volume;
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i] * gain));
    pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  const bytes = pcm.length * 2;
  const buf = new ArrayBuffer(44 + bytes);
  const view = new DataView(buf);
  const write = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, bytes, true);
  new Uint8Array(buf, 44).set(new Uint8Array(pcm.buffer));
  return new Blob([buf], { type: "audio/wav" });
}

export async function synthesizeIrina(text: string, mood: Mood, prefix: string): Promise<Blob> {
  await boot(prefix);
  const ids = phonemeIds(text.slice(0, 400));
  if (ids.length < 4 || !session || !Tensor) throw new Error("no phonemes");
  const scale = SCALES[mood] ?? SCALES.calm;
  const result = await session.run({
    input: new Tensor("int64", BigInt64Array.from(ids.map(BigInt)), [1, ids.length]),
    input_lengths: new Tensor("int64", BigInt64Array.from([BigInt(ids.length)]), [1]),
    scales: new Tensor("float32", Float32Array.from(scale), [3]),
  });
  const data = result.output?.data;
  if (!data || data.length < 1000) throw new Error("silent");
  return wavBlob(data, 22050, VOLUME[mood] ?? 0.82);
}
