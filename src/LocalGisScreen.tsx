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
import {
  CadastralFeature,
  CadastralVerification,
  ParcelMetadata,
  SupportedCrs,
  extractParcelMeta,
  formatAreaSummary,
  matchesParcelQuery,
  mergeCadastralFeatures,
  parseGeoJsonCadastral,
  parseKmlCadastral,
  parseShapefileCadastral,
  parseShapefileZipCadastral,
} from './cadastralImport';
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
const OFFICIAL_COLOR = '#0f766e';
const UNVERIFIED_COLOR = '#b45309';
const SELECTED_COLOR = '#ea580c';
const VILLAGE_COLOR = '#1769aa';

interface GeoFeature {
  type: 'Feature';
  geometry: { type: string; coordinates: unknown } | null;
  properties?: Record<string, unknown>;
  [key: string]: unknown;
}

interface GisPlotPayload {
  gid: string;
  meta: ParcelMetadata;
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

function isCadastralFeature(value: unknown): value is CadastralFeature {
  return isPolygonFeature(value);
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

async function readAssetBuffer(asset: DocumentPicker.DocumentPickerAsset): Promise<ArrayBuffer> {
  if (asset.file) return asset.file.arrayBuffer();
  return new ExpoFile(asset.uri).arrayBuffer();
}

async function readAssetText(asset: DocumentPicker.DocumentPickerAsset): Promise<string> {
  if (asset.file) return asset.file.text();
  return new ExpoFile(asset.uri).text();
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

function mapDocument(params: {
  villages: GeoFeature[];
  parcelFeatures: CadastralFeature[];
  plotMetaByGid: Record<string, GisPlotPayload>;
  pins: FirstNoticePin[];
  searchVillage: string;
  searchGat: string;
  showVillages: boolean;
  showOfficial: boolean;
  showUnverified: boolean;
  showUnauthorized: boolean;
  leaflet: { css: string; script: string };
}) {
  const taggedFeatures = params.parcelFeatures.map((feature, index) => ({
    type: 'Feature' as const,
    geometry: feature.geometry,
    properties: { _gid: String(index) },
  }));

  const data = htmlSafeJson({
    villages: params.villages,
    parcels: taggedFeatures,
    plotMeta: params.plotMetaByGid,
    pins: params.pins,
    searchVillage: params.searchVillage,
    searchGat: params.searchGat,
    showVillages: params.showVillages,
    showOfficial: params.showOfficial,
    showUnverified: params.showUnverified,
    showUnauthorized: params.showUnauthorized,
    colors: {
      unauthorized: UNAUTHORISED_COLOR,
      official: OFFICIAL_COLOR,
      unverified: UNVERIFIED_COLOR,
      selected: SELECTED_COLOR,
      village: VILLAGE_COLOR,
    },
  });

  return `<!doctype html>
<html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<style>${params.leaflet.css.replace(/<\/style/gi, '<\\/style')}
html,body,#map{height:100%;margin:0}
body{font:13px Arial,sans-serif}
.legend{background:rgba(255,255,255,.96);padding:7px 9px;border-radius:4px;box-shadow:0 1px 5px #777;line-height:1.5}
.swatch{display:inline-block;width:13px;height:11px;margin-right:6px;border:1.5px solid #444;vertical-align:-2px}
.swatch-dashed{border-style:dashed;border-color:${UNVERIFIED_COLOR};background:${UNVERIFIED_COLOR}33}
.badge-official{display:inline-block;padding:1px 6px;border-radius:10px;background:#ccfbf1;color:#0f766e;font-weight:700;font-size:11px;margin-bottom:4px}
.badge-unverified{display:inline-block;padding:1px 6px;border-radius:10px;background:#fef3c7;color:#92400e;font-weight:700;font-size:11px;margin-bottom:4px}
.pending-note{background:#fff7ed;border:1px solid #ea580c;color:#9a3412;padding:7px 9px;max-width:270px;line-height:1.35;border-radius:4px;font-size:12px}
.leaflet-popup-content{min-width:210px;max-width:280px;line-height:1.45}
.leaflet-popup-content table{width:100%;border-collapse:collapse;margin-top:4px;font-size:12px}
.leaflet-popup-content td{padding:2px 4px 2px 0;vertical-align:top;border-bottom:1px solid #eef1f5}
.leaflet-popup-content td.k{color:#64748b;white-space:nowrap}
</style>
</head><body><div id="map"></div>
<script>${params.leaflet.script.replace(/<\/script/gi, '<\\/script')}</script>
<script>
const data=${data};
const map=L.map('map',{preferCanvas:true}).setView([19.8762,75.3433],10);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
const esc=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const villageName=(f)=>String(f.properties?.village_name||f.properties?.name||'').trim();

const villageLayer=L.geoJSON({type:'FeatureCollection',features:data.villages},{
  style:{color:data.colors.village,weight:1.5,fillColor:data.colors.village,fillOpacity:.06},
  onEachFeature:(f,l)=>l.bindPopup('<b>'+esc(villageName(f))+'</b><br>Taluka: '+esc(f.properties?.taluka||'—')+'<br><i>Village boundary only; exact plot shapes require official cadastral parcel data.</i>')
});
if(data.showVillages)villageLayer.addTo(map);

const formatArea=(sqM)=>{
  if(!sqM||sqM<=0)return '—';
  return sqM.toFixed(1)+' sq.m ('+(sqM/10000).toFixed(4)+' ha / '+(sqM/4046.8564224).toFixed(3)+' acres)';
};

const buildPopup=(entry)=>{
  const m=entry.meta;
  const badge=m.verification==='official'
    ?'<div class="badge-official">&#10003; Official Surveyed Boundary</div>'
    :'<div class="badge-unverified">&#9888; Unverified / Manually Digitized</div>';
  const rows=[];
  rows.push(['Village',m.village||'—']);
  if(m.taluka)rows.push(['Taluka',m.taluka]);
  rows.push(['Gut / Survey',m.gat||'—']);
  if(m.areaReported)rows.push(['Reported Area',m.areaReported]);
  rows.push(['Calc. Area',formatArea(m.areaCalculatedSqM)]);
  rows.push(['Source',m.sourceFormat+' · '+m.sourceCrs+' → EPSG:4326']);
  if(m.sourceFile)rows.push(['File',m.sourceFile]);
  (m.extraDetails||[]).forEach(d=>{
    const lk=d.key.toLowerCase();
    if(['village','villagename','mauje','gat','gatno','gut','gutno','taluka','area'].includes(lk))return;
    rows.push([d.key,d.value]);
  });
  let html=badge+'<div style="font-weight:700;font-size:14px;margin-bottom:2px">'
    +esc(m.village||'Parcel')+(m.gat?' · Gut '+esc(m.gat):'')+'</div><table>'
    +rows.map(r=>'<tr><td class="k">'+esc(r[0])+'</td><td>'+esc(r[1])+'</td></tr>').join('')+'</table>';
  if(entry.notice){
    const n=entry.notice;
    const total=n.records.reduce((s,r)=>s+r.count,0);
    html+='<div style="margin-top:6px;padding-top:5px;border-top:1px solid #cbd5e1"><b>Unauthorised Notices ('+total+')</b><ul style="margin:3px 0 0 16px;padding:0">'
      +n.records.map(r=>'<li>'+esc(r.owner||'Owner not recorded')+' · '+esc(r.stage)+' ('+r.count+')</li>').join('')+'</ul></div>';
  }
  return html;
};

const visibleParcels=data.parcels.filter(f=>{
  const entry=data.plotMeta[f.properties._gid];
  if(!entry)return false;
  if(entry.selected)return true;
  if(data.showUnauthorized&&entry.notice&&entry.notice.rank>0)return true;
  if(entry.meta.verification==='official'&&data.showOfficial)return true;
  if(entry.meta.verification==='unverified'&&data.showUnverified)return true;
  return false;
});

const selectedLayers=[];
const parcelLayer=L.geoJSON({type:'FeatureCollection',features:visibleParcels},{
  style:(f)=>{
    const entry=data.plotMeta[f.properties._gid];
    if(!entry)return {};
    if(entry.selected){
      return {color:data.colors.selected,weight:4,fillColor:data.colors.selected,fillOpacity:.40,dashArray:null};
    }
    if(data.showUnauthorized&&entry.notice&&entry.notice.rank>0){
      return {color:'#0284c7',weight:2.5,fillColor:data.colors.unauthorized,fillOpacity:.36,dashArray:entry.meta.verification==='unverified'?'6,5':null};
    }
    if(entry.meta.verification==='unverified'){
      return {color:data.colors.unverified,weight:2,fillColor:data.colors.unverified,fillOpacity:.18,dashArray:'6,5'};
    }
    return {color:data.colors.official,weight:1.8,fillColor:data.colors.official,fillOpacity:.16,dashArray:null};
  },
  onEachFeature:(f,l)=>{
    const entry=data.plotMeta[f.properties._gid];
    if(!entry)return;
    l.bindPopup(buildPopup(entry));
    if(entry.selected){selectedLayers.push(l);l.bringToFront();}
  }
}).addTo(map);

const firstNoticeLayer=L.featureGroup();
data.pins.forEach(p=>{
  const marker=L.circleMarker([p.latitude,p.longitude],{radius:8,color:'#6b21a8',weight:2,fillColor:'#9333ea',fillOpacity:.9});
  marker.bindPopup('<b>First Notice Issued</b><div>'+esc(p.noticeId)+'</div><div>'+esc(p.owner)+'</div><div>'+esc(p.village)+(p.maujeNumber?' · Mauje No. '+esc(p.maujeNumber):'')+' · Gat '+esc(p.gat)+'</div><div>GPS: '+p.latitude.toFixed(6)+', '+p.longitude.toFixed(6)+'</div><div>Issued: '+new Date(p.issuedAt).toLocaleString('en-IN')+'</div>');
  marker.addTo(firstNoticeLayer);
});
firstNoticeLayer.addTo(map);

const legend=L.control({position:'bottomright'});
legend.onAdd=()=>{
  const d=L.DomUtil.create('div','legend');
  d.innerHTML=
    '<div><span class="swatch" style="background:'+data.colors.selected+'66;border-color:'+data.colors.selected+'"></span>Selected / Matched parcel</div>'
    +'<div><span class="swatch" style="background:'+data.colors.official+'33;border-color:'+data.colors.official+'"></span>Official surveyed boundary</div>'
    +'<div><span class="swatch swatch-dashed"></span>Unverified / manual boundary</div>'
    +'<div><span class="swatch" style="background:'+data.colors.unauthorized+'"></span>Unauthorised construction notice</div>'
    +'<div><span class="swatch" style="background:#9333ea"></span>First Notice GPS pin</div>'
    +'<div><span class="swatch" style="background:'+data.colors.village+'22;border-color:'+data.colors.village+'"></span>Village boundary only</div>';
  return d;
};
legend.addTo(map);

const qVillage=data.searchVillage.trim().toLocaleLowerCase();
const qGat=data.searchGat.trim();
if(selectedLayers.length){
  const group=L.featureGroup(selectedLayers);
  const bounds=group.getBounds();
  if(bounds.isValid())map.fitBounds(bounds.pad(0.22),{maxZoom:19});
  selectedLayers[0].openPopup();
}else if(qVillage){
  const matchedVillages=data.villages.filter(f=>villageName(f).toLocaleLowerCase()===qVillage);
  if(matchedVillages.length){
    const bounds=L.geoJSON({type:'FeatureCollection',features:matchedVillages}).getBounds();
    if(bounds.isValid())map.fitBounds(bounds.pad(0.08),{maxZoom:15});
  }else if(villageLayer.getBounds().isValid()){
    map.fitBounds(villageLayer.getBounds());
  }
}else if(parcelLayer.getBounds().isValid()){
  map.fitBounds(parcelLayer.getBounds().pad(0.08),{maxZoom:16});
}else if(villageLayer.getBounds().isValid()){
  map.fitBounds(villageLayer.getBounds());
}

if(qGat&&!selectedLayers.length){
  const note=document.createElement('div');
  note.className='pending-note';
  note.innerHTML='<b>Parcel geometry pending:</b> No official cadastral polygon imported for <b>'
    +esc(data.searchVillage||'—')+' · Gut '+esc(data.searchGat)+'</b>. Showing village boundary only; plot shape is not approximated.';
  const ctl=L.control({position:'topright'});
  ctl.onAdd=()=>note;
  ctl.addTo(map);
}
</script></body></html>`;
}

export default function LocalGisScreen() {
  const cases = useStore((state) => state.cases);
  const [villages, setVillages] = useState<GeoFeature[]>([]);
  const [approvedVillages, setApprovedVillages] = useState<VillageEntry[]>([]);
  const [leafletAssets, setLeafletAssets] = useState({ css: '', script: '' });
  const [localRecords, setLocalRecords] = useState<LegacyRecord[]>([]);
  const [parcelFeatures, setParcelFeatures] = useState<CadastralFeature[]>([]);
  const [mauje, setMauje] = useState('');
  const [gat, setGat] = useState('');
  const [searched, setSearched] = useState({ village: '', gat: '' });
  const [showVillages, setShowVillages] = useState(true);
  const [showOfficial, setShowOfficial] = useState(true);
  const [showUnverified, setShowUnverified] = useState(true);
  const [showUnauthorized, setShowUnauthorized] = useState(true);
  const [importVerification, setImportVerification] = useState<CadastralVerification>('official');
  const [sourceCrs, setSourceCrs] = useState<SupportedCrs>('auto');
  const [busy, setBusy] = useState(true);
  const [importing, setImporting] = useState(false);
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
          const savedParcelData = JSON.parse(savedParcelText) as { type?: string; features?: unknown[] };
          if (savedParcelData.type === 'FeatureCollection' && Array.isArray(savedParcelData.features)) {
            setParcelFeatures(savedParcelData.features.filter(isCadastralFeature));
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

  const { plotMetaByGid, matchedPlots, officialCount, unverifiedCount, unauthorizedPlotCount, villageCount } = useMemo(() => {
    const byGid: Record<string, GisPlotPayload> = {};
    const matched: GisPlotPayload[] = [];
    const villagesSet = new Set<string>();
    let official = 0;
    let unverified = 0;
    let unauthorized = 0;

    parcelFeatures.forEach((feature, index) => {
      const gid = String(index);
      const meta = extractParcelMeta(feature);
      if (meta.verification === 'official') official += 1;
      else unverified += 1;
      if (meta.village) villagesSet.add(normalizeLocation(meta.village));

      const group = matchNoticeGroupForFeature(feature, noticeGroups);
      const notice = group ? {
        village: group.village_name,
        taluka: group.taluka_name,
        gat: group.gat_number,
        rank: Math.max(...group.records.map(noticeStageRank)),
        records: group.records.map((record) => ({
          owner: String(record.owner_name ?? ''),
          stage: noticeStageLabel(noticeStageRank(record)),
          count: noticeStageRank(record),
        })),
      } : null;
      if (notice && notice.rank > 0) unauthorized += 1;

      const selected = !!searched.gat.trim() && matchesParcelQuery(meta, searched.village, searched.gat);
      const payload: GisPlotPayload = { gid, meta, notice, selected };
      byGid[gid] = payload;
      if (selected) matched.push(payload);
    });

    return {
      plotMetaByGid: byGid,
      matchedPlots: matched,
      officialCount: official,
      unverifiedCount: unverified,
      unauthorizedPlotCount: unauthorized,
      villageCount: villagesSet.size,
    };
  }, [noticeGroups, parcelFeatures, searched]);

  const mapHtml = useMemo(
    () => mapDocument({
      villages,
      parcelFeatures,
      plotMetaByGid,
      pins: noticePins,
      searchVillage: searched.village,
      searchGat: searched.gat,
      showVillages,
      showOfficial,
      showUnverified,
      showUnauthorized,
      leaflet: leafletAssets,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mapVersion, villages, parcelFeatures, plotMetaByGid, noticePins, searched, showVillages, showOfficial, showUnverified, showUnauthorized, leafletAssets],
  );

  const persistParcels = async (features: CadastralFeature[]) => {
    if (Platform.OS !== 'web') {
      const destination = new ExpoFile(Paths.document, PARCEL_FILE_NAME);
      await destination.write(JSON.stringify({ type: 'FeatureCollection', features }));
    }
    setParcelFeatures(features);
    setMapVersion((value) => value + 1);
  };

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

  const importCadastralParcels = async () => {
    setImporting(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['*/*'],
        copyToCacheDirectory: true,
        multiple: true,
      });
      if (result.canceled || !result.assets.length) return;

      const assets = result.assets;
      const totalBytes = assets.reduce((sum, a) => sum + (a.size ?? 0), 0);
      if (totalBytes > MAX_PARCEL_BYTES) {
        throw new Error('Selected parcel files must total 20 MB or smaller.');
      }

      const shpAsset = assets.find((a) => /\.shp$/i.test(a.name));
      const dbfAsset = assets.find((a) => /\.dbf$/i.test(a.name));
      const prjAsset = assets.find((a) => /\.prj$/i.test(a.name));
      const zipAsset = assets.find((a) => /\.zip$/i.test(a.name));
      const kmlAsset = assets.find((a) => /\.kml$/i.test(a.name));
      const geoJsonAsset = assets.find((a) => /\.(geojson|json)$/i.test(a.name));

      const opts = {
        verification: importVerification,
        sourceCrs,
        sourceFile: (shpAsset ?? zipAsset ?? kmlAsset ?? geoJsonAsset)?.name ?? assets[0].name,
        maxFeatures: MAX_PARCEL_FEATURES,
      };

      let parsed;
      if (shpAsset) {
        const [shp, dbf, prj] = await Promise.all([
          readAssetBuffer(shpAsset),
          dbfAsset ? readAssetBuffer(dbfAsset) : Promise.resolve(null),
          prjAsset ? readAssetText(prjAsset) : Promise.resolve(null),
        ]);
        parsed = parseShapefileCadastral({ shp, dbf, prj }, opts);
      } else if (zipAsset) {
        const zipBuffer = await readAssetBuffer(zipAsset);
        parsed = await parseShapefileZipCadastral(zipBuffer, opts);
      } else if (kmlAsset) {
        const text = await readAssetText(kmlAsset);
        parsed = parseKmlCadastral(text, opts);
      } else if (geoJsonAsset) {
        const text = await readAssetText(geoJsonAsset);
        parsed = parseGeoJsonCadastral(text, opts);
      } else {
        throw new Error('Select a .geojson, .json, .kml, Shapefile .zip, or .shp (+ optional .dbf / .prj) files.');
      }

      const merged = mergeCadastralFeatures(parcelFeatures, parsed.features, MAX_PARCEL_FEATURES);
      await persistParcels(merged);

      const notes = [
        `${parsed.features.length.toLocaleString()} ${parsed.format.toUpperCase()} parcel(s) imported (${parsed.detectedCrs} → EPSG:4326, ${importVerification === 'official' ? 'Official Surveyed' : 'Unverified / Manual'}).`,
        `Total stored: ${merged.length.toLocaleString()} parcel(s).`,
        ...parsed.warnings,
      ];
      setStatus(notes.join(' '));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(message);
      Alert.alert(bilingual('पार्सल फाइल आयात अयशस्वी', 'Cadastral import failed'), message);
    } finally {
      setImporting(false);
    }
  };

  const clearCadastralParcels = () => {
    Alert.alert(
      bilingual('सर्व पार्सल सीमा काढा?', 'Clear imported parcels?'),
      bilingual(
        'सर्व आयात केलेल्या कॅडस्ट्रल सीमा उपकरणावरून काढून टाकल्या जातील.',
        'All imported cadastral plot boundaries will be removed from this device.',
      ),
      [
        { text: bilingual('रद्द करा', 'Cancel'), style: 'cancel' },
        {
          text: bilingual('काढा', 'Clear'),
          style: 'destructive',
          onPress: () => {
            void persistParcels([]).then(() => {
              setStatus(bilingual('आयात केलेल्या पार्सल सीमा काढल्या.', 'Imported parcel boundaries cleared.'));
            });
          },
        },
      ],
    );
  };

  const runSearch = (villageText: string, gatText: string) => {
    if (!villageText.trim() || !gatText.trim()) {
      setStatus(bilingual('मौजे आणि गट/गट क्रमांक दोन्ही भरा.', 'Enter both Mauje and Gat/Gut number.'));
      return;
    }
    setSearched({ village: villageText.trim(), gat: gatText.trim() });
    const hits = parcelFeatures.filter((feature) =>
      matchesParcelQuery(extractParcelMeta(feature), villageText.trim(), gatText.trim()),
    ).length;
    const noticeHits = noticeGroups.filter((group) =>
      normalizeLocation(group.village_name) === normalizeLocation(villageText) &&
      normalizeGat(group.gat_number) === normalizeGat(gatText),
    ).length;
    setStatus(
      hits > 0
        ? `${hits} cadastral parcel polygon(s) found and zoomed${noticeHits ? ` · ${noticeHits} notice group(s)` : ''}.`
        : `Parcel geometry pending for ${villageText.trim()}, Gut ${gatText.trim()}. Import official GeoJSON, KML, or Shapefile data to display its exact boundary.`,
    );
    setMapVersion((value) => value + 1);
  };

  const locatePisadevi13_9 = () => {
    setMauje('Pisadevi');
    setGat('13/9');
    runSearch('Pisadevi', '13/9');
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

  const crsOptions: ReadonlyArray<{ value: SupportedCrs; label: string }> = [
    { value: 'auto', label: 'Auto' },
    { value: 'EPSG:4326', label: 'WGS84' },
    { value: 'EPSG:32643', label: 'UTM 43N' },
    { value: 'EPSG:32644', label: 'UTM 44N' },
    { value: 'EPSG:3857', label: '3857' },
  ];

  const layerToggles: ReadonlyArray<{
    label: string;
    active: boolean;
    color: string;
    dashed?: boolean;
    toggle: () => void;
  }> = [
    {
      label: `${bilingual('अधिकृत सर्वेक्षित सीमा', 'Official surveyed')} (${officialCount})`,
      active: showOfficial,
      color: OFFICIAL_COLOR,
      toggle: () => { setShowOfficial((v) => !v); setMapVersion((v) => v + 1); },
    },
    {
      label: `${bilingual('असत्यापित / मॅन्युअल सीमा', 'Unverified / manual')} (${unverifiedCount})`,
      active: showUnverified,
      color: UNVERIFIED_COLOR,
      dashed: true,
      toggle: () => { setShowUnverified((v) => !v); setMapVersion((v) => v + 1); },
    },
    {
      label: `${bilingual('अनधिकृत बांधकाम नोटीस', 'Unauthorised notices')} (${unauthorizedPlotCount})`,
      active: showUnauthorized,
      color: UNAUTHORISED_COLOR,
      toggle: () => { setShowUnauthorized((v) => !v); setMapVersion((v) => v + 1); },
    },
    {
      label: `${bilingual('गाव सीमा (311)', 'Village boundaries (311)')}`,
      active: showVillages,
      color: VILLAGE_COLOR,
      toggle: () => { setShowVillages((v) => !v); setMapVersion((v) => v + 1); },
    },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <Card>
        <H>{bilingual('स्थानिक GIS नकाशा', 'Local GIS map')}</H>
        <T muted>{bilingual(
          'OpenStreetMap आणि 311 गाव सीमा समाविष्ट आहेत. अचूक गट सीमा पाहण्यासाठी अधिकृत GeoJSON, KML किंवा Shapefile आयात करा.',
          'Uses OpenStreetMap with 311 bundled village boundaries. Import official GeoJSON, KML, or Shapefile cadastral records to view exact plot boundaries.',
        )}</T>
        <Field label={bilingual('मौजे / Mauje', 'Mauje / Village')} value={mauje} onChangeText={setMauje} autoCapitalize="words" />
        <Field label={bilingual('गट / गट क्रमांक', 'Gat / Gut number')} value={gat} onChangeText={setGat} autoCapitalize="none" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn style={{ flex: 1 }} label={bilingual('नकाशावर शोधा', 'Search map')} onPress={() => runSearch(mauje, gat)} disabled={!villages.length} />
          <Btn kind="ghost" label="Pisadevi · 13/9" onPress={locatePisadevi13_9} disabled={!villages.length} />
        </View>

        <T bold style={{ fontSize: 14, marginTop: 4 }}>{bilingual('नकाशा स्तर (Layers)', 'Map layers')}</T>
        <View style={{ gap: 4 }}>
          {layerToggles.map((layer) => (
            <Pressable
              key={layer.label}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: layer.active }}
              onPress={layer.toggle}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}
            >
              <View style={{
                width: 18,
                height: 18,
                borderWidth: 1.5,
                borderColor: colors.navy,
                borderRadius: 3,
                backgroundColor: layer.active ? layer.color : '#fff',
              }} />
              <T style={{ flex: 1, fontSize: 14 }}>{layer.label}</T>
              <View style={{
                width: 18,
                height: 12,
                backgroundColor: layer.color + '44',
                borderWidth: 1.5,
                borderColor: layer.color,
                borderStyle: layer.dashed ? 'dashed' : 'solid',
              }} />
            </Pressable>
          ))}
        </View>
        <T muted style={{ fontSize: 13 }}>
          {`${parcelFeatures.length.toLocaleString()} ${bilingual('प्लॉट', 'parcel(s)')} · ${villageCount} ${bilingual('गावे', 'village(s)')} · ${records.length.toLocaleString()} ${bilingual('नोटीस नोंदी', 'notice record(s)')}`}
        </T>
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

      {matchedPlots.length > 0 && (
        <Card style={{ borderColor: SELECTED_COLOR, borderLeftWidth: 4 }}>
          <H style={{ color: SELECTED_COLOR }}>
            {bilingual('जुळलेले प्लॉट', 'Selected Parcel Details')} ({matchedPlots.length})
          </H>
          {matchedPlots.slice(0, 5).map(({ gid, meta, notice }) => (
            <View key={gid} style={{ gap: 3, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.line }}>
              <T bold>{meta.village || searched.village} · Gut {meta.gat || searched.gat}</T>
              <T style={{ color: meta.verification === 'official' ? OFFICIAL_COLOR : UNVERIFIED_COLOR, fontSize: 13, fontWeight: '700' }}>
                {meta.verification === 'official'
                  ? bilingual('✓ अधिकृत सर्वेक्षित सीमा', '✓ Official Surveyed Boundary')
                  : bilingual('⚠ असत्यापित / मॅन्युअल सीमा', '⚠ Unverified / Manually Digitized')}
              </T>
              {!!meta.taluka && <T muted style={{ fontSize: 13 }}>{bilingual('तालुका', 'Taluka')}: {meta.taluka}</T>}
              {!!meta.areaReported && <T muted style={{ fontSize: 13 }}>{bilingual('नोंदवलेले क्षेत्र', 'Reported Area')}: {meta.areaReported}</T>}
              <T muted style={{ fontSize: 13 }}>{bilingual('गणिती क्षेत्र', 'Calculated Area')}: {formatAreaSummary(meta.areaCalculatedSqM)}</T>
              <T muted style={{ fontSize: 12 }}>
                {meta.sourceFormat} · {meta.sourceCrs} → EPSG:4326 · {meta.sourceFile}
              </T>
              {notice && (
                <T style={{ fontSize: 13, color: colors.navy }}>
                  {bilingual('संलग्न नोटिसा', 'Linked notices')}: {notice.records.reduce((s, r) => s + r.count, 0)}
                </T>
              )}
            </View>
          ))}
        </Card>
      )}

      {searched.gat.trim() && matchedPlots.length === 0 && (
        <Card style={{ backgroundColor: '#FFF7ED', borderColor: SELECTED_COLOR, borderLeftWidth: 4 }}>
          <H style={{ color: '#9A3412' }}>{bilingual('प्लॉट सीमा प्रलंबित', 'Parcel geometry pending')}</H>
          <T style={{ color: '#9A3412' }}>
            {bilingual(
              `मौजे ${searched.village}, गट क्र. ${searched.gat} ची अधिकृत कॅडस्ट्रल सीमा अद्याप आयात केलेली नाही. कोणतीही अंदाजित किंवा काल्पनिक सीमा दाखवली जात नाही. खालील आयात पर्यायाद्वारे अधिकृत GeoJSON, KML किंवा Shapefile निवडा.`,
              `Official cadastral parcel geometry for Mauje ${searched.village}, Gut No. ${searched.gat} has not been imported yet. No approximate or fabricated plot boundary is drawn. Import the official GeoJSON, KML, or Shapefile below to display the exact surveyed shape.`,
            )}
          </T>
        </Card>
      )}

      <Card>
        <H>{bilingual('कॅडस्ट्रल पार्सल आयात', 'Import Cadastral Parcels')}</H>
        <T muted style={{ fontSize: 13 }}>{bilingual(
          Platform.OS === 'web'
            ? 'GeoJSON, KML, Shapefile (.zip किंवा .shp + .dbf + .prj) समर्थित. सर्व निर्देशांक आपोआप WGS84 (EPSG:4326) मध्ये रूपांतरित होतात. बहुविध गावांचे प्लॉट एकत्र जतन (merge) होतात.'
            : 'GeoJSON, KML किंवा .shp (+ .dbf / .prj) निवडा. सर्व निर्देशांक WGS84 (EPSG:4326) मध्ये रूपांतरित होतात आणि या डिव्हाइसवर जतन होतात.',
          Platform.OS === 'web'
            ? 'Supports GeoJSON, KML, and Shapefile (.zip or .shp + .dbf + .prj). Geometries are converted to WGS84 (EPSG:4326) and merged across multiple villages.'
            : 'Supports GeoJSON, KML, and Shapefile (.shp + .dbf + .prj; .zip for stored archives). Geometries are converted to WGS84 (EPSG:4326) and merged locally.',
        )}</T>

        <T bold style={{ fontSize: 14, marginTop: 4 }}>{bilingual('सीमा पडताळणी स्थिती', 'Boundary source status')}</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {([
            ['official', bilingual('अधिकृत सर्वेक्षित', 'Official surveyed'), OFFICIAL_COLOR],
            ['unverified', bilingual('असत्यापित / मॅन्युअल', 'Unverified / manual'), UNVERIFIED_COLOR],
          ] as const).map(([value, label, accent]) => {
            const active = importVerification === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setImportVerification(value)}
                style={{
                  flex: 1,
                  paddingVertical: 8,
                  paddingHorizontal: 10,
                  borderRadius: 6,
                  borderWidth: 1.5,
                  borderColor: active ? accent : colors.line,
                  backgroundColor: active ? accent : '#fff',
                  alignItems: 'center',
                }}
              >
                <T bold={active} style={{ color: active ? '#fff' : colors.navy, fontSize: 13 }}>{label}</T>
              </Pressable>
            );
          })}
        </View>

