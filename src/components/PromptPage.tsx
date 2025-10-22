import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../App';
import { AppRoute } from '../types';
import { EXAMPLE_PROMPT } from '../constants';
import { generateScriptAndTimestamps } from '../services/aiService';
import Button from './Button';
import TextArea from './TextArea';
import Input from './Input';

const PromptPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    videoFile, subtitleFile, language,
    prompt, setPrompt,
    script, setScript,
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
      setError(`Failed to generate script: ${(err as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, [videoFile, subtitleFile, prompt, language, setScript]);

  const handleEditTimecode = useCallback((id: string, field: 'startTime' | 'endTime', value: string) => {
    setScript(prevScript =>
      prevScript.map(entry =>
        entry.id === id ? { ...entry, [field]: value } : entry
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
    navigate(AppRoute.EDITOR);
  }, [navigate, script.length]);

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
      />

      <Button
        onClick={handleGenerateScript}
        loading={loading}
        disabled={!videoFile || loading}
        className="w-full py-3 text-lg mb-4"
      >
        {loading ? 'Generating Script & Timestamps...' : 'Generate Script + Detect Timestamps'}
      </Button>

      {error && (
        <p className="text-red-500 text-center mb-4" role="alert">{error}</p>
      )}

      {script.length > 0 && (
        <div className="mt-8">
          <h2 className="text-2xl font-bold text-dark mb-4">🧠 AI Output (editable):</h2>
          <div className="space-y-4">
            {script.map((entry) => (
              <div key={entry.id} className="p-4 border border-gray-200 rounded-lg bg-gray-50">
                <div className="flex flex-col md:flex-row md:items-center mb-2">
                  <span className="font-semibold text-gray-700 mr-2 min-w-[100px]">Scene {entry.id}:</span>
                  <Input
                    id={`start-time-${entry.id}`}
                    type="text"
                    value={entry.startTime}
                    onChange={(e) => handleEditTimecode(entry.id, 'startTime', e.target.value)}
                    className="w-full md:w-32 mr-2"
                    aria-label={`Start time for scene ${entry.id}`}
                  />
                  <span className="text-gray-500 mr-2 hidden md:block">→</span>
                  <Input
                    id={`end-time-${entry.id}`}
                    type="text"
                    value={entry.endTime}
                    onChange={(e) => handleEditTimecode(entry.id, 'endTime', e.target.value)}
                    className="w-full md:w-32"
                    aria-label={`End time for scene ${entry.id}`}
                  />
                </div>
                <TextArea
                  id={`script-text-${entry.id}`}
                  value={entry.text}
                  onChange={(e) => handleEditScriptText(entry.id, e.target.value)}
                  rows={3}
                  className="w-full"
                  aria-label={`Script text for scene ${entry.id}`}
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end mt-8">
            <Button onClick={handleProceed} size="lg" disabled={loading}>
              Proceed →
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PromptPage;
