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

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices?.() ?? [];
  const en = voices.filter((v) => v.lang?.toLowerCase().startsWith('en'));
  return en.find((v) => v.localService && /natural|google|samantha|aria|jenny/i.test(v.name)) ?? en.find((v) => v.default) ?? en[0];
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
    const u = new window.SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.98;
    const voice = pickVoice();
    if (voice) u.voice = voice;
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
