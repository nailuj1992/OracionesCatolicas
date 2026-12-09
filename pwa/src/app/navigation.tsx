/**
 * History-backed navigation. Each entry stores `{ route, prev }`:
 *  - `navigate(r)` pushes a new entry;
 *  - `goBack(target)` pops when the previous entry is exactly `target` (so the browser /
 *    swipe-back and the in-app "Previous" button stay in sync), otherwise replaces;
 *  - reload restores the route from `history.state`.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { HOME, sameRoute, type Route } from './routes';

interface Entry {
  route: Route;
  prev: Route | null;
}

interface Navigation {
  route: Route;
  navigate(route: Route): void;
  goBack(target: Route): void;
  /** Leaves to a fresh screen without a "previous" link (e.g. Home after finishing a prayer). */
  reset(route: Route): void;
}

const NavigationContext = createContext<Navigation | null>(null);

const urlFor = (route: Route): string => `#/${route.name}`;

function readEntry(): Entry | null {
  const s = window.history.state as Partial<Entry> | null;
  return s && s.route ? { route: s.route, prev: s.prev ?? null } : null;
}

export function NavigationProvider({ children, initial = HOME }: { children: ReactNode; initial?: Route }) {
  const [entry, setEntry] = useState<Entry>(() => {
    const existing = readEntry();
    if (existing) return existing;
    const fresh = { route: initial, prev: null };
    window.history.replaceState(fresh, '', urlFor(initial));
    return fresh;
  });

  useEffect(() => {
    const onPop = () => setEntry(readEntry() ?? { route: HOME, prev: null });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // New screen starts at the top, like a new Activity.
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [entry.route]);

  const navigate = useCallback((route: Route) => {
    setEntry((current) => {
      const next = { route, prev: current.route };
      window.history.pushState(next, '', urlFor(route));
      return next;
    });
  }, []);

  const goBack = useCallback(
    (target: Route) => {
      if (entry.prev && sameRoute(entry.prev, target)) {
        window.history.back(); // popstate updates the entry
        return;
      }
      const next = { route: target, prev: null };
      window.history.replaceState(next, '', urlFor(target));
      setEntry(next);
    },
    [entry.prev],
  );

  const reset = useCallback((route: Route) => {
    const next = { route, prev: null };
    window.history.pushState(next, '', urlFor(route));
    setEntry(next);
  }, []);

  const value = useMemo(() => ({ route: entry.route, navigate, goBack, reset }), [entry.route, navigate, goBack, reset]);
  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

export function useNavigation(): Navigation {
  const nav = useContext(NavigationContext);
  if (!nav) throw new Error('useNavigation must be used inside <NavigationProvider>');
  return nav;
}
