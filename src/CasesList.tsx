import React from 'react';
import { View, ActivityIndicator, Pressable, Text, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useCasesWithSync } from './hooks/useCasesWithSync';
import { BackendCase } from './apiClient';
import { colors } from './theme';
import { bilingual, Card, T } from './ui';
import { useLanguageStore } from './i18n';

interface CasesListProps {
  onCaseSelect?: (caseId: string) => void;
  filter?: 'all' | 'active' | 'closed';
  maxItems?: number;
}

/**
 * Cases list component powered by TanStack Query
 * Automatically handles loading, errors, caching, and refetching
 */
export function CasesList({
  onCaseSelect,
  filter = 'all',
  maxItems,
}: CasesListProps) {
  const router = useRouter();
  useLanguageStore((s) => s.language);

  // TanStack Query hook with automatic sync
  const { data: cases = [], isLoading, error, isFetching, refetch } = useCasesWithSync();

  const filteredCases = cases.filter((caseRecord) => {
    if (filter === 'active') return caseRecord.status === 'OPEN';
    if (filter === 'closed') return caseRecord.status === 'CLOSED';
    return true;
  });

  const displayCases = maxItems ? filteredCases.slice(0, maxItems) : filteredCases;

  const handleCasePress = (caseId: string) => {
    if (onCaseSelect) {
      onCaseSelect(caseId);
    } else {
      router.push(`/case/${caseId}`);
    }
  };

  if (error) {
    return (
      <Card style={{ backgroundColor: colors.red + '11', borderColor: colors.red }}>
        <T style={{ color: colors.red, fontWeight: '600' }}>
          {bilingual('प्रकरणे लोड करता आली नाहीत', 'Failed to load cases')}
        </T>
        <T style={{ color: colors.red, fontSize: 14, marginTop: 4 }}>
          {error instanceof Error ? error.message : String(error)}
        </T>
        <Pressable
          style={{ marginTop: 12 }}
          onPress={() => refetch()}
        >
          <T style={{ color: colors.navy, fontWeight: '600' }}>
            {bilingual('पुन्हा प्रयत्न करा', 'Retry')}
          </T>
        </Pressable>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={colors.navy} size="large" />
        <T style={{ marginTop: 12 }}>
          {bilingual('प्रकरणे लोड होत आहेत...', 'Loading cases...')}
        </T>
      </View>
    );
  }

  if (displayCases.length === 0) {
    return (
      <Card>
        <T muted>
          {bilingual('कोणती प्रकरणे आढळली नाहीत', 'No cases found')}
        </T>
      </Card>
    );
  }

  return (
    <View style={{ gap: 8 }}>
      {/* Sync indicator */}
      {isFetching && (
        <View style={styles.syncingIndicator}>
          <ActivityIndicator size="small" color={colors.navy} />
          <T style={{ fontSize: 12, color: colors.muted, marginLeft: 6 }}>
            {bilingual('समक्रमण सुरू आहे...', 'Syncing...')}
          </T>
        </View>
      )}

      {/* Cases list */}
      {displayCases.map((caseRecord) => (
        <CaseListItem
          key={caseRecord.id}
          caseRecord={caseRecord}
          onPress={() => handleCasePress(caseRecord.id)}
        />
      ))}

      {/* Show more button if limited */}
      {maxItems && filteredCases.length > maxItems && (
        <Pressable
          style={styles.showMoreButton}
          onPress={() => router.push('/(tabs)/cases')}
        >
          <T style={{ color: colors.navy, fontWeight: '600' }}>
            {bilingual(
              `${filteredCases.length - maxItems} अधिक प्रकरणे दर्शवा`,
              `Show ${filteredCases.length - maxItems} more cases`,
            )}
          </T>
        </Pressable>
      )}
    </View>
  );
}

interface CaseListItemProps {
  caseRecord: BackendCase;
  onPress: () => void;
}

/**
 * Individual case item component
 */
function CaseListItem({
  caseRecord,
  onPress,
}: CaseListItemProps) {
  const statusColor = caseRecord.status === 'OPEN' ? colors.navy : colors.green;

  return (
    <Pressable onPress={onPress} style={[styles.caseItem, { borderLeftColor: statusColor }]}>
      <View style={styles.caseItemHeader}>
        <T bold style={{ flex: 1 }}>
          {caseRecord.title}
        </T>
        <T style={{ color: statusColor, fontWeight: '600', fontSize: 12 }}>
          {caseRecord.status}
        </T>
      </View>

      <T muted style={{ fontSize: 13, marginVertical: 4 }}>
        {caseRecord.village.name}
        {caseRecord.surveyNumber ? ` · ${caseRecord.surveyNumber}` : ''}
      </T>

      <View style={styles.caseItemFooter}>
        <T style={{ fontSize: 12, color: colors.muted }}>
          {caseRecord.referenceNumber ?? caseRecord.id}
        </T>
        <T style={{ fontSize: 12, color: colors.muted }}>
          {bilingual('नोंदवले', 'By')}: {caseRecord.createdBy.name}
        </T>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  syncingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.line,
  },
  caseItem: {
    backgroundColor: colors.card,
    borderRadius: 8,
    padding: 12,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: colors.line,
  },
  caseItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  caseItemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  showMoreButton: {
    backgroundColor: colors.card,
    borderRadius: 6,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.navy,
  },
});
