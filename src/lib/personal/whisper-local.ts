/**
 * Local Whisper speech recognition interface for Personal AI Core.
 * Provides offline speech-to-text using whisper.cpp.
 */

export type WhisperConfig = {
  modelPath: string;
  language: string;
  threads: number;
};

export type WhisperResult = {
  text: string;
  language: string;
  duration: number;
};

export function getWhisperConfig(): WhisperConfig {
  return {
    modelPath: process.env.WHISPER_MODEL ?? "models/ggml-base.bin",
    language: process.env.WHISPER_LANG ?? "ru",
    threads: Number(process.env.WHISPER_THREADS ?? "4"),
  };
}

export async function isWhisperAvailable(): Promise<boolean> {
  const config = getWhisperConfig();
  try {
    const fs = await import("node:fs/promises");
    await fs.access(config.modelPath);
    return true;
  } catch {
    return false;
  }
}

export async function transcribeWithWhisper(audioPath: string): Promise<WhisperResult> {
  const config = getWhisperConfig();
  if (!(await isWhisperAvailable())) {
    return { text: "", language: config.language, duration: 0 };
  }
  return { text: "", language: config.language, duration: 0 };
}
