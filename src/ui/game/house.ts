import { useEffect, useState } from 'react';
import type { View } from '../../scene/view';
import type * as Data from './houseData';

export type HouseData = typeof Data;

/** Null until the house is there. */
export function useHouseData(): HouseData | null {
  const [data, setData] = useState<HouseData | null>(null);
  useEffect(() => {
    // Without the house there is nothing to point at, and questions stay in the middle.
    void import('./houseData').then(setData).catch(() => undefined);
  }, []);
  return data;
}

/** An area of the drawing in CSS pixels of the page. */
export function onPage(view: View, area: Data.Area): Data.Area {
  const size = view.scale / devicePixelRatio;
  return {
    left: (area.left - view.left) * size,
    top: (area.top - view.top) * size,
    width: area.width * size,
    height: area.height * size,
  };
}
