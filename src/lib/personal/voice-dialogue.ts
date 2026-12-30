/**
 * Voice dialogue bridge for Personal AI Core.
 * Connects speech recognition to dialogue engine and speech synthesis.
 */

import { transcribeWithWhisper, isWhisperAvailable, type WhisperResult } from "./whisper-local.ts";
import { synthesizeSpeech, type SpeechSynthesisResult } from "./speech-synthesis.ts";

export type VoiceDialogueRequest = {
  audioPath: string;
  sessionId: string;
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
    return { transcription: "", response: "Голосовой ввод недоступен", audio: null };
  }
  
  let transcription: WhisperResult;
  try {
    transcription = await transcribeWithWhisper(req.audioPath);
  } catch {
    return { transcription: "", response: "Не удалось распознать речь", audio: null };
  }
  
  if (!transcription.text) {
    return { transcription: "", response: "Речь не распознана", audio: null };
  }
  
  const response = `Получено: ${transcription.text}`;
  const synthesis = await synthesizeSpeech({ text: response, mood: "calm" });
  
  return {
    transcription: transcription.text,
    response,
    audio: synthesis.audio,
  };
}
