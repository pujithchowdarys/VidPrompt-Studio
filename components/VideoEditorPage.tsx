import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../App';
import { AppRoute, ScriptEntry, VideoSegment, ProgressEvent } from '../types';
import { trimVideo, mergeVideos } from '../services/ffmpegService';
import { generateNarrationAudio, generateSubtitles } from '../services/aiService';
import Button from './Button';
import ProgressBar from './ProgressBar';

const VideoEditorPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    videoFile, script, setVideoSegments, videoSegments,
    language, ffmpeg,
  } = useApp();

  const [currentVideoURL, setCurrentVideoURL] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<ProgressEvent>({ ratio: 0, message: '' });
  const [error, setError] = useState<string | null>(null);
  const [generatingNarration, setGeneratingNarration] = useState(false);
  const [generatingSubtitles, setGeneratingSubtitles] = useState(false);

  // Audio refs for managing playback
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null); // For raw PCM playback

  useEffect(() => {
    if (!videoFile || script.length === 0) {
      navigate(AppRoute.HOME); // Redirect if no video or script
    } else if (videoSegments.length === 0) {
      setCurrentVideoURL(videoFile.objectURL); // Initially show the full video
    } else {
      // If segments already exist, show the first one or a merged preview
      setCurrentVideoURL(videoSegments[0]?.clipURL || videoFile.objectURL);
    }

    // Cleanup object URLs for segments when component unmounts
    return () => {
      videoSegments.forEach(seg => {
        if (seg.clipURL) URL.revokeObjectURL(seg.clipURL);
        if (seg.narrationAudioURL && seg.narrationAudioURL.startsWith('blob:')) URL.revokeObjectURL(seg.narrationAudioURL);
      });
      if (audioSourceRef.current) {
        audioSourceRef.current.stop();
        audioSourceRef.current.disconnect();
        audioSourceRef.current = null;
      }
    };
  }, [videoFile, script, navigate, videoSegments]);

  const handleFFmpegProgress = useCallback((e: ProgressEvent) => {
    setProgress(e);
  }, []);

  const generateAndTrimSegments = useCallback(async () => {
    if (!videoFile || !ffmpeg) {
      setError('Video file or FFmpeg not available.');
      return;
    }
    setLoading(true);
    setError(null);
    const newSegments: VideoSegment[] = [];
    let currentOverallProgress = 0;
    const segmentBaseProgress = 1.0 / script.length;

    try {
      for (const entry of script) {
        const outputFileName = `clip_${entry.id}.mp4`;
        setProgress({
          ratio: currentOverallProgress,
          message: `Trimming segment ${entry.id} (${entry.startTime}-${entry.endTime})...`
        });

        const trimmedOutput = await trimVideo(
          ffmpeg,
          videoFile,
          entry.startTime,
          entry.endTime,
          outputFileName,
          (p) => setProgress({
            ratio: currentOverallProgress + p.ratio * segmentBaseProgress,
            message: `Trimming segment ${entry.id}: ${p.message}`
          })
        );

        if (trimmedOutput) {
          newSegments.push({
            id: entry.id,
            startTime: entry.startTime,
            endTime: entry.endTime,
            originalVideoURL: videoFile.objectURL,
            clipURL: trimmedOutput.objectURL,
            subtitleText: entry.text, // Initial subtitle from script
          });
        } else {
          throw new Error(`Failed to trim segment ${entry.id}`);
        }
        currentOverallProgress += segmentBaseProgress;
      }
      setVideoSegments(newSegments);
      setCurrentVideoURL(newSegments[0]?.clipURL || videoFile.objectURL);
      setProgress({ ratio: 1, message: 'All segments trimmed successfully!' });
    } catch (err) {
      console.error('Error during segment trimming:', err);
      setError('Failed to trim one or more video segments.');
      setProgress({ ratio: 0, message: 'Error during trimming.' });
    } finally {
      setLoading(false);
    }
  }, [videoFile, script, ffmpeg, setVideoSegments]);

  const handleGenerateNarration = useCallback(async (segmentId: string, scriptText: string) => {
    setGeneratingNarration(true);
    setError(null);
    try {
      const audioBlob = await generateNarrationAudio(scriptText, language);
      const audioURL = URL.createObjectURL(audioBlob); // Create object URL for the Blob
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
      const allSubtitles = await generateSubtitles(script, language);
      setVideoSegments(prev => prev.map((seg, index) => ({
        ...seg,
        subtitleText: allSubtitles[index] || seg.subtitleText, // Update if available
      })));
    } catch (err) {
      console.error('Error generating subtitles:', err);
      setError('Failed to generate subtitles.');
    } finally {
      setGeneratingSubtitles(false);
    }
  }, [script, language, setVideoSegments]);

  const handlePlayNarration = useCallback(async (audioURL?: string) => {
    if (audioSourceRef.current) {
      audioSourceRef.current.stop();
      audioSourceRef.current.disconnect();
      audioSourceRef.current = null;
    }

    if (!audioURL) {
      setError("No narration audio available to play.");
      return;
    }

    try {
      const response = await fetch(audioURL);
      const audioBlob = await response.blob();
      const arrayBuffer = await audioBlob.arrayBuffer();

      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      const audioContext = new AudioContext();

      const buffer = await audioContext.decodeAudioData(arrayBuffer);

      const source = audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(audioContext.destination);
      source.start(0); // Play immediately

      audioSourceRef.current = source;

      source.onended = () => {
        if (audioSourceRef.current === source) {
          audioSourceRef.current = null;
        }
      };

    } catch (e) {
      console.error("Error playing audio:", e);
      setError(`Failed to play narration: ${(e as Error).message}`);
    }
  }, []);


  const handleExportVideo = useCallback(async () => {
    if (videoSegments.length === 0 || !ffmpeg) {
      setError('No video segments to export or FFmpeg not loaded.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const videoURLsToMerge = videoSegments.map(seg => seg.clipURL);
      const outputFileName = 'final_video.mp4';
      const mergedOutput = await mergeVideos(
        ffmpeg,
        videoURLsToMerge,
        outputFileName,
        handleFFmpegProgress
      );

      if (mergedOutput) {
        // Here, you would also merge narration audio if available,
        // and embed subtitles using ffmpeg. This is a complex step
        // For simplicity, we just navigate to export the video and carry over data.
        const mergedNarrationText = videoSegments.map(s => s.subtitleText).join(' '); // Simple concat of narration texts
        const firstNarrationAudioURL = videoSegments.find(s => s.narrationAudioURL)?.narrationAudioURL;

        setVideoSegments([{
          id: 'merged',
          startTime: videoSegments[0].startTime, // Take first segment's start
          endTime: videoSegments[videoSegments.length - 1].endTime, // Take last segment's end
          originalVideoURL: videoFile!.objectURL,
          clipURL: mergedOutput.objectURL,
          narrationAudioURL: firstNarrationAudioURL, // Use the first generated narration audio URL
          subtitleText: mergedNarrationText // Concatenate all subtitles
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
  }, [videoSegments, ffmpeg, navigate, handleFFmpegProgress, setVideoSegments, videoFile]);

  if (!videoFile || script.length === 0) {
    return (
      <div className="container mx-auto p-6 max-w-2xl text-center mt-10">
        <p className="text-xl text-gray-700" role="alert">Please upload a video and generate a script first.</p>
        <Button onClick={() => navigate(AppRoute.HOME)} className="mt-4" aria-label="Go to Home page">Go to Home</Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl bg-white shadow-lg rounded-xl mt-10">
      <h1 className="text-3xl font-bold text-dark mb-6">🎞️ Video Editor Page</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <div className="md:col-span-2">
          <h2 className="text-xl font-semibold mb-3">🎬 Video Preview</h2>
          <div className="w-full bg-gray-900 rounded-lg overflow-hidden aspect-video">
            {currentVideoURL ? (
              <video
                controls
                src={currentVideoURL}
                className="w-full h-full object-contain"
                key={currentVideoURL} // Key forces re-render if URL changes
                aria-label="Video preview player"
              >
                Your browser does not support the video tag.
                {/* Dynamically generated subtitles could go here if in VTT format */}
              </video>
            ) : (
              <div className="flex items-center justify-center h-full text-white text-lg" aria-live="polite">
                No video loaded.
              </div>
            )}
          </div>
          <ProgressBar progress={progress.ratio} message={progress.message} />
          {error && <p className="text-red-500 mt-2" role="alert" aria-live="assertive">{error}</p>}
        </div>

        <div className="md:col-span-1 p-4 bg-gray-50 rounded-lg shadow-sm" role="region" aria-label="Video editing controls">
          <h2 className="text-xl font-semibold mb-3">Controls</h2>
          <Button
            onClick={generateAndTrimSegments}
            loading={loading && progress.message.includes('Trimming')}
            disabled={loading || videoSegments.length > 0}
            className="w-full mb-3"
            aria-label={videoSegments.length > 0 ? 'Segments already generated' : 'Generate and trim video segments'}
          >
            {videoSegments.length > 0 ? 'Segments Generated' : 'Generate & Trim Segments'}
          </Button>

          <Button
            onClick={handleGenerateAllSubtitles}
            loading={generatingSubtitles}
            disabled={loading || videoSegments.length === 0 || generatingSubtitles}
            variant="secondary"
            className="w-full mb-3"
            aria-label={generatingSubtitles ? 'Generating all subtitles' : 'Generate all subtitles'}
          >
            {generatingSubtitles ? 'Generating Subtitles...' : 'Generate All Subtitles'}
          </Button>

          {videoSegments.length > 0 && (
            <div className="mt-4 border-t pt-4" role="group" aria-label="Individual segment actions">
              <h3 className="font-semibold text-lg mb-2">Segment Actions</h3>
              {videoSegments.map(seg => (
                <div key={seg.id} className="flex flex-wrap items-center gap-2 p-2 mb-2 bg-white rounded-md shadow-sm">
                  <span className="font-medium text-sm w-full sm:w-auto" aria-label={`Scene ${seg.id} from ${seg.startTime} to ${seg.endTime}`}>Scene {seg.id}: {seg.startTime}-{seg.endTime}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setCurrentVideoURL(seg.clipURL)}
                    className="flex-grow sm:flex-grow-0"
                    aria-label={`Load clip for scene ${seg.id}`}
                  >
                    Load Clip
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleGenerateNarration(seg.id, seg.subtitleText || `Narration for scene ${seg.id}`)}
                    loading={generatingNarration}
                    disabled={generatingNarration}
                    className="flex-grow sm:flex-grow-0"
                    aria-label={generatingNarration ? `Generating narration for scene ${seg.id}` : `Generate narration for scene ${seg.id}`}
                  >
                    Narration
                  </Button>
                  {seg.narrationAudioURL && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handlePlayNarration(seg.narrationAudioURL)}
                      className="flex-grow sm:flex-grow-0"
                      aria-label={`Play narration for scene ${seg.id}`}
                    >
                      Play Narration
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mb-6 p-4 bg-gray-800 rounded-lg" role="region" aria-label="Timeline editor conceptual area">
        <h2 className="text-xl font-semibold text-white mb-3">🎚 Timeline Editor (Conceptual)</h2>
        <div className="flex flex-wrap gap-2 p-2 bg-gray-700 rounded-md min-h-[80px] items-center" aria-live="polite">
          {videoSegments.length === 0 ? (
            <p className="text-gray-400">Segments will appear here after trimming. Drag & Drop functionality is conceptual.</p>
          ) : (
            videoSegments.map(segment => (
              <div
                key={segment.id}
                className="bg-primary text-white text-xs px-3 py-1 rounded-full shadow-md cursor-grab active:cursor-grabbing"
                draggable
                onDragStart={(e) => e.dataTransfer?.setData("segmentId", segment.id)}
                aria-grabbed="false" // ARIA for draggable items
                tabIndex={0} // Make draggable item focusable
                role="listitem" // ARIA role for list item
                aria-label={`Video segment ${segment.id} from ${segment.startTime} to ${segment.endTime}`}
              >
                Scene {segment.id} ({segment.startTime}-{segment.endTime})
              </div>
            ))
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
          <div className="bg-gray-700 text-white p-3 rounded-md" role="status" aria-label="Audio track status">
            🎵 Audio Track: <span className="text-gray-300">Generated Narration...</span>
          </div>
          <div className="bg-gray-700 text-white p-3 rounded-md" role="status" aria-label="Background music status">
            🎧 Background: <span className="text-gray-300">None / Add Music (Conceptual)</span>
          </div>
          <div className="bg-gray-700 text-white p-3 rounded-md" role="status" aria-label="Subtitle status">
            📜 Subtitles: <span className="text-gray-300">Auto-generated / Editable</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-4" role="group" aria-label="Timeline editing conceptual buttons">
          <Button variant="outline" size="sm" onClick={() => console.log('Cut (Conceptual)')} aria-label="Conceptual cut action">Cut</Button>
          <Button variant="outline" size="sm" onClick={() => console.log('Merge (Conceptual)')} aria-label="Conceptual merge action">Merge</Button>
          <Button variant="outline" size="sm" onClick={() => console.log('Add Transition (Conceptual)')} aria-label="Conceptual add transition action">Add Transition</Button>
          <Button variant="outline" size="sm" onClick={() => console.log('Undo (Conceptual)')} aria-label="Conceptual undo action">Undo</Button>
          <Button variant="outline" size="sm" onClick={() => console.log('Redo (Conceptual)')} aria-label="Conceptual redo action">Redo</Button>
        </div>
      </div>

      <div className="flex justify-end mt-8">
        <Button
          onClick={handleExportVideo}
          loading={loading && progress.message.includes('merging')}
          disabled={loading || videoSegments.length === 0}
          size="lg"
          className="w-full md:w-auto"
          aria-label={loading ? 'Exporting video' : 'Export final video'}
        >
          Export Video 🎥
        </Button>
      </div>
    </div>
  );
};

export default VideoEditorPage;