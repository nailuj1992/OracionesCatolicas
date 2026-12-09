import type { Transition } from '../core/flow';
import { useNavigation } from '../app/navigation';
import { exitRoute, HOME, type Route } from '../app/routes';

/** Wires a pure flow transition (core/rosary, core/ninth) to app navigation. */
export function useFlowNavigation<S>(toRoute: (state: S) => Route) {
  const { navigate, goBack, reset } = useNavigation();
  return {
    forward(t: Transition<S>) {
      if (t.kind === 'step') navigate(toRoute(t.state));
      else reset(exitRoute(t.to));
    },
    backward(t: Transition<S>) {
      goBack(t.kind === 'step' ? toRoute(t.state) : exitRoute(t.to));
    },
    home: () => reset(HOME),
  };
}

export { tick } from '../app/native';
