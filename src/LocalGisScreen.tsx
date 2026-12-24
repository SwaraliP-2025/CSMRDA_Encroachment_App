import { Asset } from 'expo-asset';
import * as DocumentPicker from 'expo-document-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File as ExpoFile, Paths } from 'expo-file-system';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, View } from 'react-native';
import { WebView } from 'react-native-webview';
import villageBoundaries from '../app-gis/CSMRDA_311_Villages2.json';
import leafletCss from '../app-gis/leaflet.css.html';
import leafletScript from '../app-gis/leaflet.js.html';
import {
  groupLegacyNoticeRecords,
  matchNoticeGroupForFeature,
  normalizeGat,
  normalizeLocation,
  noticeStageLabel,
  noticeStageRank,
} from '../app-gis/legacyNoticeUtils.js';
import { Case, LegacyRecord } from './types';
import { useStore } from './store';
import { LegacyImportRow, parseLegacyCsv } from './legacyCsv';
import { Btn, Card, Field, H, T, bilingual } from './ui';
import { colors } from './theme';
import { VillageEntry } from './villages';

const LOCAL_NOTICES_KEY = 'csmrda-gis-local-notices-v1';
const PARCEL_FILE_NAME = 'gis-parcel-boundaries.geojson';
const MAX_CSV_BYTES = 5 * 1024 * 1024;
const MAX_PARCEL_BYTES = 20 * 1024 * 1024;
const MAX_PARCEL_FEATURES = 20_000;
const UNAUTHORISED_COLOR = '#00c8ff';

interface GeoFeature {
  type: 'Feature';
  geometry: { type: string; coordinates: unknown } | null;
  properties?: Record<string, unknown>;
  [key: string]: unknown;
}

interface GeoCollection {
  type: 'FeatureCollection';
  features: GeoFeature[];
}

interface GisPlot {
  feature: GeoFeature;
  notice: {
    village: string;
    taluka: string;
    gat: string;
    rank: number;
    records: Array<{ owner: string; stage: string; count: number }>;
  } | null;
  selected: boolean;
}

interface FirstNoticePin {
  id: string;
  owner: string;
  village: string;
  maujeNumber?: string;
  gat: string;
  noticeId: string;
  issuedAt: number;
  latitude: number;
  longitude: number;
}

function isPolygonFeature(value: unknown): value is GeoFeature {
  if (!value || typeof value !== 'object') return false;
  const feature = value as GeoFeature;
  return feature.type === 'Feature' &&
    !!feature.geometry &&
    ['Polygon', 'MultiPolygon'].includes(feature.geometry.type);
}

function approvedVillageEntries(features: GeoFeature[]): VillageEntry[] {
  return features.flatMap((feature, index) => {
    const properties = feature.properties ?? {};
    const name = String(properties.village_name ?? properties.name ?? '').trim();
    const taluka = String(properties.taluka ?? '').trim();
    if (!name || !taluka) return [];
    return [{
      id: Number(properties.serial_no) || index + 1,
      nameEn: name,
      talukaEn: taluka,
      nameMr: name,
      talukaMr: taluka,
    }];
  });
}

function caseNoticeRecords(cases: Case[]): LegacyRecord[] {
  return cases.flatMap((caseRecord) => {
    if (caseRecord.isDemo) return [];
    const noticeCount = Math.max(0, ...caseRecord.notices.map((notice) => notice.no));
    if (noticeCount === 0) return [];
    const stage = `notice${noticeCount}` as LegacyRecord['notice_stage'];
    return [{
      id: caseRecord.id,
      village_name: caseRecord.village,
      taluka_name: caseRecord.taluka ?? '',
      gat_number: caseRecord.gatNo,
      owner_name: caseRecord.ownerName,
      non_compliant_elements: [],
      notices_issued: noticeCount,
      notice_stage: stage,
      existing_case_status: caseRecord.status,
      source_file_name: null,
      imported_at: new Date(caseRecord.createdAt).toISOString(),
    }];
  });
}

function localRecordsFromImport(rows: LegacyImportRow[]): LegacyRecord[] {
  const importedAt = new Date().toISOString();
  return rows.map((row, index) => ({
    id: `local-gis-${Date.now()}-${index}`,
    village_name: row.village,
    taluka_name: row.taluka,
    gat_number: row.gat_number,
    owner_name: row.owner_name,
    non_compliant_elements: row.non_compliant_elements,
    notices_issued: row.notices_issued,
    notice_stage: row.notice_stage,
    existing_case_status: row.existing_case_status || null,
    source_file_name: 'device-local-import.csv',
    imported_at: importedAt,
  }));
}

