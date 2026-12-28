import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';

const OFFSETS = {
  up: ['0px', '28px'],
  down: ['0px', '-28px'],
  left: ['28px', '0px'],
  right: ['-28px', '0px'],
  none: ['0px', '0px'],
};

// One observer shared by every Reveal of the page.
const callbacks = new WeakMap();
let observer;
function observe(el, callback) {
  observer ??= new IntersectionObserver(
    (entries) => entries.forEach((e) => callbacks.get(e.target)?.(e.isIntersecting)),
    { rootMargin: '0px 0px -8% 0px' }
  );
  callbacks.set(el, callback);
  observer.observe(el);
  return () => {
    callbacks.delete(el);
    observer.unobserve(el);
  };
}

const noSubscription = () => () => {};
/** True only while React takes over a prerendered page. */
function useIsHydrating() {
  return useSyncExternalStore(noSubscription, () => false, () => true);
}

/**
 * Smooth scroll-triggered reveal animation, used throughout the site
 * (styles: [data-reveal] in animations.css).
 * The HTML is always visible: prerendered pages show up at once, and only
 * what is still below the screen gets hidden, then revealed on scroll.
 */
export default function Reveal({
  children,
  as: Tag = 'div',
  direction = 'up',
  delay = 0,
  duration = 0.7,
  ...rest
}) {
  const ref = useRef(null);
  const hydrating = useIsHydrating();

  useLayoutEffect(() => {
    const el = ref.current;
    const [x, y] = OFFSETS[direction] || OFFSETS.up;
    let timer;
    const hide = () => {
      el.style.setProperty('--reveal-x', x);
      el.style.setProperty('--reveal-y', y);
      el.style.setProperty('--reveal-delay', `${delay}s`);
      el.style.setProperty('--reveal-duration', `${duration}s`);
      el.dataset.reveal = 'hidden';
    };
    if (!hydrating) hide();

    const stop = observe(el, (visible) => {
      if (!visible) {
        if (!el.dataset.reveal) hide();
        return;
      }
      stop();
      if (!el.dataset.reveal) return;
      el.dataset.reveal = 'shown';
      // Hand the element back to its own CSS transitions (hover effects…)
      timer = setTimeout(() => delete el.dataset.reveal, (delay + duration) * 1000 + 100);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
    // Runs once per element: the animation never replays.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Tag ref={ref} {...rest}>
      {children}
    </Tag>
  );
}
