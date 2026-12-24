import { View } from 'react-native';
import { getGisPortalUrl } from '../src/gisPortal';
import LocalGisScreen from '../src/LocalGisScreen';

const portalUrl = getGisPortalUrl();

export default function GisPortalScreen() {
  if (!portalUrl) return <LocalGisScreen />;

  return (
    <View style={{ flex: 1 }}>
      <iframe
        title="CSMRDA GIS Portal"
        src={portalUrl}
        referrerPolicy="no-referrer"
        style={{ width: '100%', height: '100%', border: 0 }}
      />
    </View>
  );
}
