import { act, render, waitFor } from '@testing-library/react';
import { useSlidingIndicator } from './useSlidingIndicator';

// jsdom has no layout: give elements a box from data attributes.
const proto = HTMLElement.prototype;
const PROPS = ['offsetWidth', 'offsetHeight', 'offsetLeft', 'offsetTop', 'offsetParent'] as const;
const originals = PROPS.map((p) => [p, Object.getOwnPropertyDescriptor(proto, p)] as const);

beforeAll(() => {
  const num = (key: string) =>
    function (this: HTMLElement) {
      return Number(this.dataset[key] ?? 0);
    };
  const getters = {
    offsetWidth: num('w'),
    offsetHeight: num('h'),
    offsetLeft: num('x'),
    offsetTop: num('y'),
    offsetParent: function (this: HTMLElement) {
      return this.parentElement;
    },
  };
  for (const p of PROPS) Object.defineProperty(proto, p, { configurable: true, get: getters[p] });
});
afterAll(() => {
  for (const [p, d] of originals) {
    if (d) Object.defineProperty(proto, p, d);
    else delete (proto as unknown as Record<string, unknown>)[p];
  }
});

const vars = (el: HTMLElement) => ['x', 'y', 'w', 'h'].map((k) => el.style.getPropertyValue(`--indicator-${k}`));

function Row({ on }: { on: number }) {
  const ref = useSlidingIndicator<HTMLDivElement>();
  return (
    <div ref={ref} data-testid="box">
      {[0, 1].map((i) => (
        <button key={i} type="button" aria-pressed={on === i} data-x={i * 100} data-y={3} data-w={90 + i} data-h={30}>
          {i}
        </button>
      ))}
    </div>
  );
}

function Nav({ on }: { on: number }) {
  const ref = useSlidingIndicator<HTMLElement>();
  return (
    <nav ref={ref} data-testid="box">
      <ul data-y={10}>
        {[0, 1].map((i) => (
          <li key={i} data-y={i * 40}>
            <a href="#x" aria-current={on === i ? 'page' : undefined} data-x={8} data-w={200} data-h={36}>
              {i}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

describe('useSlidingIndicator', () => {
  it('publishes the active box, animates only after the first frame, and follows aria-pressed', async () => {
    const view = render(<Row on={0} />);
    const box = view.getByTestId('box');
    expect(vars(box)).toEqual(['0px', '3px', '90px', '30px']);
    expect(box.dataset.indicator).toBe('set');
    await waitFor(() => expect(box.dataset.indicator).toBe('animate'));
    await act(async () => view.rerender(<Row on={1} />));
    await waitFor(() => expect(vars(box)).toEqual(['100px', '3px', '91px', '30px']));
  });

  it('works vertically through nested list items (aria-current)', async () => {
    const view = render(<Nav on={0} />);
    const box = view.getByTestId('box');
    expect(vars(box)).toEqual(['8px', '10px', '200px', '36px']);
    await act(async () => view.rerender(<Nav on={1} />));
    await waitFor(() => expect(vars(box)).toEqual(['8px', '50px', '200px', '36px']));
  });

  it('sets nothing when there is no layout or no active child', () => {
    const view = render(<Row on={-1} />);
    expect(view.getByTestId('box').dataset.indicator).toBeUndefined();
  });
});
