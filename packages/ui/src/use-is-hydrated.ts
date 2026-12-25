import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

/** False on the server and until React has taken over the page, when presses do nothing yet */
export const useIsHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
