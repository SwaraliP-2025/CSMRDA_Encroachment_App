import React from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

export type IconName = 'dashboard' | 'alerts' | 'cases' | 'compliance' | 'property' | 'check' | 'file' | 'menu' | 'back';

export function Icon({ name, size = 20, color = '#14233B' }: { name: IconName; size?: number; color?: string }) {
  const common = { fill: 'none' as const, stroke: color, strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel={name}>
      {name === 'dashboard' && <>
        <Rect {...common} x="3" y="3" width="8" height="8" rx="1" />
        <Rect {...common} x="13" y="3" width="8" height="5" rx="1" />
        <Rect {...common} x="13" y="10" width="8" height="11" rx="1" />
        <Rect {...common} x="3" y="13" width="8" height="8" rx="1" />
      </>}
      {name === 'alerts' && <>
        <Path {...common} d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <Path {...common} d="M10 21h4" />
      </>}
      {name === 'cases' && <>
        <Path {...common} d="M4 5h16v16H4zM8 3h8v4H8z" />
        <Line {...common} x1="8" y1="11" x2="16" y2="11" />
        <Line {...common} x1="8" y1="15" x2="16" y2="15" />
      </>}
      {name === 'compliance' && <>
        <Circle {...common} cx="12" cy="12" r="9" />
        <Path {...common} d="m8 12 2.5 2.5L16 9" />
      </>}
      {name === 'property' && <>
        <Path {...common} d="m3 10 9-7 9 7v10H3z" />
        <Path {...common} d="M9 20v-6h6v6" />
      </>}
      {name === 'check' && <Path {...common} d="m5 12 4 4L19 6" />}
      {name === 'file' && <>
        <Path {...common} d="M6 3h8l5 5v13H6z" />
        <Path {...common} d="M14 3v6h5M9 13h7M9 17h7" />
      </>}
      {name === 'menu' && <>
        <Line {...common} x1="3" y1="6" x2="21" y2="6" />
        <Line {...common} x1="3" y1="12" x2="21" y2="12" />
        <Line {...common} x1="3" y1="18" x2="21" y2="18" />
      </>}
      {name === 'back' && <Path {...common} d="M19 12H5m7-7-7 7 7 7" />}
    </Svg>
  );
}
