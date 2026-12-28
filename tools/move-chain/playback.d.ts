export interface PlaybackPiece {
  clip: string;
  frames: [number, number];
}

export function gifDuration(bytes: Uint8Array): number;
export function playPieces(
  canvas: HTMLCanvasElement,
  pieces: PlaybackPiece[],
  signal: AbortSignal,
  onPiece: (index: number) => void
): Promise<void>;
