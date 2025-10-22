import React from 'react';
import { GenerateContentResponse, Modality, Type } from "@google/genai";

export type Language = 'English' | 'Telugu' | 'Mixed' | 'Hindi';
export type Mode = 'Auto Script + Cut' | 'Manual Cut';

export interface VideoFile {
  file: File;
  objectURL: string;
  name: string;
}

export interface ScriptEntry {
  id: string;
  startTime: string; // HH:MM:SS
  endTime: string;   // HH:MM:SS
  text: string;
}

export interface VideoSegment {
  id: string;
  startTime: string; // HH:MM:SS
  endTime: string;   // HH:MM:SS
  originalVideoURL: string;
  clipURL: string; // URL of the processed clip
  narrationAudioURL?: string; // URL to the generated narration audio
  subtitleText?: string;
}

// Interface to represent the FFmpeg instance, avoiding a static import
export interface FFmpegInstance {
  loaded: boolean;
  load: (config: any) => Promise<void>;
  on: (event: string, callback: (...args: any[]) => void) => void;
  exec: (args: string[]) => Promise<number>;
  writeFile: (path: string, data: any) => Promise<void>;
  readFile: (path: string) => Promise<Uint8Array>;
}

export interface AppContextType {
  videoFile: VideoFile | null;
  setVideoFile: (file: VideoFile | null) => void;
  subtitleFile: File | null;
  setSubtitleFile: (file: File | null) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  mode: Mode;
  setMode: (mode: Mode) => void;
  prompt: string;
  setPrompt: React.Dispatch<React.SetStateAction<string>>;
  script: ScriptEntry[];
  setScript: React.Dispatch<React.SetStateAction<ScriptEntry[]>>;
  videoSegments: VideoSegment[];
  setVideoSegments: React.Dispatch<React.SetStateAction<VideoSegment[]>>;
  ffmpeg: FFmpegInstance | null;
  ffmpegLoaded: boolean;
}

export enum AppRoute {
  HOME = '/',
  PROMPT = '/prompt',
  EDITOR = '/editor',
  EXPORT = '/export',
}

export interface ProgressEvent {
  ratio: number; // 0 to 1
  message: string;
}

export type FFMPEGMessageType = "debug" | "info" | "log" | "warn" | "error" | "fferr";

// Re-export Modality and Type for easier access in other parts of the app if needed
export { GenerateContentResponse, Modality, Type };

// Custom Blob type for Live API
export interface CustomBlob {
  data: string; // base64 encoded string
  mimeType: string;
}