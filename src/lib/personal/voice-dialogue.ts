/**
 * Voice dialogue bridge for Personal AI Core.
 *
 * Speech recognition is local (whisper.cpp). Recognized text is sent through
 * the same authenticated local-model gateway as typed chat. No hosted model
 * fallback is introduced here.
 */
import { transcribeWithWhisper, isWhisperAvailable } from "./whisper-local.ts";
import { generateWithLocalModel } from "./model-gateway.ts";

export type VoiceDialogueRequest = {
  audioPath: string;
  sessionId: string;
  history?: Array<{ role: "user" | "assistant"; text: string }>;
  memoryContext?: string;
};

export type VoiceDialogueResponse = {
  transcription: string;
  response: string;
  audio: ArrayBuffer | null;
};

export async function isVoiceDialogueAvailable(): Promise<boolean> {
  return isWhisperAvailable();
}

export async function processVoiceInput(req: VoiceDialogueRequest): Promise<VoiceDialogueResponse> {
  if (!(await isVoiceDialogueAvailable())) {
    throw new Error("Голосовой ввод недоступен: локальная модель Whisper не установлена.");
  }

  const transcription = await transcribeWithWhisper(req.audioPath);
  const question = transcription.text.trim();
  if (!question) {
    throw new Error("Whisper не смог распознать речь.");
  }

  // Use exactly the same dialogue gateway as text chat. The session identifier
  // is intentionally not treated as authentication; authMiddleware verifies
  // the caller independently.
  const reply = await generateWithLocalModel({
    data: {
      question,
      history: (req.history ?? []).slice(-64),
      ...(req.memoryContext ? { memoryContext: req.memoryContext } : {}),
    },
  });

  return {
    transcription: question,
    response: reply.text,
    // Playback belongs to the client voice layer, which already handles
    // Piper and device speech. Do not call a relative HTTP URL from the server.
    audio: null,
  };
}
