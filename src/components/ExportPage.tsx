import React, { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../App';
import { AppRoute } from '../types';
import Button from './Button';

const ExportPage: React.FC = () => {
  const navigate = useNavigate();
  const { videoSegments, setVideoFile, setSubtitleFile, setPrompt, setScript, setVideoSegments } = useApp();

  // The final video is now a local file path
  const finalVideoSegment = videoSegments.length > 0 ? videoSegments[0] : null;
  const finalVideoURL = finalVideoSegment ? `file://${finalVideoSegment.clipPath}` : null;
  const finalNarrationAudioURL = finalVideoSegment ? finalVideoSegment.narrationAudioURL : null;

  useEffect(() => {
    // Cleanup object URLs for narration audio when component unmounts
    return () => {
        if (finalNarrationAudioURL && finalNarrationAudioURL.startsWith('blob:')) {
            URL.revokeObjectURL(finalNarrationAudioURL);
        }
    };
  }, [finalNarrationAudioURL]);

  const handleDownload = useCallback((url: string | null, filename: string) => {
    if (!url) return;
    // For local file paths, this will trigger a download prompt in the browser
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
        <p className="text-xl text-gray-700" role="alert">No video output available.</p>
        <Button onClick={() => navigate(AppRoute.EDITOR)} className="mt-4">Go to Editor</Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-xl bg-white shadow-lg rounded-xl mt-10 text-center">
      <h1 className="text-4xl font-extrabold text-green-600 mb-6">✅ Processing Complete!</h1>

      <div className="mb-8 p-6 bg-secondary rounded-xl">
        <h2 className="text-2xl font-bold text-dark mb-4">🎥 Video Summary Output:</h2>
        <video controls src={finalVideoURL} className="w-full h-auto rounded-lg mb-4"></video>
        <Button onClick={() => handleDownload(finalVideoURL, 'vidprompt_studio_output.mp4')} className="w-full">
          Download MP4
        </Button>
      </div>

      <div className="mb-8 p-6 bg-secondary rounded-xl">
        <h2 className="text-2xl font-bold text-dark mb-4">🔊 Narration Output:</h2>
        {finalNarrationAudioURL ? (
          <>
            <audio controls src={finalNarrationAudioURL} className="w-full mb-4"></audio>
            <Button
              onClick={() => handleDownload(finalNarrationAudioURL, 'narration.wav')}
              className="w-full"
              variant="secondary"
            >
              Download WAV
            </Button>
          </>
        ) : (
          <p className="text-gray-700">No narration audio was generated for the final clip.</p>
        )}
      </div>

      <div className="flex flex-col sm:flex-row justify-center gap-4 mt-8">
        <Button onClick={handleCreateNewProject} variant="primary" size="lg">
          Create New Project
        </Button>
        <Button onClick={() => window.close()} variant="outline" size="lg">
          Exit
        </Button>
      </div>
    </div>
  );
};

export default ExportPage;
