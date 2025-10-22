import React, { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../App';
import { AppRoute, VideoSegment, ProgressEvent } from '../types';
import { trimVideo, mergeVideos } from '../services/ffmpegService';
import { generateNarrationAudio, generateSubtitles } from '../services/aiService';
import Button from './Button';
import ProgressBar from './ProgressBar';

const VideoEditorPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    videoFile, script, setVideoSegments, videoSegments,
    language,
  } = useApp();

  const [currentVideoURL, setCurrentVideoURL] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<ProgressEvent>({ ratio: 0, message: '' });
  const [error, setError] = useState<string | null>(null);
  const [generatingNarration, setGeneratingNarration] = useState(false);
  const [generatingSubtitles, setGeneratingSubtitles] = useState(false);

  useEffect(() => {
    // Setup listener for FFmpeg progress updates from the main process
    const cleanup = window.electronAPI.onFFmpegProgress((progressEvent: ProgressEvent) => {
      setProgress(progressEvent);
    });
    
    // Cleanup listener on component unmount
    return cleanup;
  }, []);

  useEffect(() => {
    if (!videoFile || script.length === 0) {
      navigate(AppRoute.HOME);
    } else {
      // Use file protocol to display local video files in the video player
      setCurrentVideoURL(`file://${videoFile.path}`);
    }

    // Cleanup object URLs created for narration audio
    return () => {
      videoSegments.forEach(seg => {
        if (seg.narrationAudioURL && seg.narrationAudioURL.startsWith('blob:')) {
          URL.revokeObjectURL(seg.narrationAudioURL);
        }
      });
    };
  }, [videoFile, script, navigate, videoSegments]);

  const generateAndTrimSegments = useCallback(async () => {
    if (!videoFile) {
      setError('Video file not available.');
      return;
    }
    setLoading(true);
    setError(null);
    const newSegments: VideoSegment[] = [];

    try {
      for (const entry of script) {
        // Create a unique file name for the clip
        const outputFileName = `clip_${entry.id}_${Date.now()}.mp4`;
        
        const trimmedOutput = await trimVideo(
          videoFile,
          entry.startTime,
          entry.endTime,
          outputFileName
        );

        if (trimmedOutput) {
          newSegments.push({
            id: entry.id,
            startTime: entry.startTime,
            endTime: entry.endTime,
            originalVideoPath: videoFile.path,
            clipPath: trimmedOutput.path,
            subtitleText: entry.text,
          });
        } else {
          throw new Error(`Failed to trim segment ${entry.id}`);
        }
      }
      setVideoSegments(newSegments);
      setCurrentVideoURL(newSegments[0] ? `file://${newSegments[0].clipPath}`: null);
      setProgress({ ratio: 1, message: 'All segments trimmed successfully!' });
    } catch (err) {
      console.error('Error during segment trimming:', err);
      setError('Failed to trim one or more video segments.');
      setProgress({ ratio: 0, message: 'Error during trimming.' });
    } finally {
      setLoading(false);
    }
  }, [videoFile, script, setVideoSegments]);
  
  const handleGenerateNarration = useCallback(async (segmentId: string, scriptText: string) => {
    setGeneratingNarration(true);
    setError(null);
    try {
      const audioBlob = await generateNarrationAudio(scriptText, language);
      const audioURL = URL.createObjectURL(audioBlob);
      setVideoSegments(prev => prev.map(seg =>
        seg.id === segmentId ? { ...seg, narrationAudioURL: audioURL } : seg
      ));
    } catch (err) {
      console.error('Error generating narration:', err);
      setError('Failed to generate narration for this segment.');
    } finally {
      setGeneratingNarration(false);
    }
  }, [language, setVideoSegments]);

  const handleGenerateAllSubtitles = useCallback(async () => {
    setGeneratingSubtitles(true);
    setError(null);
    try {
      const allSubtitles = await generateSubtitles(script);
      setVideoSegments(prev => prev.map((seg, index) => ({
        ...seg,
        subtitleText: allSubtitles[index] || seg.subtitleText,
      })));
    } catch (err) {
      console.error('Error generating subtitles:', err);
      setError('Failed to generate subtitles.');
    } finally {
      setGeneratingSubtitles(false);
    }
  }, [script, setVideoSegments]);

  const handleExportVideo = useCallback(async () => {
    if (videoSegments.length === 0) {
      setError('No video segments to export.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const clipPaths = videoSegments.map(seg => seg.clipPath);
      const outputFileName = `final_video_${Date.now()}.mp4`;
      const mergedOutput = await mergeVideos(clipPaths, outputFileName);

      if (mergedOutput) {
        const mergedNarrationText = videoSegments.map(s => s.subtitleText).join(' ');
        const firstNarrationAudioURL = videoSegments.find(s => s.narrationAudioURL)?.narrationAudioURL;

        setVideoSegments([{
          id: 'merged',
          startTime: videoSegments[0].startTime,
          endTime: videoSegments[videoSegments.length - 1].endTime,
          originalVideoPath: videoFile!.path,
          clipPath: mergedOutput.path,
          narrationAudioURL: firstNarrationAudioURL,
          subtitleText: mergedNarrationText
        }]);
        navigate(AppRoute.EXPORT);
      } else {
        throw new Error('Failed to merge videos.');
      }
    } catch (err) {
      console.error('Error exporting video:', err);
      setError('Failed to export final video.');
    } finally {
      setLoading(false);
    }
  }, [videoSegments, navigate, setVideoSegments, videoFile]);
  
  if (!videoFile || script.length === 0) {
     return (
       <div className="container mx-auto p-6 max-w-2xl text-center mt-10">
         <p className="text-xl text-gray-700" role="alert">Please upload a video and generate a script first.</p>
         <Button onClick={() => navigate(AppRoute.HOME)} className="mt-4">Go to Home</Button>
       </div>
     );
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl bg-white shadow-lg rounded-xl mt-10">
        <h1 className="text-3xl font-bold text-dark mb-6">🎞️ Video Editor</h1>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div className="md:col-span-2">
                <h2 className="text-xl font-semibold mb-3">🎬 Video Preview</h2>
                <div className="w-full bg-gray-900 rounded-lg overflow-hidden aspect-video">
                    {currentVideoURL ? (
                    <video
                        controls
                        src={currentVideoURL}
                        className="w-full h-full object-contain"
                        key={currentVideoURL} // Force re-render on URL change
                    />
                    ) : (
                    <div className="flex items-center justify-center h-full text-white">Loading preview...</div>
                    )}
                </div>
                <ProgressBar progress={progress.ratio} message={progress.message} />
                {error && <p className="text-red-500 mt-2">{error}</p>}
            </div>
            <div className="md:col-span-1 p-4 bg-gray-50 rounded-lg shadow-sm">
                <h2 className="text-xl font-semibold mb-3">Controls</h2>
                <Button
                    onClick={generateAndTrimSegments}
                    loading={loading && !progress.message.includes('Merging')}
                    disabled={loading || videoSegments.length > 0}
                    className="w-full mb-3"
                >
                    {videoSegments.length > 0 ? 'Segments Generated' : 'Generate & Trim Segments'}
                </Button>
                 <Button
                    onClick={handleGenerateAllSubtitles}
                    loading={generatingSubtitles}
                    disabled={loading || videoSegments.length === 0}
                    variant="secondary"
                    className="w-full mb-3"
                >
                    {generatingSubtitles ? 'Generating...' : 'Generate All Subtitles'}
                </Button>

                {videoSegments.length > 0 && (
                    <div className="mt-4 border-t pt-4">
                    <h3 className="font-semibold text-lg mb-2">Segment Actions</h3>
                    {videoSegments.map(seg => (
                        <div key={seg.id} className="flex flex-wrap items-center gap-2 p-2 mb-2 bg-white rounded-md shadow-sm">
                        <span className="font-medium text-sm w-full sm:w-auto">Scene {seg.id}</span>
                        <Button size="sm" variant="outline" onClick={() => setCurrentVideoURL(`file://${seg.clipPath}`)} className="flex-grow">
                            Load
                        </Button>
                        <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleGenerateNarration(seg.id, seg.subtitleText || '')}
                            loading={generatingNarration}
                            disabled={generatingNarration}
                            className="flex-grow"
                        >
                            Narration
                        </Button>
                        {seg.narrationAudioURL && (
                            <audio controls src={seg.narrationAudioURL} className="w-full h-8 mt-1"></audio>
                        )}
                        </div>
                    ))}
                    </div>
                )}
            </div>
        </div>
        <div className="flex justify-end mt-8">
            <Button
                onClick={handleExportVideo}
                loading={loading && progress.message.includes('Merging')}
                disabled={loading || videoSegments.length === 0}
                size="lg"
                className="w-full md:w-auto"
            >
                Export Video 🎥
            </Button>
        </div>
    </div>
  );
};

export default VideoEditorPage;
