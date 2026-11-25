import { isSessionOrAbortError, sessionManager } from '../../api/sessionManager';

export type HomeSectionState<T> =
  | { status: 'loading' }
  | { status: 'loaded'; data: T }
  | { status: 'error'; message: string };

/** Each home section settles independently; late responses cannot cross an unmount or session change. */
export function startHomeSectionRequest<T>(
  load: () => Promise<T>,
  update: (state: HomeSectionState<T>) => void,
  fallbackMessage: string,
): () => void {
  const generation = sessionManager.getGeneration();
  let active = true;
  const isCurrent = () => active && sessionManager.isCurrentGeneration(generation);
  update({ status: 'loading' });
  void Promise.resolve().then(async () => {
    if (!isCurrent()) return;
    try {
      const data = await load();
      if (isCurrent()) update({ status: 'loaded', data });
    } catch (error) {
      if (isCurrent() && !isSessionOrAbortError(error)) {
        update({ status: 'error', message: error instanceof Error ? error.message : fallbackMessage });
      }
    }
  });
  return () => { active = false; };
}
