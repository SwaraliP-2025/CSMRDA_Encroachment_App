import React from 'react';
import { Image, View } from 'react-native';
import { T } from './ui';
import { useLanguageStore } from './i18n';

export function BrandHeader() {
  const language = useLanguageStore((s) => s.language);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
      <View style={{ width: 30, height: 36, backgroundColor: '#fff', borderRadius: 4, padding: 2 }}>
        <Image source={require('../csmrda-logo.png')} accessibilityLabel="CSMRDA logo" resizeMode="contain" style={{ width: '100%', height: '100%' }} />
      </View>
      <View style={{ minWidth: 0 }}>
        <T bold style={{ color: '#fff', fontSize: 11 }}>CSMRDA</T>
        <T bold style={{ color: '#fff', fontSize: 11 }}>{language === 'mr' ? 'अतिक्रमण व्यवस्थापन' : 'Encroachment Management'}</T>
      </View>
    </View>
  );
}

export function OfficialHeaderMarks() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginRight: 8 }}>
      <View style={{ width: 29, height: 34, backgroundColor: '#fff', borderRadius: 4, padding: 3 }}>
        <Image source={require('../assets/brand/maharashtra-shasan.png')} accessibilityLabel="Government of Maharashtra logo" resizeMode="contain" style={{ width: '100%', height: '100%' }} />
      </View>
      <View style={{ width: 25, height: 34, backgroundColor: '#fff', borderRadius: 4, padding: 2 }}>
        <Image source={require('../assets/brand/satyamev-jayate-emblem.jpg')} accessibilityLabel="Satyamev Jayate national emblem" resizeMode="contain" style={{ width: '100%', height: '100%' }} />
      </View>
    </View>
  );
}
