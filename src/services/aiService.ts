import { GoogleGenAI, Modality, Type } from "@google/genai";
import { Language, ScriptEntry, VideoFile } from '../types';

let apiKey: string | null = null;

// This function fetches the API key from the main process once and caches it.
async function getApiKey() {
  if (apiKey) return apiKey;
  apiKey = await window.electronAPI.getApiKey();
  if (!apiKey) {
    throw new Error("API_KEY is not configured. Please create a .env file in the project root with API_KEY=your_key");
  }
  return apiKey;
}

// Utility functions for audio encoding/decoding as per Gemini Live API guidelines
function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

// Global instance of AudioContext for narration playback
let outputAudioContext: AudioContext | null = null;

// Ensure AudioContext is initialized once and resumed if necessary
const getAudioContext = () => {
  if (!outputAudioContext) {
    outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
  }
  if (outputAudioContext.state === 'suspended') {
    outputAudioContext.resume();
  }
  return outputAudioContext;
};

export const generateScriptAndTimestamps = async (
  videoFile: VideoFile, // Not directly used by Gemini for content analysis
  subtitleFile: File | null, // Not directly used by Gemini
  prompt: string,
  language: Language,
): Promise<ScriptEntry[]> => {
  console.log('Using Gemini API for script generation...');
  const key = await getApiKey();
  const ai = new GoogleGenAI({ apiKey: key });

  const model = "gemini-2.5-flash";

  const scriptSchema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        id: { type: Type.STRING, description: 'A unique identifier for the script entry.' },
        startTime: { type: Type.STRING, description: 'Start time in HH:MM:SS format.' },
        endTime: { type: Type.STRING, description: 'End time in HH:MM:SS format.' },
        text: { type: Type.STRING, description: 'The script text for this segment, optionally in mixed language.' },
      },
      required: ['id', 'startTime', 'endTime', 'text'],
    },
  };

  const systemInstruction = `You are a video script generator. Based on the user's prompt, create a concise script broken into segments with start and end times. The times are conceptual and should be sequential. Ensure the language mix requested is reflected. Provide output as a JSON array of objects.`;

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: [{
        parts: [{
          text: `Generate a script for a video based on the following prompt, focusing on a ${language} summary, and suggesting conceptual time segments (HH:MM:SS). ${prompt}`
        }]
      }],
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: scriptSchema,
        temperature: 0.8,
      },
    });

    const jsonStr = response.text.trim();
    const generatedScript: ScriptEntry[] = JSON.parse(jsonStr);
    return generatedScript.map((entry, index) => ({ ...entry, id: (index + 1).toString() }));

  } catch (error) {
    console.error('Error calling Gemini API for script generation:', error);
    return [
      { id: '1', startTime: '00:00:05', endTime: '00:00:20', text: `Failed to generate script: ${(error as Error).message}. Here's a default in ${language}.` },
      { id: '2', startTime: '00:00:25', endTime: '00:00:40', text: `This is a fallback script due to an API error. Please try again.` },
    ];
  }
};

export const generateNarrationAudio = async (
  scriptText: string,
  language: Language,
): Promise<Blob> => {
  console.log('Using Gemini API for narration generation (Text-to-Speech)...');
  const key = await getApiKey();
  const ai = new GoogleGenAI({ apiKey: key });
  const model = "gemini-2.5-flash-preview-tts";

  let voiceName = 'Kore'; // Default
  if (language === 'Hindi') voiceName = 'Puck';
  else if (language === 'Telugu') voiceName = 'Charon';

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: [{ parts: [{ text: scriptText }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName } },
        },
      },
    });

    const base64EncodedAudioString = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64EncodedAudioString) throw new Error('No audio data received.');

    const audioContext = getAudioContext();
    const decodedBytes = decode(base64EncodedAudioString);
    const audioBuffer = await decodeAudioData(decodedBytes, audioContext, 24000, 1);
    return audioBufferToWavBlob(audioBuffer, 24000, 1);

  } catch (error) {
    console.error('Error calling Gemini API for narration audio generation:', error);
    const dummyAudioBase64 = "UklGRiQAAABXQVZFZm10IBAAAAABAAEARJxAAAEAAAAAAAAAAAAAAAAAAADuJgYA"; // Silent WAV
    const byteCharacters = atob(dummyAudioBase64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: 'audio/wav' });
  }
};

function audioBufferToWavBlob(audioBuffer: AudioBuffer, sampleRate: number, numChannels: number): Blob {
  const numOfChan = numChannels;
  const samples = audioBuffer.getChannelData(0);
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 32 + samples.length * 2, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numOfChan, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numOfChan * 2, true);
  view.setUint16(32, numOfChan * 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, 'data');
  view.setUint32(40, samples.length * 2, true);
  floatTo16BitPCM(view, 44, samples);
  return new Blob([view], { type: 'audio/wav' });
}
function writeString(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}
function floatTo16BitPCM(output: DataView, offset: number, input: Float32Array) {
  for (let i = 0; i < input.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, input[i]));
    output.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
  }
}

export const generateSubtitles = async (
  scriptEntries: ScriptEntry[]
): Promise<string[]> => {
  console.log('Generating subtitles from existing script entries...');
  return scriptEntries.map(entry => `[${entry.startTime}-${entry.endTime}] ${entry.text}`);
};
