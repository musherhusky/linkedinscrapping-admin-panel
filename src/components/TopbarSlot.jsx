import { createContext, useContext, useEffect } from 'react';

// Lets a tab render its title + controls into the global white topbar
// instead of inside its own scrolling content. Desktop only.
const TopbarContext = createContext(() => {});

export function TopbarProvider({ value, children }) {
  return <TopbarContext.Provider value={value}>{children}</TopbarContext.Provider>;
}

// build: () => ({ title, actions }). deps: primitives that affect the slot.
export function useTopbarSlot(build, deps) {
  const setSlot = useContext(TopbarContext);
  useEffect(() => {
    setSlot(build());
    return () => setSlot(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
