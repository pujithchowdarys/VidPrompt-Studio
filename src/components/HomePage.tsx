import React, { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import path from 'path';
import { useApp } from '../App';
import { AppRoute, Language, Mode } from '../types';
import { LANGUAGES, MODES } from '../constants';
import Button from './Button';
import Select from './Select';
import Input from './Input';

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const {
    videoFile, setVideoFile,
    subtitleFile, setSubtitleFile,
    language, setLanguage,
    mode, setMode,
  } = useApp();

  const handleVideoSelect = useCallback(async () => {
    // This calls the 'open-file' handler in electron/main.js
    const filePath = await window.electronAPI.openFile();
    if (filePath) {
      setVideoFile({ path: filePath, name: path.basename(filePath) });
    }
  }, [setVideoFile]);

  // Subtitle upload can remain a standard file input for simplicity
  const handleSubtitleUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSubtitleFile(file);
    } else {
      setSubtitleFile(null);
    }
  }, [setSubtitleFile]);

  const handleNext = useCallback(() => {
    navigate(AppRoute.PROMPT);
  }, [navigate]);

  return (
    <div className="container mx-auto p-6 max-w-2xl bg-white shadow-lg rounded-xl mt-10">
      <h1 className="text-4xl font-extrabold text-center text-dark mb-8">
        🎬 VidPrompt Studio
      </h1>

      <div
        className="mb-8 p-6 border-2 border-dashed border-gray-300 rounded-xl text-center hover:border-primary transition-colors cursor-pointer"
        onClick={handleVideoSelect}
        onKeyPress={(e) => e.key === 'Enter' && handleVideoSelect()}
        role="button"
        tabIndex={0}
        aria-labelledby="video-upload-heading"
      >
        <h2 id="video-upload-heading" className="text-xl font-semibold text-gray-700 mb-2">Select Video File</h2>
        <p className="text-gray-500 mb-4">Click to open the file dialog and select your video</p>
        {videoFile && (
          <p className="text-primary mt-2" aria-live="polite">Selected: <span className="font-medium">{videoFile.name}</span></p>
        )}
      </div>
      
      <div
        className="mb-8 p-6 border-2 border-dashed border-gray-300 rounded-xl text-center hover:border-primary transition-colors"
        role="group"
        aria-labelledby="subtitle-upload-heading"
      >
        <h2 id="subtitle-upload-heading" className="sr-only">Subtitle Upload</h2>
        <label htmlFor="subtitle-upload" className="cursor-pointer">
          <div className="text-xl font-semibold text-gray-700 mb-2">Optional: Upload Subtitle File</div>
          <p className="text-gray-500 mb-4">Click to select your .srt or .vtt file</p>
          <Input
            id="subtitle-upload"
            type="file"
            accept=".srt,.vtt"
            onChange={handleSubtitleUpload}
            className="hidden"
            aria-label="Upload optional subtitle file"
          />
          {subtitleFile && (
            <p className="text-primary mt-2" aria-live="polite">Selected: <span className="font-medium">{subtitleFile.name}</span></p>
          )}
        </label>
      </div>

      <div className="mb-8 p-6 bg-secondary rounded-xl" role="group" aria-labelledby="settings-heading">
        <h2 id="settings-heading" className="text-xl font-bold text-dark mb-4">⚙️ Settings:</h2>
        <Select
          id="language-select"
          label="Language:"
          value={language}
          onChange={(e) => setLanguage(e.target.value as Language)}
          options={LANGUAGES.map(lang => ({ value: lang, label: lang }))}
          className="mb-4"
          aria-label="Select generation language"
        />
        <Select
          id="mode-select"
          label="Mode:"
          value={mode}
          onChange={(e) => setMode(e.target.value as Mode)}
          options={MODES.map(m => ({ value: m, label: m }))}
          aria-label="Select processing mode"
        />
      </div>

      <Button
        onClick={handleNext}
        disabled={!videoFile}
        className="w-full py-3 text-lg"
        aria-label="Proceed to prompt page"
      >
        Next →
      </Button>
      {!videoFile && (
        <p className="text-red-500 text-sm text-center mt-2" role="alert">Please select a video file to proceed.</p>
      )}
    </div>
  );
};

export default HomePage;
