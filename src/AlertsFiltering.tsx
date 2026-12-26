import React, { useMemo, useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { Btn, Card, H, Pill, T, bilingual } from './ui';
import { colors } from './theme';
import { AlertItem } from './types';
import { useLanguageStore } from './i18n';

export type AlertFilterType = 'all' | 'expired' | 'due_soon' | 'notice1' | 'notice2' | 'notice3';
export type AlertSortType = 'deadline' | 'owner' | 'case_id';

interface AlertsFilteringProps {
  alerts: AlertItem[];
  onFilterChange?: (filter: AlertFilterType) => void;
  onSortChange?: (sort: AlertSortType) => void;
}

/**
 * Filter and sort controls for alerts
 */
export function AlertsFilterControls({
  currentFilter,
  currentSort,
  onFilterChange,
  onSortChange,
}: {
  currentFilter: AlertFilterType;
  currentSort: AlertSortType;
  onFilterChange?: (filter: AlertFilterType) => void;
  onSortChange?: (sort: AlertSortType) => void;
}) {
  const language = useLanguageStore((s) => s.language);

  const filters: Array<{ key: AlertFilterType; label: string; mr: string }> = [
    { key: 'all', label: 'All alerts', mr: 'सर्व सूचना' },
    { key: 'expired', label: 'Expired', mr: 'मुदत संपली' },
    { key: 'due_soon', label: 'Due soon', mr: 'लवकरच संपणार' },
    { key: 'notice1', label: 'Notice 1', mr: 'नोटीस 1' },
    { key: 'notice2', label: 'Notice 2', mr: 'नोटीस 2' },
    { key: 'notice3', label: 'Notice 3', mr: 'नोटीस 3' },
  ];

  const sorts: Array<{ key: AlertSortType; label: string; mr: string }> = [
    { key: 'deadline', label: 'By deadline', mr: 'मुदतीनुसार' },
    { key: 'owner', label: 'By owner', mr: 'मालकांचे नाव' },
    { key: 'case_id', label: 'By case ID', mr: 'केस क्रमांक' },
  ];

  return (
    <Card style={{ gap: 12 }}>
      <View>
        <T bold style={{ marginBottom: 8 }}>{bilingual('फिल्टर करें', 'Filter by')}</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {filters.map((f) => (
            <Pressable
              key={f.key}
              onPress={() => onFilterChange?.(f.key)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 20,
                backgroundColor: currentFilter === f.key ? colors.navy : colors.line,
              }}
            >
              <T
                bold={currentFilter === f.key}
                style={{
                  color: currentFilter === f.key ? '#fff' : colors.muted,
                  fontSize: 12,
                }}
              >
                {language === 'mr' ? f.mr : f.label}
              </T>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View>
        <T bold style={{ marginBottom: 8 }}>{bilingual('क्रमांकित करें', 'Sort by')}</T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {sorts.map((s) => (
            <Pressable
              key={s.key}
              onPress={() => onSortChange?.(s.key)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 20,
                backgroundColor: currentSort === s.key ? colors.blue : colors.line,
                borderWidth: 1,
                borderColor: currentSort === s.key ? colors.blue : colors.line,
              }}
            >
              <T
                bold={currentSort === s.key}
                style={{
                  color: currentSort === s.key ? '#fff' : colors.muted,
                  fontSize: 12,
                }}
              >
                {language === 'mr' ? s.mr : s.label}
              </T>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Card>
  );
}

/**
 * Filter and sort alerts based on selected criteria
 */
export function useFilteredAndSortedAlerts(
  alerts: AlertItem[],
  filter: AlertFilterType,
  sort: AlertSortType,
) {
  return useMemo(() => {
    // Apply filter
    let filtered = alerts;
    if (filter === 'expired') {
      filtered = alerts.filter((a) => a.kind !== 'DUE_SOON');
    } else if (filter === 'due_soon') {
      filtered = alerts.filter((a) => a.kind === 'DUE_SOON');
    } else if (filter.startsWith('notice')) {
      const noticeNum = parseInt(filter.slice(-1)) as 1 | 2 | 3;
      filtered = alerts.filter((a) => a.noticeNo === noticeNum);
    }

    // Apply sort
    const sorted = [...filtered];
    if (sort === 'deadline') {
      sorted.sort((a, b) => a.dueAt - b.dueAt);
    } else if (sort === 'owner') {
      sorted.sort((a, b) => a.ownerName.localeCompare(b.ownerName));
    } else if (sort === 'case_id') {
      sorted.sort((a, b) => a.uniqueId.localeCompare(b.uniqueId));
    }

    return sorted;
  }, [alerts, filter, sort]);
}

/**
 * Alert statistics summary
 */
export function AlertsStatistics({ alerts }: { alerts: AlertItem[] }) {
  const language = useLanguageStore((s) => s.language);

  const expired = alerts.filter((a) => a.kind !== 'DUE_SOON').length;
  const dueSoon = alerts.filter((a) => a.kind === 'DUE_SOON').length;
  const notice1 = alerts.filter((a) => a.noticeNo === 1).length;
  const notice2 = alerts.filter((a) => a.noticeNo === 2).length;
  const notice3 = alerts.filter((a) => a.noticeNo === 3).length;

  return (
    <Card style={{ gap: 10 }}>
      <H>{bilingual('सूचना सारांश', 'Alert Summary')}</H>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 100, alignItems: 'center', paddingVertical: 8, backgroundColor: colors.bg, borderRadius: 6 }}>
          <T bold style={{ fontSize: 18, color: colors.red }}>{expired}</T>
          <T muted style={{ fontSize: 11 }}>{bilingual('मुदत संपली', 'Expired')}</T>
        </View>
        <View style={{ flex: 1, minWidth: 100, alignItems: 'center', paddingVertical: 8, backgroundColor: colors.bg, borderRadius: 6 }}>
          <T bold style={{ fontSize: 18, color: colors.amber }}>{dueSoon}</T>
          <T muted style={{ fontSize: 11 }}>{bilingual('लवकरच संपणार', 'Due soon')}</T>
        </View>
        <View style={{ flex: 1, minWidth: 100, alignItems: 'center', paddingVertical: 8, backgroundColor: colors.bg, borderRadius: 6 }}>
          <T bold style={{ fontSize: 18, color: colors.navy }}>{notice1}</T>
          <T muted style={{ fontSize: 11 }}>{bilingual('नोटीस 1', 'Notice 1')}</T>
        </View>
        <View style={{ flex: 1, minWidth: 100, alignItems: 'center', paddingVertical: 8, backgroundColor: colors.bg, borderRadius: 6 }}>
          <T bold style={{ fontSize: 18, color: colors.navy }}>{notice2}</T>
          <T muted style={{ fontSize: 11 }}>{bilingual('नोटीस 2', 'Notice 2')}</T>
        </View>
        <View style={{ flex: 1, minWidth: 100, alignItems: 'center', paddingVertical: 8, backgroundColor: colors.bg, borderRadius: 6 }}>
          <T bold style={{ fontSize: 18, color: colors.navy }}>{notice3}</T>
          <T muted style={{ fontSize: 11 }}>{bilingual('नोटीस 3', 'Notice 3')}</T>
        </View>
      </View>
    </Card>
  );
}

/**
 * Priority indicator for alert urgency
 */
export function AlertPriorityBadge({ alert }: { alert: AlertItem }) {
  const now = Date.now();
  const timeUntilDue = alert.dueAt - now;
  const daysUntilDue = timeUntilDue / (1000 * 60 * 60 * 24);

  let priority: 'critical' | 'high' | 'medium' | 'low';
  let label: string;
  let bgColor: string;

  if (alert.kind !== 'DUE_SOON') {
    // Expired
    priority = 'critical';
    label = '🔴 Critical';
    bgColor = colors.red;
  } else if (daysUntilDue < 1) {
    priority = 'high';
    label = '🟠 High';
    bgColor = colors.amber;
  } else if (daysUntilDue < 3) {
    priority = 'medium';
    label = '🟡 Medium';
    bgColor = colors.amber;
  } else {
    priority = 'low';
    label = '🟢 Low';
    bgColor = colors.blue;
  }

  return (
    <View
      style={{
        paddingHorizontal: 8,
        paddingVertical: 4,
        backgroundColor: bgColor,
        borderRadius: 12,
      }}
    >
      <T bold style={{ color: '#fff', fontSize: 10 }}>{label}</T>
    </View>
  );
}
