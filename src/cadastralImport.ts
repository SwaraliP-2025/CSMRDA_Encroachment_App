import { normalizeGat, normalizeLocation } from '../app-gis/legacyNoticeUtils.js';

export type CadastralVerification = 'official' | 'unverified';
export type CadastralFormat = 'geojson' | 'kml' | 'shapefile';
export type SupportedCrs =
  | 'auto'
  | 'EPSG:4326'
  | 'EPSG:3857'
  | 'EPSG:32642'
  | 'EPSG:32643'
  | 'EPSG:32644';

export type GeoPosition = [number, number] | [number, number, number];
export type LinearRing = GeoPosition[];
export type PolygonCoords = LinearRing[];
export type MultiPolygonCoords = PolygonCoords[];

export interface CadastralGeometry {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: PolygonCoords | MultiPolygonCoords;
}

export interface CadastralFeature {
  type: 'Feature';
  geometry: CadastralGeometry;
  properties: Record<string, unknown>;
}

export interface CadastralImportOptions {
  verification: CadastralVerification;
  sourceCrs: SupportedCrs;
  sourceFile: string;
  maxFeatures?: number;
}

export interface CadastralImportResult {
  features: CadastralFeature[];
  format: CadastralFormat;
  detectedCrs: string;
  reprojected: boolean;
  warnings: string[];
}

export interface ParcelMetadata {
  village: string;
  taluka: string;
  gat: string;
  areaReported: string;
  areaCalculatedSqM: number;
  verification: CadastralVerification;
  sourceFile: string;
  sourceFormat: string;
  sourceCrs: string;
  importedAt: string;
  extraDetails: Array<{ key: string; value: string }>;
}

const DEFAULT_MAX_FEATURES = 20_000;
const EARTH_RADIUS_M = 6_378_137;
const WGS84_A = 6_378_137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = 2 * WGS84_F - WGS84_F * WGS84_F;
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2);

const GAT_KEYS = new Set([
  'gat', 'gatno', 'gatnumber', 'gut', 'gutno', 'gutnumber', 'propertygat',
  'surveyno', 'surveynumber', 'plotno', 'plotnumber', 'pin', 'khasrano', 'ctsno', 'ctsnumber',
]);
const VILLAGE_KEYS = new Set([
  'gaon', 'mauje', 'maujename', 'revenuevillage', 'village', 'villagename', 'name',
]);
const TALUKA_KEYS = new Set(['taluka', 'talukaname', 'tehsil']);
const AREA_KEYS = new Set([
  'area', 'areasqm', 'areaha', 'hectare', 'hectares', 'totalarea',
  'plotarea', 'shapearea', 'starea', 'parcelarea', 'surveyarea',
]);

// --- CRS detection & exact mathematical reprojection to WGS84 (EPSG:4326) ---

export function webMercatorToWgs84(x: number, y: number): [number, number] {
  const lon = (x / EARTH_RADIUS_M) * (180 / Math.PI);
  const lat = (2 * Math.atan(Math.exp(y / EARTH_RADIUS_M)) - Math.PI / 2) * (180 / Math.PI);
  return [lon, lat];
}

/**
 * Exact inverse Transverse Mercator (UTM → WGS84 EPSG:4326).
 * Standard projected CRS for Maharashtra / Chhatrapati Sambhajinagar is EPSG:32643 (UTM 43N).
 */
