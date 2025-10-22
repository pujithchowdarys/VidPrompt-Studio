import React from 'react';
import { GenerateContentResponse, Modality, Type } from "@google/genai";

export type Language = 'English' | 'Telugu' | 'Mixed' | 'Hindi';
export type Mode = 'Auto Script + Cut' | 'Manual Cut';

export interface VideoFile {
  path: string; // The absolute path to the video file on the user's system
  name: string; // The base name of the file, e.g., "my_movie.mp4"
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
  originalVideoPath: string;
  clipPath: string; // Path to the processed clip in the system's temp directory
  narrationAudioURL?: string; // URL to the generated narration audio (can still be a blob URL for the <audio> tag)
  subtitleText?: string;
}

// This interface is no longer used on the client-side as FFmpeg runs in the main process
export interface FFmpegInstance {}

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

// Re-export for convenience
export { GenerateContentResponse, Modality, Type };
