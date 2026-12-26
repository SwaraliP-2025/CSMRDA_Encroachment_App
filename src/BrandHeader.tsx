import React from 'react';
import { Image, Pressable, View } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { T } from './ui';
import { useLanguageStore } from './i18n';
import { Icon } from './icons';

const OFFICIAL_MARK_STYLE = {
  width: 38,
  height: 38,
  backgroundColor: '#fff',
  borderRadius: 4,
  padding: 3,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
};

export function BrandHeader() {
  const language = useLanguageStore((s) => s.language);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
      <View style={{ width: 36, height: 42, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={require('../csmrda-logo.png')} accessibilityLabel="CSMRDA logo" resizeMode="contain" style={{ width: '100%', height: '100%' }} />
      </View>
      <View style={{ minWidth: 0 }}>
        <T bold style={{ color: '#fff', fontSize: 13 }}>CSMRDA</T>
        <T bold style={{ color: '#fff', fontSize: 13 }}>{language === 'mr' ? 'अतिक्रमण व्यवस्थापन' : 'Encroachment Management'}</T>
      </View>
    </View>
  );
}

export function MaharashtraHeaderMark() {
  return (
    <View style={[OFFICIAL_MARK_STYLE, { marginRight: 10 }]}>
      <Image source={require('../assets/brand/maharashtra-shasan.png')} accessibilityLabel="Government of Maharashtra logo" resizeMode="contain" style={{ width: 32, height: 32 }} />
    </View>
  );
}

export function SatyamevHeaderMark() {
  return (
    <View style={[OFFICIAL_MARK_STYLE, { marginLeft: 3 }]}>
      <Image source={require('../assets/brand/satyamev-jayate-emblem.png')} accessibilityLabel="Satyamev Jayate national emblem" resizeMode="contain" style={{ width: 32, height: 32 }} />
    </View>
  );
}

export function BackBrandLeft({ canGoBack }: { canGoBack?: boolean }) {
  const router = useRouter();
  const segments = useSegments();
  const language = useLanguageStore((state) => state.language);
  const showBack = !!canGoBack || segments[0] !== 'login';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 7 }}>
      {showBack && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={language === 'mr' ? 'मागे जा' : 'Go back'}
          onPress={() => canGoBack ? router.back() : router.replace('/(tabs)')}
          style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="back" color="#fff" size={21} />
        </Pressable>
      )}
      <SatyamevHeaderMark />
    </View>
  );
}
