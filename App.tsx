/// <reference lib="dom" />
import React, { useState, createContext, useContext, useEffect, useRef } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { AppRoute, AppContextType, Language, Mode, ScriptEntry, VideoFile, VideoSegment, FFmpegInstance } from './types';
import { DEFAULT_LANGUAGE, DEFAULT_MODE, FFmpegJSURL } from './constants';
import { loadFFmpeg } from './services/ffmpegService';

import HomePage from './components/HomePage';
import PromptPage from './components/PromptPage';
import VideoEditorPage from './components/VideoEditorPage';
import ExportPage from './components/ExportPage';
import ProgressBar from './components/ProgressBar';

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

const App: React.FC = () => {
  const [videoFile, setVideoFile] = useState<VideoFile | null>(null);
  const [subtitleFile, setSubtitleFile] = useState<File | null>(null);
  const [language, setLanguage] = useState<Language>(DEFAULT_LANGUAGE);
  const [mode, setMode] = useState<Mode>(DEFAULT_MODE);
  const [prompt, setPrompt] = useState<string>('');
  const [script, setScript] = useState<ScriptEntry[]>([]);
  const [videoSegments, setVideoSegments] = useState<VideoSegment[]>([]);

  const ffmpegRef = useRef<FFmpegInstance | null>(null);
  const [ffmpegLoaded, setFFmpegLoaded] = useState(false);
  const [ffmpegLoadProgress, setFFmpegLoadProgress] = useState(0);
  const [ffmpegLoadingMessage, setFFmpegLoadingMessage] = useState('Initializing...');

  useEffect(() => {
    // Initialize FFmpeg instance and load it
    const initFFmpeg = async () => {
      if (ffmpegLoaded || ffmpegRef.current) return;

      if (!process.env.API_KEY) {
        setFFmpegLoadingMessage('API Key not found. Please ensure process.env.API_KEY is configured.');
        console.error('API_KEY is not configured. Please ensure it is set in your environment.');
        return;
      }

      try {
        setFFmpegLoadingMessage('Loading FFmpeg library...');
        
        // Resolve the relative path against the document's URL to get an absolute URL.
        // This is more robust than a simple relative path, especially with client-side routing.
        const ffmpegURL = new URL(FFmpegJSURL, window.location.href).href;

        // Dynamically import the local ffmpeg.js. The /* @vite-ignore */ comment prevents bundlers from trying to resolve this at build time.
        const { FFmpeg } = await import(/* @vite-ignore */ ffmpegURL);
        
        ffmpegRef.current = new FFmpeg();
        
        const loaded = await loadFFmpeg(ffmpegRef.current, (progress) => {
          setFFmpegLoadingMessage(progress.message);
          setFFmpegLoadProgress(progress.ratio);
        });

        setFFmpegLoaded(loaded);
        if (!loaded) {
          setFFmpegLoadingMessage('Failed to load FFmpeg. Please try refreshing.');
        }
      } catch (error) {
        console.error('FFmpeg dynamic import or load error:', error);
        setFFmpegLoadingMessage('Error loading FFmpeg. Check console for details.');
      }
    };

    initFFmpeg();

    return () => {
      // Clean up object URLs when the component unmounts
      if (videoFile) URL.revokeObjectURL(videoFile.objectURL);
      videoSegments.forEach(seg => {
        if (seg.clipURL) URL.revokeObjectURL(seg.clipURL);
        if (seg.narrationAudioURL && seg.narrationAudioURL.startsWith('blob:')) URL.revokeObjectURL(seg.narrationAudioURL);
      });
    };
  }, [ffmpegLoaded, videoFile, videoSegments]);

  const contextValue: AppContextType = {
    videoFile, setVideoFile,
    subtitleFile, setSubtitleFile,
    language, setLanguage,
    mode, setMode,
    prompt, setPrompt,
    script, setScript,
    videoSegments, setVideoSegments,
    ffmpeg: ffmpegRef.current,
    ffmpegLoaded,
  };

  return (
    <AppContext.Provider value={contextValue}>
      <HashRouter>
        <div className="min-h-screen bg-gray-100 pb-10">
          {!ffmpegLoaded && (
            <div className="fixed inset-0 bg-black bg-opacity-75 flex flex-col items-center justify-center text-white z-50" role="status" aria-live="polite" aria-label="Application loading status">
              <p className="text-xl mb-4">Loading core video processing components...</p>
              <div className="w-64">
                <ProgressBar progress={ffmpegLoadProgress} message={ffmpegLoadingMessage} />
              </div>
            </div>
          )}
          <Routes>
            <Route path={AppRoute.HOME} element={<HomePage />} />
            <Route path={AppRoute.PROMPT} element={<PromptPage />} />
            <Route path={AppRoute.EDITOR} element={<VideoEditorPage />} />
            <Route path={AppRoute.EXPORT} element={<ExportPage />} />
          </Routes>
        </div>
      </HashRouter>
    </AppContext.Provider>
  );
};

export default App;