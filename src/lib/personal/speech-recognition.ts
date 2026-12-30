/**
 * Optional browser speech recognition adapter.
 * This adapter is browser-provided and may use a vendor service; it is not
 * the offline Whisper path used by the local transcription endpoint.
 */

export type SpeechRecognitionResult = {
  text: string;
  confidence: number;
  language: string;
};

export type SpeechRecognitionEngine = {
  name: string;
  isAvailable: () => Promise<boolean>;
  recognize: (audioData: ArrayBuffer) => Promise<SpeechRecognitionResult>;
};

type BrowserSpeechAlternative = { transcript: string; confidence: number };
type BrowserSpeechResult = ArrayLike<BrowserSpeechAlternative>;
type BrowserSpeechEvent = { results: ArrayLike<BrowserSpeechResult> };
type BrowserSpeechRecognition = {
  lang: string;
  onresult: ((event: BrowserSpeechEvent) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
};

export function createWebSpeechEngine(): SpeechRecognitionEngine {
  return {
    name: "web-speech",
    isAvailable: async () => {
      return typeof window !== "undefined" && "webkitSpeechRecognition" in window;
    },
    recognize: async () => {
      return new Promise((resolve, reject) => {
        if (typeof window === "undefined" || !("webkitSpeechRecognition" in window)) {
          reject(new Error("Speech recognition not available"));
          return;
        }
        const Constructor = (window as unknown as {
          webkitSpeechRecognition: new () => BrowserSpeechRecognition;
        }).webkitSpeechRecognition;
        const recognition = new Constructor();
        recognition.lang = "ru-RU";
        recognition.onresult = (event) => {
          const result = event.results[0];
          const alternative = result?.[0];
          if (!alternative) {
            reject(new Error("Speech recognition returned no result"));
            return;
          }
          resolve({
            text: alternative.transcript,
            confidence: alternative.confidence,
            language: "ru",
          });
        };
        recognition.onerror = () => reject(new Error("Recognition failed"));
        recognition.start();
      });
    },
  };
}

export async function recognizeSpeech(audioData: ArrayBuffer): Promise<SpeechRecognitionResult> {
  const engine = createWebSpeechEngine();
  if (!(await engine.isAvailable())) {
    return { text: "", confidence: 0, language: "ru" };
  }
  return engine.recognize(audioData);
}
