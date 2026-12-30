/**
 * Speech synthesis for Personal AI Core.
 * Converts text to speech using local voice engine.
 */

export type SpeechSynthesisRequest = {
  text: string;
  mood?: "calm" | "warm" | "joy" | "sad" | "firm";
  language?: string;
};

export type SpeechSynthesisResult = {
  audio: ArrayBuffer | null;
  format: string;
  duration: number;
};

export async function synthesizeSpeech(req: SpeechSynthesisRequest): Promise<SpeechSynthesisResult> {
  if (!req.text || req.text.length > 400) {
    return { audio: null, format: "wav", duration: 0 };
  }
  
  try {
    const response = await fetch("/api/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: req.text, mood: req.mood ?? "calm" }),
    });
    
    if (!response.ok) {
      return { audio: null, format: "wav", duration: 0 };
    }
    
    const audio = await response.arrayBuffer();
    return { audio, format: "wav", duration: audio.byteLength / 32000 };
  } catch {
    return { audio: null, format: "wav", duration: 0 };
  }
}

export function playAudio(audio: ArrayBuffer): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([audio], { type: "audio/wav" });
  const url = URL.createObjectURL(blob);
  const audioEl = new Audio(url);
  audioEl.play();
}
