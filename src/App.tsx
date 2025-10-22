/// <reference lib="dom" />
import React, { useState, createContext, useContext } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { AppRoute, AppContextType, Language, Mode, ScriptEntry, VideoFile, VideoSegment } from './types';
import { DEFAULT_LANGUAGE, DEFAULT_MODE } from './constants';

import HomePage from './components/HomePage';
import PromptPage from './components/PromptPage';
import VideoEditorPage from './components/VideoEditorPage';
import ExportPage from './components/ExportPage';

// Define the shape of the API exposed by preload.js for TypeScript
declare global {
  interface Window {
    electronAPI: {
      getApiKey: () => Promise<string | null>;
      openFile: () => Promise<string | null>;
      trimVideo: (args: { videoPath: string; startTime: string; endTime: string; outputFileName: string }) => Promise<string>;
      mergeVideos: (args: { clipPaths: string[]; outputFileName: string }) => Promise<string>;
      onFFmpegProgress: (callback: (progress: any) => void) => () => void;
    };
  }
}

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
  const [subtitleFile, setSubtitleFile] = useState<File | null>(null); // Subtitle file handling can remain browser-based for now
  const [language, setLanguage] = useState<Language>(DEFAULT_LANGUAGE);
  const [mode, setMode] = useState<Mode>(DEFAULT_MODE);
  const [prompt, setPrompt] = useState<string>('');
  const [script, setScript] = useState<ScriptEntry[]>([]);
  const [videoSegments, setVideoSegments] = useState<VideoSegment[]>([]);

  // In the Electron app, FFmpeg is always "loaded" on the backend.
  // The app is ready to go immediately.
  const isReady = true;

  const contextValue: AppContextType = {
    videoFile, setVideoFile,
    subtitleFile, setSubtitleFile,
    language, setLanguage,
    mode, setMode,
    prompt, setPrompt,
    script, setScript,
    videoSegments, setVideoSegments,
    // FFmpeg instance is no longer needed in the client-side context
    ffmpeg: null,
    ffmpegLoaded: isReady,
  };

  return (
    <AppContext.Provider value={contextValue}>
      <HashRouter>
        <div className="min-h-screen bg-gray-100 pb-10">
          {!isReady && (
            <div className="fixed inset-0 bg-black bg-opacity-75 flex flex-col items-center justify-center text-white z-50">
              <p>Loading...</p>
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
