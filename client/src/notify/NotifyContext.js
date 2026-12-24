import { createContext, useContext } from 'react';

export const NotifyContext = createContext(() => {});

/** Returns notify(message) for short success messages. */
export const useNotify = () => useContext(NotifyContext);
