// Shows the exact location the messages will carry, so you can see it is working.
import { useEffect, useState } from 'react';
import { gpsLine, isExact, type Place } from './alert';
import { font, useTheme } from './theme';
import { Words } from './ui';

export function Where({ place, size = 17, color }: { place: Place | null; size?: number; color?: string }) {
  const t = useTheme();
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 5000);
    return () => clearInterval(timer);
  }, []);
  const ink = color ?? t.ink;
  if (!place) return <Words style={{ color: ink, fontSize: size }}>Finding your location...</Words>;
  return (
    <>
      <Words selectable style={{ color: ink, fontFamily: font.bold, fontSize: size, lineHeight: size * 1.35 }}>{gpsLine(place)}</Words>
      {!!place.address && <Words selectable style={{ color: ink, fontSize: size - 1, lineHeight: size * 1.35 }}>Near {place.address}</Words>}
      {!isExact(place, Date.now()) && <Words style={{ color: color ?? t.muted, fontSize: 15, lineHeight: 21 }}>Still getting more exact. Go near a window or outside if you can.</Words>}
    </>
  );
}
