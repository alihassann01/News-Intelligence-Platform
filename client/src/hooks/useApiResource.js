import { useEffect, useState } from 'react';

export function useApiResource(load, refreshKey) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    setState((previous) => ({ data: previous.data, error: null, loading: true }));

    load(controller.signal).then(
      ({ data }) => {
        if (!controller.signal.aborted) setState({ data, error: null, loading: false });
      },
      (error) => {
        if (!controller.signal.aborted) {
          setState((previous) => ({ data: previous.data, error, loading: false }));
        }
      }
    );

    return () => controller.abort();
  }, [load, attempt, refreshKey]);

  return { ...state, reload: () => setAttempt((count) => count + 1) };
}
