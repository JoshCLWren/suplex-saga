import type { Attachment } from './store';
import { gifMedia, type ReferenceMedia } from './gifFrames';
import { videoTimes } from './movieFrames';

export async function mediaFor(clip: Attachment): Promise<ReferenceMedia> {
  const bytes = await clip.bytes.arrayBuffer();
  if (clip.mime === 'image/gif') return gifMedia(bytes);
  const starts = videoTimes(bytes, clip.mime);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const url = URL.createObjectURL(clip.bytes);
  const dispose = () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  };
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('This browser cannot decode this video.'));
      video.src = url;
    });
    // Some MediaRecorder WebMs lack a duration. Last observed interval approximates the final frame's hold, not its index.
    const last = starts.at(-1) ?? 0,
      tail = Math.max(0.001, last - (starts.at(-2) ?? 0));
    const duration = Number.isFinite(video.duration) && video.duration > last ? video.duration : last + tail;
    return {
      duration,
      starts,
      element: video,
      show(i) {
        const start = starts[i],
          end = starts[i + 1] ?? duration;
        // Seek inside rather than on a rounded boundary, especially with reordered presentation timestamps.
        video.currentTime = (start + end) / 2;
      },
      dispose,
    };
  } catch (e) {
    dispose();
    throw e;
  }
}
