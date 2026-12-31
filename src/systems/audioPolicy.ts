// Temporary owner-directed game-wide audio suspension. Restore true to retain the
// original engine, assets and saved per-player mute preferences; do not rewrite them.
export const GAME_AUDIO_ENABLED = false;

export function audioToggleUi(muted: boolean, enabled: boolean = GAME_AUDIO_ENABLED) {
  const silent = !enabled || muted;
  return {
    disabled: !enabled,
    label: !enabled ? 'Sound temporarily disabled' : muted ? 'Turn sound on' : 'Turn sound off',
    icon: silent ? '🔇' : '🔊',
  };
}
