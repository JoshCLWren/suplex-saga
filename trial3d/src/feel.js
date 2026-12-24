// What sells a hit: a jolt of the camera and a thud. Sounds are made here, so there is nothing to download.
let audio;
export function setSound(on) {
  if (on) {
    audio ??= new AudioContext();
    audio.resume();
  } else audio?.suspend();
}

function thud(hard) {
  if (audio?.state !== 'running') return;
  const now = audio.currentTime;
  const noise = audio.createBuffer(1, audio.sampleRate * 0.25, audio.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  const slap = audio.createBufferSource(), low = audio.createBiquadFilter(), level = audio.createGain();
  slap.buffer = noise;
  low.type = 'lowpass';
  low.frequency.value = 900;
  level.gain.value = 0.5 * hard;
  slap.connect(low).connect(level).connect(audio.destination);
  slap.start();
  const boom = audio.createOscillator(), swell = audio.createGain();
  boom.frequency.setValueAtTime(120, now);
  boom.frequency.exponentialRampToValueAtTime(40, now + 0.2);
  swell.gain.setValueAtTime(0.7 * hard, now);
  swell.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
  boom.connect(swell).connect(audio.destination);
  boom.start();
  boom.stop(now + 0.32);
}

/** Thuds for every hit passed since the last frame. */
export function impact(move, from, to) {
  for (const hit of move.hits ?? []) if (from < hit.t && to >= hit.t) thud(Math.min(1, hit.hard));
}

export function shake(camera, move, t) {
  for (const hit of move.hits ?? []) {
    const since = t - hit.t;
    if (since < 0 || since > 0.28) continue;
    const size = 0.07 * hit.hard * (1 - since / 0.28) ** 2;
    camera.position.x += Math.sin(since * 120) * size;
    camera.position.y += Math.cos(since * 90) * size;
  }
}
