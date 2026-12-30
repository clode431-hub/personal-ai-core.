/**
 * Offline speech-to-text through a locally installed whisper.cpp CLI.
 * No hosted AI endpoint or cloud fallback is used.
 */
import { spawn } from "node:child_process";
import { access, stat } from "node:fs/promises";
import path from "node:path";

export type WhisperConfig = {
  binaryPath: string;
  modelPath: string;
  language: string;
  threads: number;
  timeoutMs: number;
};

export type WhisperResult = {
  text: string;
  language: string;
  duration: number;
};

const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
const MAX_OUTPUT_CHARS = 20_000;

export function getWhisperConfig(): WhisperConfig {
  const rawThreads = Number(process.env.WHISPER_THREADS ?? "4");
  const rawTimeout = Number(process.env.WHISPER_TIMEOUT_MS ?? "120000");
  return {
    binaryPath: process.env.WHISPER_CPP_BIN?.trim() || path.join(process.cwd(), ".local", "bin", process.platform === "win32" ? "whisper-cli.exe" : "whisper-cli"),
    modelPath: process.env.WHISPER_MODEL?.trim() || "models/ggml-base.bin",
    language: process.env.WHISPER_LANG?.trim() || "ru",
    threads: Number.isInteger(rawThreads) ? Math.min(16, Math.max(1, rawThreads)) : 4,
    timeoutMs: Number.isInteger(rawTimeout) ? Math.min(300_000, Math.max(5_000, rawTimeout)) : 120_000,
  };
}

export async function isWhisperAvailable(): Promise<boolean> {
  const config = getWhisperConfig();
  try {
    await access(config.modelPath);
    const model = await stat(config.modelPath);
    return model.isFile() && model.size > 0;
  } catch {
    return false;
  }
}

/**
 * Transcribes an existing server-side audio file. The caller owns and must
 * remove the temporary file. The CLI is invoked with an argument array,
 * never through a shell, so user input cannot become shell syntax.
 */
export async function transcribeWithWhisper(audioPath: string): Promise<WhisperResult> {
  const config = getWhisperConfig();
  const startedAt = Date.now();
  if (!(await isWhisperAvailable())) {
    throw new Error("Whisper model is not installed");
  }

  const resolvedAudioPath = path.resolve(audioPath);
  const audio = await stat(resolvedAudioPath);
  if (!audio.isFile() || audio.size < 16 || audio.size > MAX_AUDIO_BYTES) {
    throw new Error("Audio file is empty or exceeds the size limit");
  }

  return await new Promise<WhisperResult>((resolve, reject) => {
    const child = spawn(config.binaryPath, [
      "-m", path.resolve(config.modelPath),
      "-f", resolvedAudioPath,
      "-l", config.language,
      "-t", String(config.threads),
      "-nt",
    ], {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
      shell: false,
    });

    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (error?: Error, result?: WhisperResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(result!);
    };

    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      finish(new Error("Whisper transcription timed out"));
    }, config.timeoutMs);

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout = (stdout + chunk).slice(-MAX_OUTPUT_CHARS);
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk: string) => {
      stderr = (stderr + chunk).slice(-4_000);
    });
    child.on("error", () => finish(new Error("Whisper executable could not start")));
    child.on("close", (code) => {
      if (code !== 0) {
        finish(new Error(stderr.includes("not found")
          ? "Whisper executable is not installed"
          : "Whisper transcription failed"));
        return;
      }
      const text = stdout.trim().slice(0, MAX_OUTPUT_CHARS);
      if (!text) {
        finish(new Error("Whisper returned no transcript"));
        return;
      }
      finish(undefined, {
        text,
        language: config.language,
        duration: Date.now() - startedAt,
      });
    });
  });
}
