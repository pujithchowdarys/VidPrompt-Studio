import { fetchFile } from '@ffmpeg/util';
import type { ProgressEvent, VideoFile, FFMPEGMessageType, FFmpegInstance } from '../types';
import { FFmpegCoreURL, FFmpegWasmURL, FFmpegWorkerURL } from '../constants';

interface FfmpegOutput {
  file: File;
  objectURL: string;
}

export const loadFFmpeg = async (ffmpeg: FFmpegInstance, onProgress: (progress: ProgressEvent) => void): Promise<boolean> => {
  if (ffmpeg.loaded) {
    return true;
  }
  
  ffmpeg.on('log', ({ message }: { type: FFMPEGMessageType, message: string }) => {
    console.log(`FFmpeg log: ${message}`);
  });
  ffmpeg.on('progress', ({ progress }: { progress: number }) => {
    onProgress({ ratio: progress, message: 'Processing video...' });
  });

  try {
    onProgress({ ratio: 0.05, message: 'Loading FFmpeg core components...' });
    await ffmpeg.load({
      coreURL: FFmpegCoreURL,
      wasmURL: FFmpegWasmURL,
      workerURL: FFmpegWorkerURL,
    });
    console.log('FFmpeg loaded successfully');
    onProgress({ ratio: 1, message: 'FFmpeg loaded!' });
    return true;
  } catch (error) {
    console.error('Failed to load FFmpeg:', error);
    onProgress({ ratio: 0, message: `Failed to load FFmpeg. Details: ${(error as Error).message}` });
    return false;
  }
};

export const trimVideo = async (
  ffmpeg: FFmpegInstance,
  videoFile: VideoFile,
  startTime: string, // HH:MM:SS
  endTime: string,   // HH:MM:SS
  outputFileName: string,
  onProgress: (progress: ProgressEvent) => void,
): Promise<FfmpegOutput | null> => {
  if (!ffmpeg.loaded) {
    console.error('FFmpeg is not loaded.');
    onProgress({ ratio: 0, message: 'FFmpeg is not loaded.' });
    return null;
  }

  onProgress({ ratio: 0, message: 'Loading video into FFmpeg...' });
  try {
    await ffmpeg.writeFile(videoFile.name, await fetchFile(videoFile.file));

    onProgress({ ratio: 0.1, message: `Trimming from ${startTime} to ${endTime}...` });
    await ffmpeg.exec([
      '-i', videoFile.name,
      '-ss', startTime,
      '-to', endTime,
      '-c', 'copy', // Use stream copy for faster trimming without re-encoding
      outputFileName,
    ]);

    onProgress({ ratio: 0.9, message: 'Reading output file...' });
    const data = await ffmpeg.readFile(outputFileName);
    const outputBlob = new Blob([data], { type: 'video/mp4' });
    const outputURL = URL.createObjectURL(outputBlob);
    
    const outputFile = new File([outputBlob], outputFileName, { type: 'video/mp4' });

    onProgress({ ratio: 1, message: 'Video trimming complete.' });
    return { file: outputFile, objectURL: outputURL };
  } catch (error) {
    console.error('Error trimming video:', error);
    onProgress({ ratio: 0, message: 'Error trimming video.' });
    return null;
  }
};

export const mergeVideos = async (
  ffmpeg: FFmpegInstance,
  videoFileUrls: string[], // object URLs of trimmed clips
  outputFileName: string,
  onProgress: (progress: ProgressEvent) => void,
): Promise<FfmpegOutput | null> => {
  if (!ffmpeg.loaded) {
    console.error('FFmpeg is not loaded.');
    onProgress({ ratio: 0, message: 'FFmpeg is not loaded.' });
    return null;
  }

  onProgress({ ratio: 0, message: 'Preparing videos for merging...' });

  const fileListContent: string[] = [];
  for (let i = 0; i < videoFileUrls.length; i++) {
    const url = videoFileUrls[i];
    const fileName = `input_${i}.mp4`;
    onProgress({ ratio: (i / videoFileUrls.length) * 0.2, message: `Loading video ${i + 1}/${videoFileUrls.length}...` });
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      await ffmpeg.writeFile(fileName, await fetchFile(blob));
      fileListContent.push(`file '${fileName}'`);
    } catch (error) {
      console.error(`Failed to fetch or write video ${fileName}:`, error);
      onProgress({ ratio: 0, message: `Failed to load video ${i + 1}.` });
      return null;
    }
  }

  const concatListFileName = 'concat.txt';
  await ffmpeg.writeFile(concatListFileName, fileListContent.join('\n'));

  onProgress({ ratio: 0.3, message: 'Merging videos...' });
  try {
    // Using concat demuxer to merge videos without re-encoding if codecs are compatible
    await ffmpeg.exec([
      '-f', 'concat',
      '-safe', '0',
      '-i', concatListFileName,
      '-c', 'copy',
      outputFileName,
    ]);

    onProgress({ ratio: 0.9, message: 'Reading merged output file...' });
    const data = await ffmpeg.readFile(outputFileName);
    const outputBlob = new Blob([data], { type: 'video/mp4' });
    const outputURL = URL.createObjectURL(outputBlob);
    
    const outputFile = new File([outputBlob], outputFileName, { type: 'video/mp4' });

    onProgress({ ratio: 1, message: 'Video merging complete.' });
    return { file: outputFile, objectURL: outputURL };
  } catch (error) {
    console.error('Error merging videos:', error);
    onProgress({ ratio: 0, message: 'Error merging videos.' });
    return null;
  }
};