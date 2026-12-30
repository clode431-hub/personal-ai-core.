/**
 * Speech recognition interface for Personal AI Core.
 * Converts speech to text for voice input.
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
        const recognition = new (window as unknown as { webkitSpeechRecognition: new () => SpeechRecognition }).webkitSpeechRecognition();
        recognition.lang = "ru-RU";
        recognition.onresult = (event: SpeechRecognitionEvent) => {
          const result = event.results[0];
          resolve({
            text: result[0].transcript,
            confidence: result[0].confidence,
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
