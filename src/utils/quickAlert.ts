/**
 * Quick Rounds alerts (owner's request, 22 Dec 2026): a soft tone and a short vibration 10 seconds before betting
 * closes, and when the player's round ends. The player can turn them off on the chart (the setting is kept in this
 * browser). Phones play sound only after the page has been tapped once, and some browsers can't vibrate; then the
 * alert is simply skipped.
 */
let context: AudioContext | null = null;

export type AlertKind = "close" | "win" | "lose";

export function playAlert(kind: AlertKind): void {
  try {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Context) {
      context ??= new Context();
      const audio = context;
      if (audio.state === "suspended") void audio.resume().catch(() => undefined);
      const notes = kind === "win" ? [660, 880] : kind === "lose" ? [440, 330] : [880];
      notes.forEach((frequency, index) => {
        const tone = audio.createOscillator();
        const gain = audio.createGain();
        const start = audio.currentTime + index * 0.16;
        tone.type = "sine";
        tone.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);
        tone.connect(gain);
        gain.connect(audio.destination);
        tone.start(start);
        tone.stop(start + 0.16);
      });
    }
  } catch { /* no sound on this device */ }
  try {
    if (typeof navigator.vibrate === "function") navigator.vibrate(kind === "close" ? 80 : [60, 60, 120]);
  } catch { /* no vibration on this device */ }
}
