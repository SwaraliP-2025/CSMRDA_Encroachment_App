import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors } from './theme';
import { T } from './ui';
import { VILLAGES, VillageEntry } from './villages';
import { useLanguageStore } from './i18n';

function normalize(value: string) {
  return value.normalize('NFC').toLocaleLowerCase();
}

export function VillagePicker({
  value,
  onSelect,
}: {
  value: string;
  onSelect: (village: VillageEntry) => void;
}) {
  const language = useLanguageStore((s) => s.language);
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState('');
  const selected = VILLAGES.find((village) => village.nameEn === value);
  const filtered = useMemo(() => {
    const term = normalize(query.trim());
    if (!term) return VILLAGES;
    return VILLAGES.filter((village) =>
      [village.nameEn, village.talukaEn, village.nameMr, village.talukaMr]
        .some((name) => normalize(name).includes(term)),
    );
  }, [query]);

  const choose = (village: VillageEntry) => {
    onSelect(village);
    setVisible(false);
    setQuery('');
  };

  return (
    <>
      <View style={{ gap: 4 }}>
        <T muted>{language === 'mr' ? 'गाव (मौजे) *' : 'Village (Mauje) *'}</T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={selected ? `${selected.nameMr}, ${selected.nameEn}` : language === 'mr' ? 'गाव निवडा' : 'Choose village'}
          onPress={() => setVisible(true)}
          style={styles.trigger}
        >
          {selected ? (
            <>
              <T bold>{language === 'mr' ? selected.nameMr : selected.nameEn}</T>
              <T muted>{language === 'mr' ? selected.talukaMr : selected.talukaEn}</T>
            </>
          ) : (
            <T muted>{language === 'mr' ? 'गाव शोधा आणि निवडा' : 'Search and select a village'}</T>
          )}
        </Pressable>
      </View>

      <Modal
        visible={visible}
        animationType="slide"
        transparent
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.panel}>
            <T bold>{language === 'mr' ? 'गाव निवडा' : 'Choose a village'}</T>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              onChangeText={setQuery}
              placeholder={language === 'mr' ? 'मराठी किंवा इंग्रजीत शोधा' : 'Search in Marathi or English'}
              placeholderTextColor="#6B7280"
              style={styles.search}
              value={query}
            />
            <T muted>{language === 'mr'
              ? `${VILLAGES.length} पैकी ${filtered.length} गावे`
              : `${filtered.length} of ${VILLAGES.length} villages`}</T>
            {filtered.length ? (
              <View style={styles.listContainer}>
                <FlatList
                  data={filtered}
                  keyExtractor={(item) => String(item.id)}
                  keyboardShouldPersistTaps="handled"
                  style={styles.list}
                  renderItem={({ item }) => (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => choose(item)}
                      style={styles.option}
                    >
                      <T bold>{language === 'mr' ? item.nameMr : item.nameEn}</T>
                      <T muted>{language === 'mr' ? item.talukaMr : item.talukaEn}</T>
                    </Pressable>
                  )}
                />
              </View>
            ) : (
              <T muted>{language === 'mr' ? 'गाव सापडले नाही' : 'No village found'}</T>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => setVisible(false)}
              style={styles.cancel}
            >
              <T bold>{language === 'mr' ? 'रद्द करा' : 'Cancel'}</T>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  panel: {
    maxHeight: '90%',
    gap: 10,
    padding: 16,
    borderRadius: 12,
    backgroundColor: colors.card,
  },
  trigger: {
    minHeight: 48,
    justifyContent: 'center',
    gap: 3,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    backgroundColor: '#fff',
  },
  search: {
    padding: 10,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 8,
    backgroundColor: '#fff',
    color: colors.text,
    fontSize: 16,
  },
  list: {
    flex: 1,
  },
  listContainer: {
    height: 200,
  },
  option: {
    gap: 3,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  cancel: {
    alignItems: 'center',
    padding: 10,
    borderWidth: 1,
    borderColor: colors.navy,
    borderRadius: 8,
  },
});