export function utmToWgs84(
  easting: number,
  northing: number,
  zone: number,
  northern = true,
): [number, number] {
  const k0 = 0.9996;
  const x = easting - 500_000.0;
  const y = northern ? northing : northing - 10_000_000.0;

  const e1 = (1 - Math.sqrt(1 - WGS84_E2)) / (1 + Math.sqrt(1 - WGS84_E2));
  const m = y / k0;
  const mu =
    m /
    (WGS84_A *
      (1 -
        WGS84_E2 / 4 -
        (3 * WGS84_E2 * WGS84_E2) / 64 -
        (5 * Math.pow(WGS84_E2, 3)) / 256));

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * Math.pow(e1, 4)) / 32) * Math.sin(4 * mu) +
    ((151 * Math.pow(e1, 3)) / 96) * Math.sin(6 * mu) +
    ((1097 * Math.pow(e1, 4)) / 512) * Math.sin(8 * mu);

  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const tanPhi1 = Math.tan(phi1);

  const n1 = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi1 * sinPhi1);
  const t1 = tanPhi1 * tanPhi1;
  const c1 = WGS84_EP2 * cosPhi1 * cosPhi1;
  const r1 = (WGS84_A * (1 - WGS84_E2)) / Math.pow(1 - WGS84_E2 * sinPhi1 * sinPhi1, 1.5);
  const d = x / (n1 * k0);

  const latRad =
    phi1 -
    ((n1 * tanPhi1) / r1) *
      ((d * d) / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * WGS84_EP2) * Math.pow(d, 4)) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * WGS84_EP2 - 3 * c1 * c1) *
          Math.pow(d, 6)) /
          720);

  const lon0 = ((zone - 1) * 6 - 180 + 3) * (Math.PI / 180);
  const lonRad =
    lon0 +
    (d -
      ((1 + 2 * t1 + c1) * Math.pow(d, 3)) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * WGS84_EP2 + 24 * t1 * t1) *
        Math.pow(d, 5)) /
        120) /
      cosPhi1;

  return [(lonRad * 180) / Math.PI, (latRad * 180) / Math.PI];
}

export function detectCrsFromPrj(wkt?: string | null): string | null {
  if (!wkt) return null;
  const upper = wkt.toUpperCase();
  if (
    upper.includes('3857') ||
    upper.includes('WEB_MERCATOR') ||
    upper.includes('PSEUDO_MERCATOR') ||
    upper.includes('MERCATOR_AUXILIARY_SPHERE')
  ) {
    return 'EPSG:3857';
  }
  const utmMatch = upper.match(/UTM[\s_]*ZONE[\s_]*(\d{1,2})([NS])?/);
  if (utmMatch) {
    const zone = Number(utmMatch[1]);
    const hemi = utmMatch[2] === 'S' ? 'S' : 'N';
    if (zone >= 1 && zone <= 60) {
      return `EPSG:${hemi === 'S' ? 32700 + zone : 32600 + zone}`;
    }
  }
  if (upper.includes('WGS') && upper.includes('84') && !upper.includes('PROJCS[')) {
    return 'EPSG:4326';
  }
  if (upper.includes('4326')) return 'EPSG:4326';
  return null;
}

export function detectCrsFromGeoJson(obj: unknown): string | null {
  if (!obj || typeof obj !== 'object') return null;
  const crs = (obj as { crs?: { properties?: { name?: unknown } } }).crs;
  const name = typeof crs?.properties?.name === 'string' ? crs.properties.name.toUpperCase() : '';
  if (!name) return null;
  const epsgMatch = name.match(/EPSG[:/]+(\d{4,5})/);
  if (epsgMatch) return `EPSG:${epsgMatch[1]}`;
  if (name.includes('CRS84') || name.includes('WGS84')) return 'EPSG:4326';
  return null;
}

function firstPosition(geometry: CadastralGeometry): GeoPosition | undefined {
  if (geometry.type === 'Polygon') {
    return (geometry.coordinates as PolygonCoords)[0]?.[0];
  }
  return (geometry.coordinates as MultiPolygonCoords)[0]?.[0]?.[0];
}

function sampleFirstCoord(features: CadastralFeature[]): [number, number] | null {
  for (const feature of features) {
    const pos = firstPosition(feature.geometry);
    if (pos && Number.isFinite(pos[0]) && Number.isFinite(pos[1])) {
      return [pos[0], pos[1]];
    }
  }
  return null;
}

function isWgs84Coord(lon: number, lat: number): boolean {
  return Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon) <= 180 && Math.abs(lat) <= 90;
}

