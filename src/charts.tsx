import React from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { T, bilingual } from './ui';
import { colors } from './theme';

export interface ChartDatum {
  label: string;
  value: number;
  color: string;
}

function sectorPath(start: number, end: number, radius: number) {
  const cx = radius;
  const cy = radius;
  const point = (angle: number) => {
    const radians = (angle - 90) * Math.PI / 180;
    return [cx + radius * Math.cos(radians), cy + radius * Math.sin(radians)];
  };
  const [sx, sy] = point(start);
  const [ex, ey] = point(end);
  const largeArc = end - start > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${sx} ${sy} A ${radius} ${radius} 0 ${largeArc} 1 ${ex} ${ey} Z`;
}

export function DonutChart({ data, total }: { data: ChartDatum[]; total: number }) {
  const { width } = useWindowDimensions();
  const size = Math.max(128, Math.min(168, width * 0.42));
  const radius = size / 2;
  const innerRadius = radius * 0.62;
  const positive = data.filter((item) => item.value > 0);
  let start = 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Circle cx={radius} cy={radius} r={radius} fill="#E8EDF4" />
          {total > 0 && positive.map((item) => {
            const end = start + item.value / total * 360;
            const path = sectorPath(start, end, radius);
            start = end;
            return <Path key={item.label} d={path} fill={item.color} />;
          })}
          <Circle cx={radius} cy={radius} r={innerRadius} fill={colors.card} />
        </Svg>
        <View style={{ position: 'absolute', alignItems: 'center', gap: 1 }}>
          <T bold style={{ fontSize: 23, lineHeight: 27 }}>{total}</T>
          <T muted style={{ fontSize: 14, letterSpacing: 0.7 }}>{bilingual('एकूण', 'TOTAL')}</T>
        </View>
      </View>
      <View style={{ flex: 1, gap: 7 }}>
        {data.map((item) => (
          <View key={item.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: item.color }} />
            <T muted style={{ flex: 1, fontSize: 14 }} numberOfLines={1}>{item.label}</T>
            <View style={{ minWidth: 34, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 7, alignItems: 'center', backgroundColor: '#F1F3F6' }}>
              <T bold style={{ fontSize: 14 }}>{item.value}</T>
            </View>
            <T muted style={{ width: 40, textAlign: 'right', fontSize: 13 }}>
              {total > 0 ? `${Math.round(item.value / total * 100)}%` : '0%'}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

export function HorizontalBars({ data }: { data: ChartDatum[] }) {
  const max = Math.max(1, ...data.map((item) => item.value));
  return (
    <View style={{ gap: 13 }}>
      {data.map((item) => (
        <View key={item.label} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <T muted style={{ flex: 1, fontSize: 14 }}>{item.label}</T>
            <View style={{ minWidth: 36, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7, alignItems: 'center', backgroundColor: '#F1F3F6' }}>
              <T bold style={{ fontSize: 14 }}>{item.value}</T>
            </View>
          </View>
          <View style={{ height: 8, borderRadius: 5, backgroundColor: '#E8EDF4', overflow: 'hidden' }}>
            <View style={{ width: `${item.value / max * 100}%`, height: '100%', backgroundColor: item.color, borderRadius: 5 }} />
          </View>
        </View>
      ))}
    </View>
  );
}
