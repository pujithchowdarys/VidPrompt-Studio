import { GoogleGenAI, Modality, Type } from "@google/genai";
import { Language, ScriptEntry, VideoFile, CustomBlob } from '../types';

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
  // Check if context is suspended (e.g., after user interaction)
  if (outputAudioContext.state === 'suspended') {
    outputAudioContext.resume();
  }
  return outputAudioContext;
};


// This service integrates with the Google Gemini API for AI operations.

export const generateScriptAndTimestamps = async (
  videoFile: VideoFile, // Not directly used by Gemini for content analysis, but kept for interface consistency
  subtitleFile: File | null, // Not directly used by Gemini
  prompt: string,
  language: Language,
): Promise<ScriptEntry[]> => {
  console.log('Using Gemini API for script generation and conceptual timestamp detection...');
  // Initialize GoogleGenAI with API Key from environment variables
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  if (!process.env.API_KEY) {
    throw new Error("API_KEY is not configured. Please ensure it is set in your environment.");
  }

  // Model selection: gemini-2.5-flash for general text tasks
  const model = "gemini-2.5-flash";

  // Define the schema for the expected JSON output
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
      propertyOrdering: ['id', 'startTime', 'endTime', 'text'],
    },
  };

  const systemInstruction = `You are a video script generator. Based on the user's prompt, create a concise script broken into segments with start and end times. The times are conceptual and should be sequential, representing arbitrary video segments. Ensure the language mix requested by the user is reflected in the script text. Provide output as a JSON array of objects.`;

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
        temperature: 0.8, // Allow some creativity
        topK: 64,
        topP: 0.95,
      },
    });

    const jsonStr = response.text.trim();
    console.log("Gemini raw response:", jsonStr);

    // Attempt to parse JSON response
    const generatedScript: ScriptEntry[] = JSON.parse(jsonStr);

    // Assign IDs if not perfectly generated or re-index for safety
    return generatedScript.map((entry, index) => ({
      ...entry,
      id: (index + 1).toString(), // Ensure unique and sequential IDs
    }));

  } catch (error) {
    console.error('Error calling Gemini API for script generation:', error);
    // Fallback to dummy data on error
    const fallbackScript: ScriptEntry[] = [
      { id: '1', startTime: '00:00:05', endTime: '00:00:20', text: `Failed to generate script: ${(error as Error).message}. Here's a default in ${language}.` },
      { id: '2', startTime: '00:00:25', endTime: '00:00:40', text: `This is a fallback script due to an API error. Please try again.` },
    ];
    return fallbackScript;
  }
};

export const generateNarrationAudio = async (
  scriptText: string,
  language: Language, // Language can influence TTS voice selection
): Promise<Blob> => {
  console.log('Using Gemini API for narration generation (Text-to-Speech)...');

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  if (!process.env.API_KEY) {
    throw new Error("API_KEY is not configured. Please ensure it is set in your environment.");
  }

  const model = "gemini-2.5-flash-preview-tts"; // Text-to-Speech model

  // Simple mapping for voice selection based on language (can be more sophisticated)
  let voiceName = 'Kore'; // Default for English
  if (language === 'Hindi') {
    voiceName = 'Puck';
  } else if (language === 'Telugu') {
    voiceName = 'Charon';
  } // 'Mixed' might still use a primary language voice

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: [{ parts: [{ text: scriptText }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voiceName },
          },
          // You could also add pitch, speakingRate here if needed.
        },
      },
    });

    const base64EncodedAudioString =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

    if (!base64EncodedAudioString) {
      throw new Error('No audio data received from Gemini TTS.');
    }

    // Decode the base64 raw PCM data to an AudioBuffer
    const audioContext = getAudioContext();
    const decodedBytes = decode(base64EncodedAudioString);
    const audioBuffer = await decodeAudioData(decodedBytes, audioContext, 24000, 1); // Sample rate and channels as per Gemini TTS

    // Convert AudioBuffer back to a playable Blob (e.g., WAV for browser compatibility)
    // This is a workaround as raw PCM directly isn't easily playable by HTMLAudioElement
    // A more robust solution for HTMLAudioElement would be to encode to WAV or MP3 client-side
    // For now, we simulate by creating a WAV header.
    const wavBlob = audioBufferToWavBlob(audioBuffer, 24000, 1);
    return wavBlob;

  } catch (error) {
    console.error('Error calling Gemini API for narration audio generation:', error);
    // Return a silent dummy audio blob on error
    const dummyAudioBase64 = "UklGRiQAAABXQVZFZm10IBAAAAABAAEARJxAAAEAAAAAAAAAAAAAAAAAAADuJgYA"; // A very short, mostly silent WAV
    const byteCharacters = atob(dummyAudioBase64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const audioBlob = new Blob([byteArray], { type: 'audio/wav' });
    return audioBlob;
  }
};

// Helper function to convert AudioBuffer to WAV Blob
function audioBufferToWavBlob(audioBuffer: AudioBuffer, sampleRate: number, numChannels: number): Blob {
  const numOfChan = numChannels;
  const samples = audioBuffer.getChannelData(0); // Assuming mono for now from Gemini TTS
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  /* RIFF identifier */
  writeString(view, 0, 'RIFF');
  /* file length */
  view.setUint32(4, 32 + samples.length * 2, true);
  /* RIFF type */
  writeString(view, 8, 'WAVE');
  /* format chunk identifier */
  writeString(view, 12, 'fmt ');
  /* format chunk length */
  view.setUint32(16, 16, true);
  /* sample format (raw PCM) */
  view.setUint16(20, 1, true);
  /* channel count */
  view.setUint16(22, numOfChan, true);
  /* sample rate */
  view.setUint32(24, sampleRate, true);
  /* byte rate (sample rate * block align) */
  view.setUint32(28, sampleRate * numOfChan * 2, true);
  /* block align (channel count * bytes per sample) */
  view.setUint16(32, numOfChan * 2, true);
  /* bits per sample */
  view.setUint16(34, 16, true);
  /* data chunk identifier */
  writeString(view, 36, 'data');
  /* data chunk length */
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
  scriptEntries: ScriptEntry[],
  language: Language,
): Promise<string[]> => {
  console.log('Generating subtitles from existing script entries...');
  // No AI call needed here, just formatting the already generated script entries
  // into a simple array of subtitle strings.
  return new Promise((resolve) => {
    setTimeout(() => {
      const subtitles = scriptEntries.map(entry => `[${entry.startTime}-${entry.endTime}] ${entry.text}`);
      resolve(subtitles);
    }, 500); // Small delay for effect
  });
};