function convertPosition(pos: GeoPosition, crs: string): GeoPosition {
  const [x, y] = pos;
  if (crs === 'EPSG:4326') {
    if (!isWgs84Coord(x, y)) {
      throw new Error(
        `Coordinate (${x.toFixed(2)}, ${y.toFixed(2)}) is outside WGS84 bounds. Select the source CRS (e.g. EPSG:32643 for Maharashtra UTM 43N or EPSG:3857) before importing.`,
      );
    }
    return [x, y];
  }
  if (crs === 'EPSG:3857') {
    const [lon, lat] = webMercatorToWgs84(x, y);
    if (!isWgs84Coord(lon, lat)) {
      throw new Error(`Invalid Web Mercator coordinate (${x}, ${y}).`);
    }
    return [lon, lat];
  }
  const utmMatch = crs.match(/^EPSG:(326|327)(\d{2})$/);
  if (utmMatch) {
    const northern = utmMatch[1] === '326';
    const zone = Number(utmMatch[2]);
    const [lon, lat] = utmToWgs84(x, y, zone, northern);
    if (!isWgs84Coord(lon, lat)) {
      throw new Error(`Invalid UTM coordinate (${x}, ${y}) for ${crs}.`);
    }
    return [lon, lat];
  }
  throw new Error(
    `Unsupported source CRS "${crs}". Reproject the file to WGS84 (EPSG:4326), Web Mercator (EPSG:3857), or UTM Zone 42N–44N (EPSG:32642–32644) in QGIS/GIS software and retry.`,
  );
}

function reprojectGeometry(geometry: CadastralGeometry, crs: string): CadastralGeometry {
  if (geometry.type === 'Polygon') {
    return {
      type: 'Polygon',
      coordinates: (geometry.coordinates as PolygonCoords).map((ring) =>
        ring.map((pos) => convertPosition(pos, crs)),
      ),
    };
  }
  return {
    type: 'MultiPolygon',
    coordinates: (geometry.coordinates as MultiPolygonCoords).map((poly) =>
      poly.map((ring) => ring.map((pos) => convertPosition(pos, crs))),
    ),
  };
}

function finalizeCadastralFeatures(
  rawFeatures: CadastralFeature[],
  format: CadastralFormat,
  declaredCrs: string | null,
  options: CadastralImportOptions,
): CadastralImportResult {
  const maxFeatures = options.maxFeatures ?? DEFAULT_MAX_FEATURES;
  if (!rawFeatures.length) {
    throw new Error('The file contains no Polygon or MultiPolygon parcel boundaries.');
  }
  if (rawFeatures.length > maxFeatures) {
    throw new Error(`Parcel imports are limited to ${maxFeatures.toLocaleString()} polygon features per batch.`);
  }

  const warnings: string[] = [];
  let effectiveCrs = options.sourceCrs === 'auto' ? declaredCrs ?? 'EPSG:4326' : options.sourceCrs;

  const sample = sampleFirstCoord(rawFeatures);
  if (options.sourceCrs === 'auto' && !declaredCrs && sample && !isWgs84Coord(sample[0], sample[1])) {
    throw new Error(
      `Detected projected coordinates (${sample[0].toFixed(1)}, ${sample[1].toFixed(1)}) without CRS metadata. Choose the source CRS (commonly UTM Zone 43N / EPSG:32643 for Chhatrapati Sambhajinagar) and import again.`,
    );
  }

  const reprojected = effectiveCrs !== 'EPSG:4326';
  if (reprojected) {
    warnings.push(`Reprojected geometries from ${effectiveCrs} to WGS84 (EPSG:4326).`);
  }

  const importedAt = new Date().toISOString();
  const features = rawFeatures.map((feature) => ({
    type: 'Feature' as const,
    geometry: reprojectGeometry(feature.geometry, effectiveCrs),
    properties: {
      ...feature.properties,
      _verification: options.verification,
      _sourceFile: options.sourceFile,
      _sourceFormat: format,
      _sourceCrs: effectiveCrs,
      _importedAt: importedAt,
    },
  }));

  return {
    features,
    format,
    detectedCrs: effectiveCrs,
    reprojected,
    warnings,
  };
}

// --- Geometry validation ---

function isRingValid(value: unknown): value is LinearRing {
  return (
    Array.isArray(value) &&
    value.length >= 4 &&
    value.every(
      (pt) => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1]),
    )
  );
}