function htmlSafeJson(value: unknown) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

async function readBundledText(uri: string) {
  if (Platform.OS === 'web') return (await fetch(uri)).text();
  return new ExpoFile(uri).text();
}

function firstNoticePins(cases: Case[]): FirstNoticePin[] {
  return cases.flatMap((caseRecord) => {
    const notice = caseRecord.notices.find((item) => item.no === 1);
    if (!notice || caseRecord.latitude === undefined || caseRecord.longitude === undefined) return [];
    return [{
      id: caseRecord.id,
      owner: caseRecord.ownerName,
      village: caseRecord.village,
      maujeNumber: caseRecord.maujeNumber,
      gat: caseRecord.gatNo,
      noticeId: notice.noticeId ?? caseRecord.uniqueId,
      issuedAt: notice.issuedAt,
      latitude: caseRecord.latitude,
      longitude: caseRecord.longitude,
    }];
  });
}

function mapDocument(villages: GeoFeature[], plots: GisPlot[], pins: FirstNoticePin[], searchVillage: string, searchGat: string, showUnauthorized: boolean, leaflet: { css: string; script: string }) {
  const data = htmlSafeJson({
    villages,
    plots,
    pins,
    searchVillage,
    searchGat,
    showUnauthorized,
    unauthorizedColor: UNAUTHORISED_COLOR,
  });
  return `<!doctype html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>${leaflet.css.replace(/<\/style/gi, '<\\/style')}html,body,#map{height:100%;margin:0}body{font:14px Arial,sans-serif}.legend{background:#fff;padding:7px 9px;border-radius:4px;box-shadow:0 1px 5px #777}.swatch{display:inline-block;width:12px;height:12px;margin-right:5px;border:1px solid #444;vertical-align:-2px}.leaflet-popup-content{min-width:190px;line-height:1.45}</style>
</head><body><div id="map"></div>
<script>${leaflet.script.replace(/<\/script/gi, '<\\/script')}</script>
<script>
const data=${data};
const map=L.map('map',{preferCanvas:true}).setView([19.9,75.2],7);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
const esc=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const villageName=(f)=>String(f.properties?.village_name||f.properties?.name||'').trim();
const villageLayer=L.geoJSON({type:'FeatureCollection',features:data.villages},{style:{color:'#1769aa',weight:1.5,fillColor:'#1769aa',fillOpacity:.08},onEachFeature:(f,l)=>l.bindPopup('<b>'+esc(villageName(f))+'</b><br>Village boundary only; plot boundaries require parcel geometry.')}).addTo(map);
const plotFeatures=data.plots.filter(p=>p.notice);
const styledPlots=plotFeatures.filter(p=>(data.showUnauthorized&&p.notice.rank>0)||p.selected);
const plotLayer=L.geoJSON({type:'FeatureCollection',features:styledPlots.map(p=>p.feature)},{style:(f)=>{
 const plot=data.plots.find(p=>p.feature===f)||data.plots.find(p=>JSON.stringify(p.feature)===JSON.stringify(f));
 const isSelected=!!plot?.selected;
 return {color:isSelected?'#ff8c00':data.unauthorizedColor,weight:isSelected?4:2,fillColor:isSelected?'#ff8c00':data.unauthorizedColor,fillOpacity:isSelected?.62:.35};
},onEachFeature:(f,l)=>{
 const plot=data.plots.find(p=>p.feature===f)||data.plots.find(p=>JSON.stringify(p.feature)===JSON.stringify(f));
 const n=plot?.notice;
 if(!n)return;
 const rows=n.records.map(r=>'<li>'+esc(r.owner||'Owner not recorded')+' · '+esc(r.stage)+' ('+r.count+' notice(s))</li>').join('');
 l.bindPopup('<b>'+esc(n.village)+' · '+esc(n.gat)+'</b><div>Notices: '+n.records.reduce((sum,r)=>sum+r.count,0)+'</div><ul>'+rows+'</ul>');
}}).addTo(map);
const firstNoticeLayer=L.featureGroup();
data.pins.forEach(p=>{
 const marker=L.circleMarker([p.latitude,p.longitude],{radius:9,color:'#6b21a8',weight:2,fillColor:'#9333ea',fillOpacity:.9});
 marker.bindPopup('<b>First Notice Issued</b><div>'+esc(p.noticeId)+'</div><div>'+esc(p.owner)+'</div><div>'+esc(p.village)+(p.maujeNumber?' · Mauje No. '+esc(p.maujeNumber):'')+' · Gat '+esc(p.gat)+'</div><div>GPS: '+p.latitude.toFixed(6)+', '+p.longitude.toFixed(6)+'</div><div>Issued: '+new Date(p.issuedAt).toLocaleString('en-IN')+'</div>');
 marker.addTo(firstNoticeLayer);
});
firstNoticeLayer.addTo(map);
const legend=L.control({position:'bottomright'});legend.onAdd=()=>{const d=L.DomUtil.create('div','legend');d.innerHTML='<div><span class="swatch" style="background:'+data.unauthorizedColor+'"></span>Unauthorised construction notice</div><div><span class="swatch" style="background:#9333ea"></span>First Notice issued</div><div><span class="swatch" style="background:#ff8c00"></span>Search match</div><div><span class="swatch" style="background:#1769aa"></span>Village boundary</div>';return d};legend.addTo(map);
const qVillage=data.searchVillage.trim().toLocaleLowerCase();
const qGat=data.searchGat.normalize('NFKC').trim().replace(/\\s+/g,'').toLocaleLowerCase();
const target=plotFeatures.filter(p=>p.selected);
if(target.length){const bounds=L.geoJSON({type:'FeatureCollection',features:target.map(p=>p.feature)}).getBounds();if(bounds.isValid())map.fitBounds(bounds.pad(.15),{maxZoom:17})}
else if(qVillage){const selected=data.villages.filter(f=>villageName(f).toLocaleLowerCase()===qVillage);if(selected.length){const bounds=L.geoJSON({type:'FeatureCollection',features:selected}).getBounds();if(bounds.isValid())map.fitBounds(bounds.pad(.08),{maxZoom:14})}else if(villageLayer.getBounds().isValid())map.fitBounds(villageLayer.getBounds())}
else if(villageLayer.getBounds().isValid())map.fitBounds(villageLayer.getBounds());
if(qGat&&!target.length){const note=document.createElement('div');note.className='leaflet-control leaflet-bar';note.style.cssText='background:#fff;padding:7px 9px;max-width:260px;line-height:1.35';note.textContent='No matching parcel polygon is available. The map does not infer a plot boundary from Mauje/Gat text.';const ctl=L.control({position:'topright'});ctl.onAdd=()=>note;ctl.addTo(map)}
</script></body></html>`;
}