        <T bold style={{ fontSize: 14, marginTop: 4 }}>{bilingual('मूळ समन्वय प्रणाली (Source CRS)', 'Source CRS')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {crsOptions.map((opt) => {
            const active = sourceCrs === opt.value;
            return (
              <Pressable
                key={opt.value}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setSourceCrs(opt.value)}
                style={{
                  paddingVertical: 6,
                  paddingHorizontal: 10,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: active ? colors.navy : colors.line,
                  backgroundColor: active ? colors.navy : '#fff',
                }}
              >
                <T style={{ color: active ? '#fff' : colors.navy, fontSize: 12 }}>{opt.label}</T>
              </Pressable>
            );
          })}
        </View>

        <Btn
          kind="ghost"
          label={importing
            ? bilingual('आयात होत आहे...', 'Importing parcels...')
            : bilingual('GeoJSON / KML / Shapefile आयात करा', 'Import GeoJSON / KML / Shapefile')}
          onPress={() => void importCadastralParcels()}
          disabled={busy || importing}
        />
        <Btn
          kind="ghost"
          label={bilingual('वारसा नोटीस CSV आयात करा', 'Import legacy notice CSV')}
          onPress={() => void importLegacyCsv()}
          disabled={busy || importing}
        />
        {parcelFeatures.length > 0 && (
          <Btn
            kind="danger"
            label={bilingual('आयात केलेल्या पार्सल सीमा काढा', 'Clear imported parcels')}
            onPress={clearCadastralParcels}
            disabled={busy || importing}
          />
        )}
        <T muted style={{ fontSize: 13 }}>
          {`${localRecords.length.toLocaleString()} ${bilingual('CSV नोंदी ·', 'CSV records ·')} ${parcelFeatures.length.toLocaleString()} ${bilingual('पार्सल सीमा', 'parcel boundaries')}`}
        </T>
        {!!status && <T style={{ fontSize: 13 }}>{status}</T>}
      </Card>
    </ScrollView>
  );
}