function normalizeGeometry(value: unknown): CadastralGeometry | null {
  if (!value || typeof value !== 'object') return null;
  const g = value as { type?: unknown; coordinates?: unknown };
  if (g.type === 'Polygon' && Array.isArray(g.coordinates) && g.coordinates.length > 0) {
    const rings = g.coordinates.filter(isRingValid);
    if (!rings.length) return null;
    return { type: 'Polygon', coordinates: rings };
  }
  if (g.type === 'MultiPolygon' && Array.isArray(g.coordinates) && g.coordinates.length > 0) {
    const polys = g.coordinates
      .filter((poly): poly is unknown[] => Array.isArray(poly))
      .map((poly) => poly.filter(isRingValid))
      .filter((rings) => rings.length > 0);
    if (!polys.length) return null;
    return { type: 'MultiPolygon', coordinates: polys };
  }
  return null;
}

// --- 1. GeoJSON Parser ---

export function parseGeoJsonCadastral(
  text: string,
  options: CadastralImportOptions,
): CadastralImportResult {
  const parsed = JSON.parse(text) as {
    type?: string;
    features?: unknown[];
    geometry?: unknown;
    properties?: Record<string, unknown>;
    coordinates?: unknown;
  };
  const declaredCrs = detectCrsFromGeoJson(parsed);
  const rawFeatures: CadastralFeature[] = [];

  if (parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
    for (const item of parsed.features) {
      if (!item || typeof item !== 'object') continue;
      const feat = item as { geometry?: unknown; properties?: Record<string, unknown> };
      const geom = normalizeGeometry(feat.geometry);
      if (geom) {
        rawFeatures.push({ type: 'Feature', geometry: geom, properties: { ...(feat.properties ?? {}) } });
      }
    }
  } else if (parsed.type === 'Feature') {
    const geom = normalizeGeometry(parsed.geometry);
    if (geom) {
      rawFeatures.push({ type: 'Feature', geometry: geom, properties: { ...(parsed.properties ?? {}) } });
    }
  } else {
    const geom = normalizeGeometry(parsed);
    if (geom) {
      rawFeatures.push({ type: 'Feature', geometry: geom, properties: {} });
    }
  }

  return finalizeCadastralFeatures(rawFeatures, 'geojson', declaredCrs, options);
}

// --- 2. KML Parser (pure TypeScript, no DOMParser dependency for React Native) ---

function decodeXmlEntities(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

function parseKmlCoordinates(coordText: string): LinearRing | null {
  const pts: GeoPosition[] = [];
  const tokens = coordText.trim().split(/\s+/);
  for (const token of tokens) {
    if (!token) continue;
    const parts = token.split(',').map(Number);
    if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      pts.push([parts[0], parts[1]]);
    }
  }
  if (pts.length < 3) return null;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    pts.push([first[0], first[1]]);
  }
  return pts.length >= 4 ? pts : null;
}

function parseKmlPolygons(block: string): PolygonCoords[] {
  const polygons: PolygonCoords[] = [];
  const polyRegex = /<(?:[\w-]+:)?Polygon\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?Polygon>/gi;
  let match: RegExpExecArray | null;
  while ((match = polyRegex.exec(block)) !== null) {
    const polyXml = match[1];
    const outerMatch = polyXml.match(
      /<(?:[\w-]+:)?outerBoundaryIs\b[^>]*>[\s\S]*?<(?:[\w-]+:)?coordinates\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?coordinates>[\s\S]*?<\/(?:[\w-]+:)?outerBoundaryIs>/i,
    );
    if (!outerMatch) continue;
    const outerRing = parseKmlCoordinates(outerMatch[1]);
    if (!outerRing) continue;
    const rings: PolygonCoords = [outerRing];
    const innerRegex =
      /<(?:[\w-]+:)?innerBoundaryIs\b[^>]*>[\s\S]*?<(?:[\w-]+:)?coordinates\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?coordinates>[\s\S]*?<\/(?:[\w-]+:)?innerBoundaryIs>/gi;
    let innerMatch: RegExpExecArray | null;
    while ((innerMatch = innerRegex.exec(polyXml)) !== null) {
      const innerRing = parseKmlCoordinates(innerMatch[1]);
      if (innerRing) rings.push(innerRing);
    }
    polygons.push(rings);
  }
  return polygons;
}

