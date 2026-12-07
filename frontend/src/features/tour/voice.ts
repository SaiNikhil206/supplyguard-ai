import { useCallback, useEffect, useRef, useState } from 'react';

export interface VoicePrefs {
  muted: boolean;
  autoPlay: boolean;
}

const KEY = 'sg.tour.voice.v1';
const DEFAULTS: VoicePrefs = { muted: false, autoPlay: true };
/** Pause between the end of one step's narration and the next step. */
export const AUTO_ADVANCE_MS = 900;

export function readVoicePrefs(): VoicePrefs {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<VoicePrefs> | null;
    if (v) return { muted: v.muted === true, autoPlay: v.autoPlay !== false };
  } catch {
    /* storage unavailable or corrupt */
  }
  return DEFAULTS;
}

export function writeVoicePrefs(p: VoicePrefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

export const speechSupported = () =>
  typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined';

/** Higher is better: neural / "natural" online voices sound human, classic desktop voices sound robotic. */
function scoreVoice(v: SpeechSynthesisVoice): number {
  const n = v.name.toLowerCase();
  let score = 0;
  if (/natural|neural/.test(n)) score += 100; // Edge: "Microsoft Aria Online (Natural)", "Jenny", "Guy"
  if (/google (us|uk) english/.test(n)) score += 60;
  if (/samantha|ava|allison|serena|daniel|karen|moira|aria|jenny|libby|sonia/.test(n)) score += 40; // macOS / iOS / Windows favourites
  if (/premium|enhanced/.test(n)) score += 30;
  if (/en-us|en-gb|en_us|en_gb/.test(v.lang.toLowerCase().replace('_', '-'))) score += 10;
  if (!v.localService) score += 5; // online voices are usually neural
  if (/espeak|compact|zira|david|mark/.test(n)) score -= 40; // the classic robotic ones
  return score;
}

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices?.() ?? [];
  const en = voices.filter((v) => v.lang?.toLowerCase().startsWith('en'));
  return [...en].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0];
}

/** Browsers load voices asynchronously: wait briefly for them so the best voice is picked on the first step. */
function voicesReady(): Promise<void> {
  const synth = window.speechSynthesis;
  if ((synth.getVoices?.() ?? []).length > 0 || typeof synth.addEventListener !== 'function') return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener('voiceschanged', done);
      window.clearTimeout(t);
      resolve();
    };
    const t = window.setTimeout(done, 600);
    synth.addEventListener('voiceschanged', done);
  });
}

interface Options {
  text: string;
  /** Narrate only while the tour is running (after the user's start click). */
  enabled: boolean;
  muted: boolean;
  /** Called once when the utterance finishes naturally (not when cancelled). */
  onEnd: () => void;
}

/** Reads `text` aloud with the Web Speech API; captions are always rendered by the caller. */
export function useNarration({ text, enabled, muted, onEnd }: Options) {
  const supported = speechSupported();
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [replays, setReplays] = useState(0);
  const onEndRef = useRef(onEnd);
  useEffect(() => {
    onEndRef.current = onEnd;
  });

  useEffect(() => {
    if (!supported || !enabled || muted) return;
    let current = true;
    const synth = window.speechSynthesis;
    synth.cancel();
    void voicesReady().then(() => {
      if (!current) return;
      const u = new window.SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      // A natural pace and pitch; slower or lower sounds more synthetic on most voices.
      u.rate = 1;
      u.pitch = 1.05;
      const voice = pickVoice();
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      }
      u.onstart = () => current && setSpeaking(true);
      u.onend = () => {
        if (!current) return;
        setSpeaking(false);
        setPaused(false);
        onEndRef.current();
      };
      u.onerror = () => {
        if (current) setSpeaking(false);
      };
      synth.speak(u);
    });
    return () => {
      current = false;
      synth.cancel();
      setSpeaking(false);
      setPaused(false);
    };
  }, [supported, enabled, muted, text, replays]);

  const togglePause = useCallback(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    if (synth.paused) {
      synth.resume();
      setPaused(false);
    } else {
      synth.pause();
      setPaused(true);
    }
  }, [supported]);

  const replay = useCallback(() => {
    setReplays((n) => n + 1);
  }, []);

  return { supported, speaking: speaking && !paused, paused, togglePause, replay };
}
