import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { TourOverlay } from './TourOverlay';
import { TOUR_STEPS } from './steps';
import { readVoicePrefs } from './voice';

vi.mock('./bot/GuideBot3D', () => ({ default: () => <div data-testid="bot-3d" /> }));

interface FakeUtterance {
  text: string;
  onstart?: () => void;
  onend?: () => void;
  onerror?: () => void;
}
const spoken: FakeUtterance[] = [];
const cancel = vi.fn();
const w = window as unknown as Record<string, unknown>;

function installSpeech() {
  spoken.length = 0;
  cancel.mockClear();
  class U {
    text: string;
    lang = '';
    rate = 1;
    voice: unknown = null;
    onstart?: () => void;
    onend?: () => void;
    onerror?: () => void;
    constructor(text: string) {
      this.text = text;
    }
  }
  w.SpeechSynthesisUtterance = U;
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: { speak: (u: FakeUtterance) => spoken.push(u), cancel, pause: vi.fn(), resume: vi.fn(), getVoices: () => [], paused: false },
  });
}
function removeSpeech() {
  delete w.SpeechSynthesisUtterance;
  // @ts-expect-error test cleanup of a stubbed global
  delete window.speechSynthesis;
}

function mockMatchMedia(reduced: boolean) {
  window.matchMedia = ((q: string) => ({
    matches: reduced && q.includes('reduce'),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

const step = TOUR_STEPS[0];
function setup(overrides: { onNext?: () => void } = {}) {
  const onNext = overrides.onNext ?? vi.fn();
  render(
    <TourOverlay
      step={step}
      index={0}
      total={TOUR_STEPS.length}
      onBack={() => {}}
      onNext={onNext}
      onSkip={() => {}}
      onFinish={() => {}}
      returnFocusTo={{ current: null }}
    />,
  );
  return onNext as ReturnType<typeof vi.fn>;
}

beforeEach(() => {
  installSpeech();
  mockMatchMedia(false);
  // Pretend WebGL exists so the (mocked) 3D bot is chosen.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
});
afterEach(() => {
  removeSpeech();
  vi.restoreAllMocks();
  mockMatchMedia(false);
});

describe('tour narration', () => {
  it('reads the step aloud and shows it as captions', async () => {
    setup();
    await waitFor(() => expect(spoken).toHaveLength(1));
    expect(spoken[0].text).toContain(step.title);
    expect(screen.getByTestId('tour-caption')).toHaveTextContent(step.body);
    expect(screen.getByTestId('tour-caption')).toHaveAttribute('aria-live', 'polite');
  });

  it('auto-advances after the utterance ends when Auto-play is on', async () => {
    const onNext = setup();
    await waitFor(() => expect(spoken).toHaveLength(1));
    spoken[0].onend?.();
    await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1), { timeout: 3000 });
  });

  it('does not advance when Auto-play is off, and remembers the choice', async () => {
    const user = userEvent.setup();
    const onNext = setup();
    await user.click(screen.getByRole('button', { name: /Auto-play on/ }));
    expect(screen.getByRole('button', { name: /Auto-play off/ })).toHaveAttribute('aria-pressed', 'false');
    expect(readVoicePrefs().autoPlay).toBe(false);
    await waitFor(() => expect(spoken.length).toBeGreaterThan(0));
    spoken[spoken.length - 1].onend?.();
    await new Promise((r) => setTimeout(r, 1300));
    expect(onNext).not.toHaveBeenCalled();
  });

  it('mute stops speech, hides play controls, and is remembered', async () => {
    const user = userEvent.setup();
    const onNext = setup();
    await waitFor(() => expect(spoken).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: 'Mute' }));
    expect(cancel).toHaveBeenCalled();
    expect(readVoicePrefs().muted).toBe(true);
    expect(screen.queryByRole('button', { name: 'Replay step' })).toBeNull();
    expect(spoken).toHaveLength(1);
    expect(onNext).not.toHaveBeenCalled();
    expect(screen.getByTestId('tour-caption')).toHaveTextContent(step.body);
  });

  it('replay speaks the step again', async () => {
    const user = userEvent.setup();
    setup();
    await waitFor(() => expect(spoken).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: 'Replay step' }));
    await waitFor(() => expect(spoken).toHaveLength(2));
  });

  it('falls back to captions only without speechSynthesis', async () => {
    removeSpeech();
    setup();
    expect(screen.getByTestId('tour-caption')).toHaveTextContent(step.body);
    expect(screen.getByText(/captions only/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mute' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
  });
});

describe('guide bot', () => {
  it('uses the lazy 3D bot when motion and WebGL are available', async () => {
    setup();
    expect(await screen.findByTestId('bot-3d')).toBeInTheDocument();
  });

  it('shows the still bot with prefers-reduced-motion', () => {
    mockMatchMedia(true);
    setup();
    expect(screen.getByTestId('guide-bot-static')).toBeInTheDocument();
    expect(screen.queryByTestId('bot-3d')).toBeNull();
  });

  it('keeps three.js out of the main bundle: only bot/GuideBot3D imports it', () => {
    const files = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const offenders = Object.entries(files)
      .filter(([path]) => !path.includes('/features/tour/bot/') && !/\.test\.tsx?$/.test(path))
      .filter(([, src]) => /from\s+['"](three|@react-three\/[^'"]+)['"]|import\(\s*['"](three|@react-three)/.test(src))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
    const dock = files['/src/features/tour/BotDock.tsx'];
    expect(dock).toMatch(/lazy\(\(\) => import\('\.\/bot\/GuideBot3D'\)\)/);
    expect(dock).not.toMatch(/^import .*GuideBot3D/m);
  });
});
