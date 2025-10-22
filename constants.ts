import { Language, Mode } from './types';

export const DEFAULT_LANGUAGE: Language = 'English';
export const DEFAULT_MODE: Mode = 'Auto Script + Cut';

export const LANGUAGES: Language[] = ['English', 'Telugu', 'Mixed', 'Hindi'];
export const MODES: Mode[] = ['Auto Script + Cut', 'Manual Cut'];

export const EXAMPLE_PROMPT = `Analyze this movie and create a short emotional + action summary in Telugu-English mix. 
Cut best scenes from 2:00–4:30, 7:00–8:20, 20:00–25:00, and 35:00–45:00. 
Add narration and background voice to match the story.`;

export const DUMMY_SCRIPT_ENTRIES = [
  { id: '1', startTime: '00:02:00', endTime: '00:04:30', text: 'This scene introduces the protagonist in a moment of quiet reflection, hinting at a past struggle.' },
  { id: '2', startTime: '00:07:00', endTime: '00:08:20', text: 'A thrilling chase sequence begins, showcasing intense action and high stakes.' },
  { id: '3', startTime: '00:20:00', endTime: '00:25:00', text: 'The emotional core of the film, where two characters reconcile after a long separation.' },
  { id: '4', startTime: '00:35:00', endTime: '00:45:00', text: 'The climactic battle, full of special effects and dramatic tension, leading to the resolution.' },
];

// Removed DUMMY_NARRATION_TEXT as narration will be AI generated

// Updated FFmpeg URLs to relative paths for local hosting
// IMPORTANT: You must download these files and place them in the same directory as your index.html
// ffmpeg.js from https://unpkg.com/@ffmpeg/ffmpeg@0.12.15/dist/esm/ffmpeg.js
// ffmpeg-core.js from https://aistudiocdn.com/@ffmpeg/core@0.12.15/dist/ffmpeg-core.js
// ffmpeg-core.wasm from https://aistudiocdn.com/@ffmpeg/core@0.12.15/dist/ffmpeg-core.wasm
// ffmpeg-worker.js from https://aistudiocdn.com/@ffmpeg/ffmpeg@0.12.15/es2022/worker.js
export const FFmpegJSURL = './ffmpeg.js';
export const FFmpegCoreURL = './ffmpeg-core.js';
export const FFmpegWasmURL = './ffmpeg-core.wasm';
export const FFmpegWorkerURL = './ffmpeg-worker.js';