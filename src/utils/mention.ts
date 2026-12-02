import shitpostSoundUrl from "@/assets/sounds/shitpost.mp3";

let mentionAudio: HTMLAudioElement | null = null;

const getMentionAudio = (): HTMLAudioElement | null => {
  if (typeof window === "undefined" || typeof Audio === "undefined") {
    return null;
  }

  if (!mentionAudio) {
    mentionAudio = new Audio(shitpostSoundUrl);
    mentionAudio.preload = "auto";
  }

  return mentionAudio;
};

export const playMentionSound = (): void => {
  const audio = getMentionAudio();
  if (!audio) return;

  audio.currentTime = 0;
  void audio.play().catch((error: unknown) => {
    // Browsers can block audio before user interaction or if media playback is restricted.
    if (import.meta.env.DEV) {
      console.warn("Unable to play mention notification sound:", error);
    }
  });
};
