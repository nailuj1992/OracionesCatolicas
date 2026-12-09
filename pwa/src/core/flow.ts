/**
 * Shared flow types. Each guided prayer (rosary, novena) is a pure state machine:
 *   next(state) / back(state) -> Transition
 * Screens render from state; navigation never mutates.
 */

/** Places outside a flow that a transition can leave to (Android Activities outside the flow). */
export type ExitTarget = 'home' | 'rosaryHome' | 'ninthHome';

export type Transition<S> =
  | { kind: 'step'; state: S }
  | { kind: 'exit'; to: ExitTarget };

export const step = <S>(state: S): Transition<S> => ({ kind: 'step', state });
export const exit = <S = never>(to: ExitTarget): Transition<S> => ({ kind: 'exit', to });
