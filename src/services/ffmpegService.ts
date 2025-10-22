import type { VideoFile } from '../types';

interface FfmpegOutput {
  path: string;
}

export const trimVideo = async (
  videoFile: VideoFile,
  startTime: string, // HH:MM:SS
  endTime: string,   // HH:MM:SS
  outputFileName: string
): Promise<FfmpegOutput | null> => {
  try {
    // This calls the 'trim-video' handler in electron/main.js
    const outputPath = await window.electronAPI.trimVideo({
      videoPath: videoFile.path,
      startTime,
      endTime,
      outputFileName,
    });
    return { path: outputPath };
  } catch (error) {
    console.error('Error trimming video via main process:', error);
    return null;
  }
};

export const mergeVideos = async (
  clipPaths: string[],
  outputFileName: string
): Promise<FfmpegOutput | null> => {
  try {
    // This calls the 'merge-videos' handler in electron/main.js
    const outputPath = await window.electronAPI.mergeVideos({
      clipPaths,
      outputFileName,
    });
    return { path: outputPath };
  } catch (error) {
    console.error('Error merging videos via main process:', error);
    return null;
  }
};
