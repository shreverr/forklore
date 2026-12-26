// Voice cloning takes WAV, and browsers record WebM or MP4.

/** Mono samples from -1 to 1 as a 16-bit WAV file. */
export function wav(samples: Float32Array, hz: number): Blob {
  const v = new DataView(new ArrayBuffer(44 + samples.length * 2)), word = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); word(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, hz, true); v.setUint32(28, hz * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); word(36, 'data'); v.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true));
  return new Blob([v.buffer as ArrayBuffer], { type: 'audio/wav' });
}

export async function toWav(recording: Blob, hz = 24000): Promise<Blob> {
  const ctx = new AudioContext();
  try {
    const sound = await ctx.decodeAudioData(await recording.arrayBuffer()), off = new OfflineAudioContext(1, Math.ceil(sound.duration * hz), hz), src = off.createBufferSource();
    src.buffer = sound; src.connect(off.destination); src.start();
    return wav((await off.startRendering()).getChannelData(0), hz);
  } finally { void ctx.close(); }
}
