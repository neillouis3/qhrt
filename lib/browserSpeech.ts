function scoreVoice(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  const lang = voice.lang.toLowerCase();
  if (lang && !lang.startsWith('en')) return -1;
  if (/\b(david|mark|guy|fred|ravi)\b/.test(name) || /\bmale\b/.test(name)) return 0;
  if (/\b(aria|jenny|nancy|sara|sonya|zira|samantha|moira|veena|karen|tessa)\b/.test(name)) return 8;
  if (/natural|neural/.test(name)) return 7;
  if (/female|woman/.test(name)) return 6;
  if (/google/.test(name)) return 4;
  return voice.default ? 2 : 3;
}

export function pickBrowserVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  let best: SpeechSynthesisVoice | undefined;
  let bestScore = -1;
  for (const voice of voices) {
    const score = scoreVoice(voice);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return bestScore > 0 ? best : undefined;
}

/** Last-resort OS speech when ElevenLabs is not configured. Avoids the default male robotic voice. */
export function speakInBrowser(text: string, rate: number, onend: () => void): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    onend();
    return;
  }
  window.speechSynthesis.cancel();

  let started = false;
  const speak = () => {
    if (started) return;
    started = true;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.pitch = 1;
    const picked = pickBrowserVoice(window.speechSynthesis.getVoices());
    if (picked) utterance.voice = picked;
    utterance.onend = onend;
    utterance.onerror = onend;
    window.speechSynthesis.speak(utterance);
  };

  if (window.speechSynthesis.getVoices().length > 0) {
    speak();
    return;
  }
  const timer = window.setTimeout(speak, 400);
  window.speechSynthesis.addEventListener(
    'voiceschanged',
    () => {
      window.clearTimeout(timer);
      speak();
    },
    { once: true }
  );
}