export function parseKmlCadastral(
  text: string,
  options: CadastralImportOptions,
): CadastralImportResult {
  const rawFeatures: CadastralFeature[] = [];
  const placemarkRegex = /<(?:[\w-]+:)?Placemark\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?Placemark>/gi;
  let pmMatch: RegExpExecArray | null;

  while ((pmMatch = placemarkRegex.exec(text)) !== null) {
    const body = pmMatch[1];
    const polygons = parseKmlPolygons(body);
    if (!polygons.length) continue;

    const props: Record<string, unknown> = {};
    const nameMatch = body.match(/<(?:[\w-]+:)?name\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?name>/i);
    if (nameMatch) props.name = decodeXmlEntities(nameMatch[1]);

    const descMatch = body.match(/<(?:[\w-]+:)?description\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?description>/i);
    if (descMatch) {
      const cleanDesc = decodeXmlEntities(descMatch[1]).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (cleanDesc) props.description = cleanDesc;
    }

    const dataRegex = /<(?:[\w-]+:)?Data\b[^>]*name=["']([^"']+)["'][^>]*>[\s\S]*?<(?:[\w-]+:)?value\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?value>[\s\S]*?<\/(?:[\w-]+:)?Data>/gi;
    let dataMatch: RegExpExecArray | null;
    while ((dataMatch = dataRegex.exec(body)) !== null) {
      props[decodeXmlEntities(dataMatch[1])] = decodeXmlEntities(dataMatch[2]);
    }

    const simpleDataRegex = /<(?:[\w-]+:)?SimpleData\b[^>]*name=["']([^"']+)["'][^>]*>([\s\S]*?)<\/(?:[\w-]+:)?SimpleData>/gi;
    let sdMatch: RegExpExecArray | null;
    while ((sdMatch = simpleDataRegex.exec(body)) !== null) {
      props[decodeXmlEntities(sdMatch[1])] = decodeXmlEntities(sdMatch[2]);
    }

    const geometry: CadastralGeometry =
      polygons.length === 1
        ? { type: 'Polygon', coordinates: polygons[0] }
        : { type: 'MultiPolygon', coordinates: polygons };
    rawFeatures.push({ type: 'Feature', geometry, properties: props });
  }

  return finalizeCadastralFeatures(rawFeatures, 'kml', 'EPSG:4326', options);
}

// --- 3. ESRI Shapefile (.shp + optional .dbf + optional .prj) Parser ---

function signedRingArea(ring: LinearRing): number {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    sum += (ring[i + 1][0] - ring[i][0]) * (ring[i + 1][1] + ring[i][1]);
  }
  return sum; // In ESRI Shapefile spec: CW (outer) > 0, CCW (hole) < 0
}

function pointInRing(pt: GeoPosition, ring: LinearRing): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects = yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi + 1e-18) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function decodeAscii(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function decodeUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  return decodeAscii(bytes);
}

function parseDbfRecords(dbfBuffer: ArrayBuffer): Record<string, unknown>[] {
  const view = new DataView(dbfBuffer);
  const bytes = new Uint8Array(dbfBuffer);
  if (dbfBuffer.byteLength < 32) return [];

  const numRecords = view.getUint32(4, true);
  const headerLength = view.getUint16(8, true);
  const recordLength = view.getUint16(10, true);
  if (headerLength > dbfBuffer.byteLength || recordLength <= 0) return [];

  const fields: Array<{ name: string; type: string; length: number }> = [];
  let offset = 32;
  while (offset + 32 <= headerLength && bytes[offset] !== 0x0d) {
    const rawName = bytes.subarray(offset, offset + 11);
    const nullIdx = rawName.indexOf(0);
    const name = decodeAscii(nullIdx >= 0 ? rawName.subarray(0, nullIdx) : rawName).trim();
    const type = String.fromCharCode(bytes[offset + 11]);
    const length = bytes[offset + 16];
    if (name) fields.push({ name, type, length });
    offset += 32;
  }

  const records: Record<string, unknown>[] = [];
  let recOffset = headerLength;
  for (let r = 0; r < numRecords && recOffset + recordLength <= dbfBuffer.byteLength; r += 1) {
    const deletedFlag = bytes[recOffset];
    let colOffset = recOffset + 1;
    const row: Record<string, unknown> = {};
    for (const field of fields) {
      const slice = bytes.subarray(colOffset, colOffset + field.length);
      const raw = decodeUtf8(slice).replace(/\0/g, '').trim();
      colOffset += field.length;
      if (!raw) continue;
      if (field.type === 'N' || field.type === 'F') {
        const num = Number(raw);
        row[field.name] = Number.isFinite(num) ? num : raw;
      } else if (field.type === 'L') {
        row[field.name] = /^[YyTt]/.test(raw);
      } else {
        row[field.name] = raw;
      }
    }
    if (deletedFlag !== 0x2a) {
      records.push(row);
    } else {
      records.push({});
    }
    recOffset += recordLength;
  }
  return records;
}

