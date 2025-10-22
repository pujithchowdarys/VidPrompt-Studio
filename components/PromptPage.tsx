import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../App';
import { AppRoute, ScriptEntry } from '../types';
import { EXAMPLE_PROMPT } from '../constants';
import { generateScriptAndTimestamps } from '../services/aiService';
import Button from './Button';
import TextArea from './TextArea';
import Input from './Input';
import ProgressBar from './ProgressBar';

const PromptPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    videoFile, subtitleFile, language,
    prompt, setPrompt,
    script, setScript,
    ffmpegLoaded,
  } = useApp();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!videoFile) {
      navigate(AppRoute.HOME);
    }
  }, [videoFile, navigate]);

  const handleGenerateScript = useCallback(async () => {
    if (!videoFile) {
      setError('No video file uploaded. Please go back to the home page.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const generatedScript = await generateScriptAndTimestamps(
        videoFile,
        subtitleFile,
        prompt,
        language
      );
      setScript(generatedScript);
    } catch (err) {
      console.error('Error generating script:', err);
      setError('Failed to generate script. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [videoFile, subtitleFile, prompt, language, setScript]);

  const handleEditTimecode = useCallback((id: string, field: 'start' | 'end', value: string) => {
    setScript(prevScript =>
      prevScript.map(entry =>
        entry.id === id
          ? { ...entry, [field === 'start' ? 'startTime' : 'endTime']: value }
          : entry
      )
    );
  }, [setScript]);

  const handleEditScriptText = useCallback((id: string, value: string) => {
    setScript(prevScript =>
      prevScript.map(entry => (entry.id === id ? { ...entry, text: value } : entry))
    );
  }, [setScript]);

  const handleProceed = useCallback(() => {
    if (script.length === 0) {
      setError('Please generate a script and timestamps before proceeding.');
      return;
    }
    if (!ffmpegLoaded) {
      setError('FFmpeg is not loaded yet. Please wait or refresh.');
      return;
    }
    navigate(AppRoute.EDITOR);
  }, [navigate, script.length, ffmpegLoaded]);

  return (
    <div className="container mx-auto p-6 max-w-4xl bg-white shadow-lg rounded-xl mt-10">
      <h1 className="text-3xl font-bold text-dark mb-6">✍️ Enter Prompt:</h1>

      <TextArea
        id="prompt-input"
        label="Prompt for AI (e.g., 'Create a Telugu-English movie summary narration...')"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder={EXAMPLE_PROMPT}
        rows={5}
        aria-describedby="prompt-instructions"
      />
      <p id="prompt-instructions" className="sr-only">Enter a detailed prompt for the AI to generate a script and conceptual timestamps.</p>

      <Button
        onClick={handleGenerateScript}
        loading={loading}
        disabled={!videoFile || loading}
        className="w-full py-3 text-lg mb-4"
        aria-label={loading ? 'Generating Script and Timestamps' : 'Generate Script and Detect Timestamps'}
      >
        {loading ? 'Generating Script & Timestamps...' : 'Generate Script + Detect Timestamps'}
      </Button>

      {error && (
        <p className="text-red-500 text-center mb-4" role="alert" aria-live="assertive">{error}</p>
      )}

      {script.length > 0 && (
        <div className="mt-8">
          <h2 className="text-2xl font-bold text-dark mb-4">🧠 AI Output (editable):</h2>
          <div className="space-y-4" role="region" aria-label="Editable AI Script">
            {script.map((entry) => (
              <div key={entry.id} className="p-4 border border-gray-200 rounded-lg bg-gray-50">
                <div className="flex flex-col md:flex-row md:items-center mb-2">
                  <span className="font-semibold text-gray-700 mr-2 min-w-[100px]" id={`scene-label-${entry.id}`}>Scene {entry.id}:</span>
                  <Input
                    id={`start-time-${entry.id}`}
                    type="text"
                    value={entry.startTime}
                    onChange={(e) => handleEditTimecode(entry.id, 'start', e.target.value)}
                    className="w-full md:w-32 mr-2"
                    aria-labelledby={`scene-label-${entry.id} start-time-label-${entry.id}`}
                    aria-label={`Edit start time for scene ${entry.id}`}
                  />
                  <span className="text-gray-500 mr-2 hidden md:block">→</span>
                  <Input
                    id={`end-time-${entry.id}`}
                    type="text"
                    value={entry.endTime}
                    onChange={(e) => handleEditTimecode(entry.id, 'end', e.target.value)}
                    className="w-full md:w-32"
                    aria-labelledby={`scene-label-${entry.id} end-time-label-${entry.id}`}
                    aria-label={`Edit end time for scene ${entry.id}`}
                  />
                  <span id={`start-time-label-${entry.id}`} className="sr-only">Start Time</span>
                  <span id={`end-time-label-${entry.id}`} className="sr-only">End Time</span>
                </div>
                <TextArea
                  id={`script-text-${entry.id}`}
                  value={entry.text}
                  onChange={(e) => handleEditScriptText(entry.id, e.target.value)}
                  rows={3}
                  className="w-full"
                  label={`Script text for scene ${entry.id}`} // Added label for accessibility
                  aria-labelledby={`script-text-label-${entry.id}`}
                />
                <span id={`script-text-label-${entry.id}`} className="sr-only">Script Text</span>
              </div>
            ))}
          </div>

          <div className="flex justify-between mt-8">
            <Button variant="secondary" onClick={() => console.log('Preview Scenes (Not implemented)')} aria-label="Preview video scenes">
              Preview Scenes
            </Button>
            <Button onClick={handleProceed} size="lg" disabled={loading || !ffmpegLoaded} aria-label="Proceed to video editor">
              Proceed →
            </Button>
          </div>
          {!ffmpegLoaded && (
             <p className="text-red-500 text-sm text-center mt-4" role="status" aria-live="polite">Waiting for FFmpeg to load...</p>
          )}
        </div>
      )}
    </div>
  );
};

export default PromptPage;