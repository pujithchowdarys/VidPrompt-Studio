import React, { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../App';
import { AppRoute } from '../types';
import Button from './Button';

const ExportPage: React.FC = () => {
  const navigate = useNavigate();
  const { videoSegments, setVideoFile, setSubtitleFile, setPrompt, setScript, setVideoSegments } = useApp();

  const finalVideoURL = videoSegments.length > 0 ? videoSegments[0].clipURL : null;
  const finalNarrationAudioURL = videoSegments.length > 0 ? videoSegments[0].narrationAudioURL : null;
  const finalNarrationTextCombined = videoSegments.length > 0 ? videoSegments[0].subtitleText : "No narration text available.";


  useEffect(() => {
    // Clean up object URLs when component unmounts or before navigating away
    return () => {
      if (finalVideoURL) {
        URL.revokeObjectURL(finalVideoURL);
      }
      videoSegments.forEach(seg => {
        if (seg.clipURL) URL.revokeObjectURL(seg.clipURL);
        if (seg.narrationAudioURL && seg.narrationAudioURL.startsWith('blob:')) URL.revokeObjectURL(seg.narrationAudioURL);
      });
    };
  }, [finalVideoURL, videoSegments]);

  const handleDownload = useCallback((url: string, filename: string) => {
    const link = window.document.createElement('a');
    link.href = url;
    link.download = filename;
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
  }, []);

  const handleCreateNewProject = useCallback(() => {
    // Reset all app state
    setVideoFile(null);
    setSubtitleFile(null);
    setPrompt('');
    setScript([]);
    setVideoSegments([]);
    navigate(AppRoute.HOME);
  }, [navigate, setVideoFile, setSubtitleFile, setPrompt, setScript, setVideoSegments]);

  if (!finalVideoURL) {
    return (
      <div className="container mx-auto p-6 max-w-2xl text-center mt-10">
        <p className="text-xl text-gray-700" role="alert">No video output available. Please complete the editing process.</p>
        <Button onClick={() => navigate(AppRoute.EDITOR)} className="mt-4" aria-label="Go to video editor">Go to Editor</Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-xl bg-white shadow-lg rounded-xl mt-10 text-center">
      <h1 className="text-4xl font-extrabold text-green-600 mb-6">✅ Processing Complete!</h1>

      <div className="mb-8 p-6 bg-secondary rounded-xl" role="region" aria-labelledby="video-output-heading">
        <h2 id="video-output-heading" className="text-2xl font-bold text-dark mb-4">🎥 Video Summary Output:</h2>
        <video controls src={finalVideoURL} className="w-full h-auto rounded-lg mb-4" aria-label="Final edited video"></video>
        <Button onClick={() => handleDownload(finalVideoURL, 'vidprompt_studio_output.mp4')} className="w-full" aria-label="Download final video as MP4">
          Download MP4
        </Button>
      </div>

      <div className="mb-8 p-6 bg-secondary rounded-xl" role="region" aria-labelledby="narration-output-heading">
        <h2 id="narration-output-heading" className="text-2xl font-bold text-dark mb-4">🔊 Narration Output:</h2>
        {finalNarrationAudioURL ? (
          <>
            <audio controls src={finalNarrationAudioURL} className="w-full mb-4" aria-label="Generated narration audio"></audio>
            <Button
              onClick={() => handleDownload(finalNarrationAudioURL, 'narration.wav')}
              className="w-full"
              variant="secondary"
              aria-label="Download narration audio as WAV"
            >
              Download WAV
            </Button>
          </>
        ) : (
          <p className="text-gray-700 mb-4">No narration audio generated. Text: "{finalNarrationTextCombined}"</p>
        )}
      </div>

      <div className="flex flex-col sm:flex-row justify-center gap-4 mt-8">
        <Button onClick={handleCreateNewProject} variant="primary" size="lg" aria-label="Start a new project">
          Create New Project
        </Button>
        <Button onClick={() => window.close()} variant="outline" size="lg" aria-label="Exit the application">
          Exit
        </Button>
      </div>
    </div>
  );
};

export default ExportPage;