export function parseShapefileCadastral(
  files: { shp: ArrayBuffer; dbf?: ArrayBuffer | null; prj?: string | null },
  options: CadastralImportOptions,
): CadastralImportResult {
  const view = new DataView(files.shp);
  if (files.shp.byteLength < 100) {
    throw new Error('Invalid Shapefile: .shp header is shorter than 100 bytes.');
  }
  const fileCode = view.getInt32(0, false);
  if (fileCode !== 9994) {
    throw new Error('Invalid Shapefile: missing ESRI .shp file code (9994).');
  }

  const dbfRecords = files.dbf ? parseDbfRecords(files.dbf) : [];
  const declaredCrs = detectCrsFromPrj(files.prj);
  const rawFeatures: CadastralFeature[] = [];

  let offset = 100;
  let recordIndex = 0;
  while (offset + 8 <= files.shp.byteLength) {
    const contentLengthBytes = view.getInt32(offset + 4, false) * 2;
    offset += 8;
    if (offset + contentLengthBytes > files.shp.byteLength || contentLengthBytes < 4) break;

    const shapeType = view.getInt32(offset, true);
    // 5 = Polygon, 15 = PolygonZ, 25 = PolygonM
    if (shapeType === 5 || shapeType === 15 || shapeType === 25) {
      const numParts = view.getInt32(offset + 36, true);
      const numPoints = view.getInt32(offset + 40, true);
      const partsStart = offset + 44;
      const pointsStart = partsStart + numParts * 4;
      if (numParts > 0 && numPoints >= 4 && pointsStart + numPoints * 16 <= offset + contentLengthBytes) {
        const partIndices: number[] = [];
        for (let p = 0; p < numParts; p += 1) {
          partIndices.push(view.getInt32(partsStart + p * 4, true));
        }
        const rings: LinearRing[] = [];
        for (let p = 0; p < numParts; p += 1) {
          const start = partIndices[p];
          const end = p + 1 < numParts ? partIndices[p + 1] : numPoints;
          const ring: LinearRing = [];
          for (let i = start; i < end; i += 1) {
            const x = view.getFloat64(pointsStart + i * 16, true);
            const y = view.getFloat64(pointsStart + i * 16 + 8, true);
            if (Number.isFinite(x) && Number.isFinite(y)) ring.push([x, y]);
          }
          if (ring.length >= 3) {
            const first = ring[0];
            const last = ring[ring.length - 1];
            if (first[0] !== last[0] || first[1] !== last[1]) ring.push([first[0], first[1]]);
            if (ring.length >= 4) rings.push(ring);
          }
        }

        if (rings.length > 0) {
          // Separate outer rings (CW in ESRI spec) and holes (CCW)
          const outers: PolygonCoords[] = [];
          const holes: LinearRing[] = [];
          for (const ring of rings) {
            if (signedRingArea(ring) >= 0) {
              outers.push([ring]);
            } else {
              holes.push(ring);
            }
          }
          if (!outers.length) {
            // Handle non-standard winding by treating all rings as outers
            for (const hole of holes) outers.push([hole]);
          } else {
            for (const hole of holes) {
              const container = outers.find((poly) => pointInRing(hole[0], poly[0])) ?? outers[0];
              container.push(hole);
            }
          }
          const geometry: CadastralGeometry =
            outers.length === 1
              ? { type: 'Polygon', coordinates: outers[0] }
              : { type: 'MultiPolygon', coordinates: outers };
          rawFeatures.push({
            type: 'Feature',
            geometry,
            properties: { ...(dbfRecords[recordIndex] ?? {}) },
          });
        }
      }
    }
    offset += contentLengthBytes;
    recordIndex += 1;
  }

  const result = finalizeCadastralFeatures(rawFeatures, 'shapefile', declaredCrs, options);
  if (!files.dbf) {
    result.warnings.push('No .dbf attribute table was included — Village/Gat numbers may be missing.');
  }
  return result;
}

