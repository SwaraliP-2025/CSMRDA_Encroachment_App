import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, TextStyle, View, ViewStyle, TextInputProps } from 'react-native';
import { colors } from './theme';
import { chooseLanguage, t, useLanguageStore } from './i18n';

export const bilingual = chooseLanguage;

export function LanguageToggle() {
  const language = useLanguageStore((s) => s.language);
  const setLanguage = useLanguageStore((s) => s.setLanguage);
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Text style={{ color: colors.muted, fontSize: 14 }}>{t('language.label', language)}:</Text>
      {(['mr', 'en'] as const).map((value) => (
        <Pressable
          key={value}
          accessibilityRole="radio"
          accessibilityState={{ selected: language === value }}
          onPress={() => setLanguage(value)}
          style={{
            borderWidth: 1,
            borderColor: language === value ? colors.navy : colors.line,
            borderRadius: 6,
            paddingHorizontal: 10,
            paddingVertical: 6,
            backgroundColor: language === value ? colors.navy : '#fff',
          }}
        >
          <Text style={{ color: language === value ? '#fff' : colors.navy, fontWeight: '700', fontSize: 14 }}>
            {t(value === 'mr' ? 'language.marathi' : 'language.english', language)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export const Screen = ({ children }: { children: React.ReactNode }) => (
  <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
    {children}
  </ScrollView>
);

export const Card = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => (
  <View style={[s.card, style]}>{children}</View>
);

export const H = ({ children, style }: { children: React.ReactNode; style?: TextStyle }) => <Text style={[s.h, style]}>{children}</Text>;
export const T = ({ children, muted, bold, style, numberOfLines }: { children: React.ReactNode; muted?: boolean; bold?: boolean; style?: TextStyle; numberOfLines?: number }) => (
  <Text numberOfLines={numberOfLines} style={[{ color: muted ? colors.muted : colors.text, fontSize: 16 }, bold && { fontWeight: '700' }, style]}>{children}</Text>
);

export function Btn({ label, onPress, kind = 'primary', disabled, style }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; style?: ViewStyle }) {
  const bg = kind === 'primary' ? colors.navy : kind === 'danger' ? colors.red : 'transparent';
  const fg = kind === 'ghost' ? colors.navy : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      style={[s.btn, { backgroundColor: bg, borderColor: kind === 'ghost' ? colors.navy : bg, opacity: disabled ? 0.4 : 1 }, style]}
    >
      <Text style={{ color: fg, fontWeight: '700', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ backgroundColor: color + '22', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ color, fontSize: 14, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function Field({ label, ...p }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: colors.muted, fontSize: 15 }}>{label}</Text>
      <TextInput {...p} accessibilityLabel={label} placeholderTextColor="#6B7280" style={[s.input, p.multiline && { minHeight: 80, textAlignVertical: 'top' }]} />
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 8, padding: 14, gap: 8, borderWidth: 1, borderColor: colors.line },
  h: { fontSize: 20, fontWeight: '800', color: colors.navy },
  btn: { borderRadius: 6, borderWidth: 1.5, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center' },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 12, backgroundColor: '#fff', color: colors.text, fontSize: 16 },
});
