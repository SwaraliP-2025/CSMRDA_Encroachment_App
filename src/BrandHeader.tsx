import React from 'react';
import { Image, View } from 'react-native';
import { T } from './ui';
import { useLanguageStore } from './i18n';

export function BrandHeader() {
  const language = useLanguageStore((s) => s.language);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ backgroundColor: '#fff', borderRadius: 4, paddingHorizontal: 3 }}>
        <Image source={require('../csmrda-logo.png')} resizeMode="contain" style={{ width: 34, height: 44 }} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T bold style={{ color: '#fff', fontSize: 11 }}>CSMRDA</T>
        <T bold style={{ color: '#fff', fontSize: 11 }}>{language === 'mr' ? 'अतिक्रमण व्यवस्थापन' : 'Encroachment Management'}</T>
      </View>
    </View>
  );
}