// --- Lightweight ZIP reader for Shapefile .zip bundles ---

async function inflateRawBytes(data: Uint8Array): Promise<ArrayBuffer> {
  const DS = (globalThis as { DecompressionStream?: new (format: string) => TransformStream<Uint8Array, Uint8Array> })
    .DecompressionStream;
  if (!DS) {
    throw new Error(
      'This device cannot decompress Deflate-encoded .zip files automatically. Please extract the archive and select the .shp, .dbf, and .prj files directly.',
    );
  }
  const stream = new Blob([data as unknown as BlobPart]).stream().pipeThrough(new DS('deflate-raw'));
  return new Response(stream).arrayBuffer();
}

export async function parseShapefileZipCadastral(
  zipBuffer: ArrayBuffer,
  options: CadastralImportOptions,
): Promise<CadastralImportResult> {
  const view = new DataView(zipBuffer);
  const bytes = new Uint8Array(zipBuffer);

  // Locate End of Central Directory (EOCD)
  let eocdOffset = -1;
  const minOffset = Math.max(0, zipBuffer.byteLength - 65_557);
  for (let i = zipBuffer.byteLength - 22; i >= minOffset; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid .zip file: could not locate ZIP central directory.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);

  let shpBuf: ArrayBuffer | null = null;
  let dbfBuf: ArrayBuffer | null = null;
  let prjText: string | null = null;

  for (let i = 0; i < totalEntries && cdOffset + 46 <= zipBuffer.byteLength; i += 1) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = view.getUint16(cdOffset + 10, true);
    const compressedSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);
    const entryName = decodeUtf8(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    const lower = entryName.toLowerCase();
    if (!lower.endsWith('.shp') && !lower.endsWith('.dbf') && !lower.endsWith('.prj')) continue;

    if (localHeaderOffset + 30 > zipBuffer.byteLength) continue;
    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    if (dataStart + compressedSize > zipBuffer.byteLength) continue;

    const slice = bytes.subarray(dataStart, dataStart + compressedSize);
    let content: ArrayBuffer;
    if (method === 0) {
      content = slice.slice().buffer;
    } else if (method === 8) {
      content = await inflateRawBytes(slice);
    } else {
      throw new Error(`Unsupported ZIP compression method (${method}) for ${entryName}.`);
    }

    if (lower.endsWith('.shp') && !shpBuf) shpBuf = content;
    else if (lower.endsWith('.dbf') && !dbfBuf) dbfBuf = content;
    else if (lower.endsWith('.prj') && !prjText) prjText = decodeUtf8(new Uint8Array(content));
  }

  if (!shpBuf) {
    throw new Error('The .zip archive does not contain a .shp shapefile.');
  }
  return parseShapefileCadastral({ shp: shpBuf, dbf: dbfBuf, prj: prjText }, options);
}

// --- Attribute extraction, geodesic area calculation, and multi-village merging ---

function findProperty(properties: Record<string, unknown>, keys: Set<string>): string {
  for (const [key, value] of Object.entries(properties)) {
    const normalized = key.toLocaleLowerCase('en').replace(/[^a-z0-9]/g, '');
    if (keys.has(normalized) && value !== null && value !== undefined && String(value).trim()) {
      return String(value).trim();
    }
  }
  return '';
}

function ringAreaSqM(ring: LinearRing): number {
  if (ring.length < 4) return 0;
  let total = 0;
  const rad = Math.PI / 180;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const p1 = ring[i];
    const p2 = ring[i + 1];
    total += (p2[0] - p1[0]) * rad * (2 + Math.sin(p1[1] * rad) + Math.sin(p2[1] * rad));
  }
  return Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