export default function LocalGisScreen() {
  const cases = useStore((state) => state.cases);
  const [villages, setVillages] = useState<GeoFeature[]>([]);
  const [approvedVillages, setApprovedVillages] = useState<VillageEntry[]>([]);
  const [leafletAssets, setLeafletAssets] = useState({ css: '', script: '' });
  const [localRecords, setLocalRecords] = useState<LegacyRecord[]>([]);
  const [parcelFeatures, setParcelFeatures] = useState<GeoFeature[]>([]);
  const [mauje, setMauje] = useState('');
  const [gat, setGat] = useState('');
  const [searched, setSearched] = useState({ village: '', gat: '' });
  const [showUnauthorized, setShowUnauthorized] = useState(true);
  const [busy, setBusy] = useState(true);
  const [status, setStatus] = useState('');
  const [loadError, setLoadError] = useState('');
  const [mapVersion, setMapVersion] = useState(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const collection = villageBoundaries as { type: string; features: unknown[] };
        if (collection.type !== 'FeatureCollection' || collection.features.length !== 311) {
          throw new Error('The bundled GIS data must contain exactly the approved 311 village boundaries.');
        }
        const [cssAsset, scriptAsset] = await Promise.all([
          Asset.fromModule(leafletCss).downloadAsync(),
          Asset.fromModule(leafletScript).downloadAsync(),
        ]);
        if (!cssAsset.localUri || !scriptAsset.localUri) throw new Error('The bundled map library could not be opened.');
        const [css, script] = await Promise.all([
          readBundledText(cssAsset.localUri),
          readBundledText(scriptAsset.localUri),
        ]);
        const villagesInMap = collection.features.filter(isPolygonFeature);
        const approved = approvedVillageEntries(villagesInMap);
        if (approved.length !== 311) throw new Error('Some bundled village names or taluka values are missing.');
        const [savedNotices, savedParcelText] = await Promise.all([
          AsyncStorage.getItem(LOCAL_NOTICES_KEY),
          Platform.OS === 'web'
            ? Promise.resolve(null)
            : new ExpoFile(Paths.document, PARCEL_FILE_NAME).exists
              ? new ExpoFile(Paths.document, PARCEL_FILE_NAME).text()
              : Promise.resolve(null),
        ]);
        if (!active) return;
        setVillages(villagesInMap);
        setApprovedVillages(approved);
        setLeafletAssets({ css, script });
        setLocalRecords(savedNotices ? JSON.parse(savedNotices) as LegacyRecord[] : []);
        if (savedParcelText) {
          const savedParcelData = JSON.parse(savedParcelText) as GeoCollection;
          if (savedParcelData.type === 'FeatureCollection' && Array.isArray(savedParcelData.features)) {
            setParcelFeatures(savedParcelData.features.filter(isPolygonFeature));
          }
        }
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : String(error));
      } finally {
        if (active) setBusy(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const records = useMemo(() => [
    ...caseNoticeRecords(cases),
    ...localRecords,
  ], [cases, localRecords]);
  const noticePins = useMemo(() => firstNoticePins(cases), [cases]);
  const noticeGroups = useMemo(() => groupLegacyNoticeRecords(records), [records]);
  const searchGroups = useMemo(() => {
    const villageKey = normalizeLocation(searched.village);
    const gatKey = normalizeGat(searched.gat);
    if (!villageKey || !gatKey) return [];
    return noticeGroups.filter((group) =>
      normalizeLocation(group.village_name) === villageKey &&
      normalizeGat(group.gat_number) === gatKey,
    );
  }, [noticeGroups, searched]);
  const searchKeys = useMemo(() => new Set(searchGroups.map((group) => group.key)), [searchGroups]);
  const plots = useMemo<GisPlot[]>(() => parcelFeatures.map((feature) => {
    const group = matchNoticeGroupForFeature(feature, noticeGroups);
    return {
      feature,
      notice: group ? {
        village: group.village_name,
        taluka: group.taluka_name,
        gat: group.gat_number,
        rank: Math.max(...group.records.map(noticeStageRank)),
        records: group.records.map((record) => ({
          owner: String(record.owner_name ?? ''),
          stage: noticeStageLabel(noticeStageRank(record)),
          count: noticeStageRank(record),
        })),
      } : null,
      selected: !!group && searchKeys.has(group.key),
    };
  }), [noticeGroups, parcelFeatures, searchKeys]);
  const matchedParcelCount = plots.filter((plot) => plot.selected).length;
  const unauthorizedPlotCount = plots.filter((plot) => plot.notice && plot.notice.rank > 0).length;
  const mapHtml = useMemo(
    () => mapDocument(villages, plots, noticePins, searched.village, searched.gat, showUnauthorized, leafletAssets),
    [mapVersion, villages, plots, noticePins, searched, showUnauthorized, leafletAssets],
  );

  const importLegacyCsv = async () => {
    try {
      if (approvedVillages.length !== 311) throw new Error('Village boundaries are still loading.');
      const result = await DocumentPicker.getDocumentAsync({
        type: 'text/csv',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new Error('The document picker returned no file.');
      if (!asset.name.toLocaleLowerCase().endsWith('.csv')) throw new Error('Select a .csv file.');
      const source = new ExpoFile(asset.uri);
      if ((asset.size ?? source.size ?? 0) > MAX_CSV_BYTES) throw new Error('CSV files must be 5 MB or smaller.');
      const parsed = parseLegacyCsv(await source.text(), approvedVillages);
      if (parsed.errors.length) throw new Error(parsed.errors.slice(0, 5).join('\n'));
      if (!parsed.rows.length || parsed.rows.length > 500) throw new Error('Import between 1 and 500 valid notice rows.');
      const imported = localRecordsFromImport(parsed.rows);
      await AsyncStorage.setItem(LOCAL_NOTICES_KEY, JSON.stringify(imported));
      setLocalRecords(imported);
      setStatus(`${imported.length} local notice records imported. This replaces the previous local CSV import.`);
      setMapVersion((value) => value + 1);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(message);
      Alert.alert(bilingual('CSV आयात अयशस्वी', 'CSV import failed'), message);
    }
  };

  const importParcelGeoJson = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/geo+json', 'application/json', 'text/json'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new Error('The document picker returned no file.');
      if (!/\.(geojson|json)$/i.test(asset.name)) throw new Error('Select a .geojson or .json parcel file.');
      const source = new ExpoFile(asset.uri);
      if ((asset.size ?? source.size ?? 0) > MAX_PARCEL_BYTES) throw new Error('Parcel GeoJSON files must be 20 MB or smaller.');
      const collection = JSON.parse(await source.text()) as GeoCollection | GeoFeature;
      const candidates = collection.type === 'FeatureCollection'
        ? collection.features
        : collection.type === 'Feature' ? [collection] : [];
      const validFeatures = candidates.filter(isPolygonFeature);
      if (!validFeatures.length) throw new Error('The file contains no Polygon or MultiPolygon parcel boundaries.');
      if (validFeatures.length > MAX_PARCEL_FEATURES) throw new Error(`Parcel files are limited to ${MAX_PARCEL_FEATURES.toLocaleString()} polygon features.`);
      if (Platform.OS !== 'web') {
        const destination = new ExpoFile(Paths.document, PARCEL_FILE_NAME);
        await destination.write(JSON.stringify({ type: 'FeatureCollection', features: validFeatures }));
      }
      setParcelFeatures(validFeatures);
      setStatus(`${validFeatures.length.toLocaleString()} parcel polygons loaded. Only parcels whose Mauje/Gat attributes match notice records will be highlighted.`);
      setMapVersion((value) => value + 1);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(message);
      Alert.alert(bilingual('पार्सल फाइल आयात अयशस्वी', 'Parcel import failed'), message);
    }
  };

  const search = () => {
    if (!mauje.trim() || !gat.trim()) {
      setStatus(bilingual('मौजे आणि गट/गट क्रमांक दोन्ही भरा.', 'Enter both Mauje and Gat/Gut number.'));
      return;
    }
    setSearched({ village: mauje.trim(), gat: gat.trim() });
    const matches = noticeGroups.filter((group) =>
      normalizeLocation(group.village_name) === normalizeLocation(mauje) &&
      normalizeGat(group.gat_number) === normalizeGat(gat),
    );
    const matchingPlots = plots.filter((plot) => {
      const group = matchNoticeGroupForFeature(plot.feature, noticeGroups);
      return !!group && matches.some((item) => item.key === group.key);
    }).length;
    setStatus(matches.length
      ? `${matches.length} notice group(s); ${matchingPlots} matching parcel polygon(s).`
      : 'No local notice record matches both Mauje and Gat/Gut. Import a legacy CSV or use an existing local case.');
    setMapVersion((value) => value + 1);
  };

  if (busy) {
    return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, backgroundColor: colors.bg }}>
      <ActivityIndicator color={colors.navy} />
      <T>{bilingual('GIS डेटा लोड होत आहे...', 'Loading bundled GIS data...')}</T>
    </View>;
  }

  if (loadError) {
    return <ScrollView contentContainerStyle={{ padding: 16, backgroundColor: colors.bg }}>
      <Card><H>{bilingual('स्थानिक GIS लोड करता आला नाही', 'Could not load local GIS')}</H><T>{loadError}</T></Card>
    </ScrollView>;
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <Card>
        <H>{bilingual('स्थानिक GIS नकाशा', 'Local GIS map')}</H>
        <T muted>{bilingual(
          '311 गावांच्या सीमा अॅपमध्ये समाविष्ट आहेत. पार्सल सीमा वेगळी GeoJSON फाइल आयात केल्यावरच दिसतील.',
          'The 311 village boundaries are bundled with the app. Parcel boundaries appear only after importing an authoritative parcel GeoJSON file.',
        )}</T>
        <Field label={bilingual('मौजे / Mauje', 'Mauje / Village')} value={mauje} onChangeText={setMauje} autoCapitalize="words" />
        <Field label={bilingual('गट / गट क्रमांक', 'Gat / Gut number')} value={gat} onChangeText={setGat} autoCapitalize="none" />
        <Btn label={bilingual('नकाशावर शोधा', 'Search map')} onPress={search} disabled={!villages.length} />
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: showUnauthorized }}
          onPress={() => {
            setShowUnauthorized((value) => !value);
            setMapVersion((value) => value + 1);
          }}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 }}
        >
          <View style={{ width: 18, height: 18, borderWidth: 1, borderColor: colors.navy, borderRadius: 3, backgroundColor: showUnauthorized ? UNAUTHORISED_COLOR : '#fff' }} />
          <T>{bilingual('अनधिकृत बांधकाम नोटीस', 'Unauthorised construction notices')}</T>
          <View style={{ width: 14, height: 14, backgroundColor: UNAUTHORISED_COLOR, borderWidth: 1, borderColor: '#006d8f' }} />
        </Pressable>
        <T muted>{`${unauthorizedPlotCount.toLocaleString()} ${bilingual('जुळलेले नोटीस प्लॉट', 'matched notice parcels')} · ${records.length.toLocaleString()} ${bilingual('स्थानिक नोंदी', 'local records')}`}</T>
      </Card>
      <Card style={{ padding: 6, overflow: 'hidden' }}>
        <View style={{ height: 460, overflow: 'hidden', borderRadius: 8 }}>
          {Platform.OS === 'web'
            ? <iframe key={mapVersion} title="CSMRDA local GIS map" srcDoc={mapHtml} style={{ width: '100%', height: '100%', border: 0 }} />
            : <WebView
                key={mapVersion}
                source={{ html: mapHtml, baseUrl: 'https://local-gis.csmrda.invalid/' }}
                originWhitelist={['*']}
                javaScriptEnabled
                domStorageEnabled={false}
                onShouldStartLoadWithRequest={(request) => {
                  try {
                    const url = new URL(request.url);
                    return url.protocol === 'about:' ||
                      url.hostname === 'local-gis.csmrda.invalid' ||
                      (url.protocol === 'https:' && (
                        url.hostname === 'tile.openstreetmap.org' ||
                        /^[abc]\.tile\.openstreetmap\.org$/.test(url.hostname)
                      ));
                  } catch {
                    return false;
                  }
                }}
              />}
        </View>
      </Card>
      <Card>
        <H>{bilingual('स्थानिक डेटा', 'Local data')}</H>
        <T muted>{bilingual(
          Platform.OS === 'web'
            ? 'CSV नोटीस नोंदी ब्राउझरमध्ये जतन होतात. पार्सल GeoJSON वेब preview मध्ये फक्त चालू सत्रात उपलब्ध असते.'
            : 'CSV नोटीस नोंदी आणि पार्सल GeoJSON हे फक्त या डिव्हाइसवर जतन होतात; ते सर्व्हरवर किंवा इतर वापरकर्त्यांसोबत सिंक होत नाहीत.',
          Platform.OS === 'web'
            ? 'CSV notice records are saved in this browser. Parcel GeoJSON is only available for the current web preview session.'
            : 'Imported CSV notice records and parcel GeoJSON are stored on this device only; they are not synced to a server or other users.',
        )}</T>
        <Btn kind="ghost" label={bilingual('वारसा नोटीस CSV आयात करा', 'Import legacy notice CSV')} onPress={() => void importLegacyCsv()} disabled={busy} />
        <Btn kind="ghost" label={bilingual('पार्सल GeoJSON आयात करा', 'Import parcel GeoJSON')} onPress={() => void importParcelGeoJson()} disabled={busy} />
        <T>{`${localRecords.length.toLocaleString()} ${bilingual('CSV नोंदी ·', 'CSV records ·')} ${parcelFeatures.length.toLocaleString()} ${bilingual('पार्सल सीमा', 'parcel boundaries')}`}</T>
        {!!status && <T>{status}</T>}
      </Card>
      {searched.gat.trim() && matchedParcelCount === 0 && (
        <Card>
          <H>{bilingual('प्लॉट सीमा उपलब्ध नाही', 'Plot boundary unavailable')}</H>
          <T>{bilingual(
            'या मौजे/गट क्रमांकासाठी जुळणारी पार्सल बहुभुज सीमा उपलब्ध नाही. गावाची सीमा प्लॉट सीमा म्हणून दाखवली जाणार नाही. जुळणारे Mauje, Gat/Gut आणि (शक्य असल्यास) Taluka गुणधर्म असलेली अधिकृत parcel GeoJSON आयात करा.',
            'No matching parcel polygon is available for this Mauje/Gat number. The village outline is not presented as a plot boundary. Import authoritative parcel GeoJSON with matching Mauje, Gat/Gut, and (if available) Taluka attributes.',
          )}</T>
        </Card>
      )}
    </ScrollView>
  );
}
