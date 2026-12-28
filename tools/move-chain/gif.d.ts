export interface GifFrame {
  delay: number;
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export interface Gif {
  width: number;
  height: number;
  frames: GifFrame[];
}

export function gifFrameCount(bytes: Uint8Array): number;
export function decodeGif(bytes: Uint8Array, options?: { from?: number; to?: number; maxWidth?: number }): Gif;