export function computeGeometryAreaSqM(geometry: CadastralGeometry): number {
  const singlePolyArea = (rings: PolygonCoords) => {
    if (!rings.length) return 0;
    const outer = ringAreaSqM(rings[0]);
    const holes = rings.slice(1).reduce((sum, hole) => sum + ringAreaSqM(hole), 0);
    return Math.max(0, outer - holes);
  };
  if (geometry.type === 'Polygon') {
    return singlePolyArea(geometry.coordinates as PolygonCoords);
  }
  return (geometry.coordinates as MultiPolygonCoords).reduce(
    (sum, poly) => sum + singlePolyArea(poly),
    0,
  );
}

export function formatAreaSummary(sqM: number): string {
  if (!Number.isFinite(sqM) || sqM <= 0) return '—';
  const ha = sqM / 10_000;
  const acres = sqM / 4_046.8564224;
  return `${sqM.toFixed(1)} sq.m (${ha.toFixed(4)} ha / ${acres.toFixed(3)} acres)`;
}

export function extractParcelMeta(feature: CadastralFeature): ParcelMetadata {
  const props = feature.properties ?? {};
  const village = findProperty(props, VILLAGE_KEYS);
  const taluka = findProperty(props, TALUKA_KEYS);
  const gat = findProperty(props, GAT_KEYS);
  const areaReported = findProperty(props, AREA_KEYS);
  const areaCalculatedSqM = computeGeometryAreaSqM(feature.geometry);
  const verification: CadastralVerification =
    props._verification === 'unverified' ? 'unverified' : 'official';

  const skipInternal = new Set(['_gid', '_verification', '_sourceFile', '_sourceFormat', '_sourceCrs', '_importedAt']);
  const extraDetails = Object.entries(props)
    .filter(([key, value]) => !skipInternal.has(key) && value !== null && value !== undefined && String(value).trim() !== '')
    .slice(0, 12)
    .map(([key, value]) => ({ key, value: String(value).trim() }));

  return {
    village,
    taluka,
    gat,
    areaReported,
    areaCalculatedSqM,
    verification,
    sourceFile: String(props._sourceFile ?? 'Imported file'),
    sourceFormat: String(props._sourceFormat ?? 'geojson').toUpperCase(),
    sourceCrs: String(props._sourceCrs ?? 'EPSG:4326'),
    importedAt: String(props._importedAt ?? ''),
    extraDetails,
  };
}

export function matchesParcelQuery(
  meta: ParcelMetadata,
  queryVillage: string,
  queryGat: string,
): boolean {
  const vKey = normalizeLocation(queryVillage);
  const gKey = normalizeGat(queryGat);
  if (!gKey) return false;
  const gatMatches = normalizeGat(meta.gat) === gKey;
  if (!gatMatches) return false;
  if (!vKey) return true;
  if (!meta.village) return false;
  return normalizeLocation(meta.village) === vKey;
}

/**
 * Merges incoming cadastral features into existing storage without duplicating
 * identical village+taluka+gat parcels from the same verification tier.
 */
export function mergeCadastralFeatures(
  existing: CadastralFeature[],
  incoming: CadastralFeature[],
  maxFeatures = DEFAULT_MAX_FEATURES,
): CadastralFeature[] {
  const byKey = new Map<string, CadastralFeature>();
  const keyFor = (feature: CadastralFeature, index: number) => {
    const m = extractParcelMeta(feature);
    const v = normalizeLocation(m.village);
    const t = normalizeLocation(m.taluka);
    const g = normalizeGat(m.gat);
    if (v && g) return `${v}|${t}|${g}`;
    const first = firstPosition(feature.geometry);
    return `anon|${index}|${first ? `${first[0].toFixed(6)},${first[1].toFixed(6)}` : ''}`;
  };

  existing.forEach((feat, idx) => byKey.set(keyFor(feat, idx), feat));
  incoming.forEach((feat, idx) => byKey.set(keyFor(feat, existing.length + idx), feat));

  const merged = [...byKey.values()];
  if (merged.length > maxFeatures) {
    throw new Error(`Combined cadastral dataset exceeds the ${maxFeatures.toLocaleString()}-parcel limit.`);
  }
  return merged;
}
