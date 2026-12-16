import { createContext, useContext } from 'react';

export const LiveUpdatesContext = createContext(null);

export function useLiveUpdates() {
  return useContext(LiveUpdatesContext);
}
