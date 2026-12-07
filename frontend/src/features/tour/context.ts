import { createContext, useContext } from 'react';

export interface TourContextValue {
  /** Begin (or restart) the tour from step 1. */
  start: () => void;
  active: boolean;
}

export const TourContext = createContext<TourContextValue>({ start: () => {}, active: false });

export const useTour = () => useContext(TourContext);

/** Tests set VITE_TOUR_AUTOSTART=false so the first-login tour does not cover unrelated pages. */
export const tourAutoStartEnabled = () => import.meta.env.VITE_TOUR_AUTOSTART !== 'false';
