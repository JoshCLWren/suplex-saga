export function gifDuration(bytes: Uint8Array): number;
export function playClips(
  stage: HTMLElement,
  clips: { id: string; clip: string }[],
  signal: AbortSignal,
  onMove: (index: number) => void
): Promise<void>;
