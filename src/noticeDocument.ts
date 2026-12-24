import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import { Platform } from 'react-native';
import { Case, Notice } from './types';

const templates: Record<Notice['no'], number[]> = {
  1: [
    require('../assets/notices/notice1-page-1.jpg'),
    require('../assets/notices/notice1-page-2.jpg'),
  ],
  2: [
    require('../assets/notices/notice2-page-1.jpg'),
    require('../assets/notices/notice2-page-2.jpg'),
  ],
  3: [
    require('../assets/notices/notice3-page-1.jpg'),
    require('../assets/notices/notice3-page-2.jpg'),
  ],
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char] ?? char);
}

function dateOnly(timestamp: number) {
  const date = new Date(timestamp);
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

function dateTime(timestamp: number) {
  return new Date(timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
}

async function imageAsDataUri(moduleId: number) {
  const [asset] = await Asset.loadAsync(moduleId);
  if (!asset?.localUri) throw new Error('A notice template page could not be loaded.');
  return `data:image/jpeg;base64,${await new File(asset.localUri).base64()}`;
}

async function sitePhotoAnnex(c: Case, notice: Notice) {
  const photos = c.inspection?.sitePhotos ?? [];
  const pages: string[] = [];
  const perPage = 2;
  for (let offset = 0; offset < Math.max(photos.length, 1); offset += perPage) {
    const pagePhotos = photos.slice(offset, offset + perPage);
    const renderedPhotos = await Promise.all(pagePhotos.map(async (photo) => {
      if (!photo.uri) throw new Error('A saved site photo is unavailable on this device.');
      const file = new File(photo.uri);
      if (!file.exists) throw new Error('A saved site photo is missing from this device.');
      const image = `data:image/jpeg;base64,${await file.base64()}`;
      return `<figure>
        <img src="${image}" />
        <figcaption>Captured: ${escapeHtml(dateTime(photo.capturedAt))} · GPS: ${photo.latitude.toFixed(6)}, ${photo.longitude.toFixed(6)}${photo.accuracy === undefined ? '' : ` · ±${Math.round(photo.accuracy)} m`}</figcaption>
      </figure>`;
    }));
    pages.push(`<section class="annex page">
      <header>
        <div class="authority">छत्रपती संभाजीनगर महानगर प्रदेश विकास प्राधिकरण</div>
        <div class="annex-title">स्थळ छायाचित्र परिशिष्ट · Site visit photo annex</div>
        <div>Notice ID: ${escapeHtml(notice.noticeId ?? `N1-${c.uniqueId}`)} · Date: ${dateOnly(notice.issuedAt)}</div>
      </header>
      <div class="details">
        <div><b>Owner</b><span>${escapeHtml(c.ownerName)}</span></div>
        <div><b>Mauje name / number</b><span>${escapeHtml(c.village)}${c.maujeNumber ? ` / ${escapeHtml(c.maujeNumber)}` : ''}</span></div>
        <div><b>Gut number</b><span>${escapeHtml(c.gatNo)}</span></div>
        <div><b>Site GPS</b><span>${photos[0] ? `${photos[0].latitude.toFixed(6)}, ${photos[0].longitude.toFixed(6)}` : 'Not available'}</span></div>
        <div class="remarks"><b>Officer remarks</b><span>${escapeHtml(c.inspection?.note ?? '') || '—'}</span></div>
      </div>
      <div class="photos count-${Math.max(pagePhotos.length, 1)}">${renderedPhotos.join('') || '<p>No site photo was attached.</p>'}</div>
      <footer>Factual site-visit attachment to the official Notice 1 form.</footer>
    </section>`);
  }
  return pages;
}

function overlay(left: string, top: string, width: string, text: string, fontSize = 11) {
  return `<div class="field" style="left:${left};top:${top};width:${width};font-size:${fontSize}px">${escapeHtml(text)}</div>`;
}

function inspectionMarks(c: Case, page: 1 | 2) {
  const values = c.inspection?.documents ?? [];
  const firstSixY = ['67.4%', '71.1%', '74.4%', '77.8%', '81.2%', '86.1%'];
  const secondSixY = ['4.9%', '8.9%', '14.2%', '23.8%', '29.7%', '36.2%'];
  const rows = page === 1 ? [0, 1, 2, 3, 4, 5] : [6, 7, 8, 9, 10, 11];
  const positions = page === 1 ? firstSixY : secondSixY;
  return rows.map((index, row) => {
    const status = values[index];
    if (!status) return '';
    const value = status === 'presented' ? 'होय' : status === 'not_presented' ? 'नाही' : 'लागू नाही';
    return overlay('68%', positions[row], '9%', value, 9);
  }).join('');
}

function pageFields(c: Case, notice: Notice, page: 1 | 2) {
  if (notice.no === 1) {
    if (page === 1) {
      return [
        ...(notice.outwardNo ? [overlay('12%', '16.1%', '53%', notice.outwardNo, 10)] : []),
        overlay('69%', '16.1%', '26%', dateOnly(notice.issuedAt), 10),
        overlay('15%', '22.4%', '75%', c.ownerName),
        overlay('15%', '26.4%', '73%', c.address),
        overlay('38%', '40.2%', '35%', dateOnly(c.inspection?.inspectedAt ?? notice.issuedAt)),
        overlay('28%', '49.8%', '59%', `${c.village}${c.maujeNumber ? ` · Mauje ${c.maujeNumber}` : ''}${c.gatNo ? ` · Gat ${c.gatNo}` : ''}`),
        ...[0, 1, 2, 3, 4, 5].map((row, i) => {
          const status = c.inspection?.documents[row];
          if (!status) return '';
          const label = status === 'presented' ? 'होय' : status === 'not_presented' ? 'नाही' : 'लागू नाही';
          return overlay('68%', ['67.4%', '71.1%', '74.4%', '77.8%', '81.2%', '86.1%'][i], '9%', label, 9);
        }),
      ].join('');
    }
    return inspectionMarks(c, 2);
  }

  if (page === 1) {
    const location = [c.village, c.taluka, c.district].filter(Boolean).join(' · ');
    const priorDates = notice.no === 3
      ? c.notices.filter((item) => item.no < notice.no).map((item) => dateOnly(item.issuedAt))
      : c.notices.filter((item) => item.no === 1).map((item) => dateOnly(item.issuedAt));
    return [
      ...(notice.outwardNo ? [overlay('12%', '19.7%', '53%', notice.outwardNo, 10)] : []),
      overlay('74%', '19.7%', '23%', dateOnly(notice.issuedAt), 10),
      overlay('20%', '25.3%', '74%', c.ownerName),
      overlay('12%', '30.2%', '76%', c.address),
      overlay('29%', '37.6%', '60%', location),
      overlay('61%', '41.1%', '27%', c.gatNo),
      overlay('53%', '44.0%', '19%', priorDates[0] ?? ''),
      ...(notice.no === 3 ? [overlay('53%', '46.1%', '19%', priorDates[1] ?? '')] : []),
    ].join('');
  }

  return overlay('19%', '73.1%', '43%', dateOnly(notice.issuedAt), 10);
}

export async function generateNoticePdf(c: Case, notice: Notice) {
  const pages = templates[notice.no];
  const htmlPages = await Promise.all(pages.map(async (moduleId, index) => {
    const page = (index + 1) as 1 | 2;
    const image = await imageAsDataUri(moduleId);
    return `<section class="page"><img class="template" src="${image}" />${pageFields(c, notice, page)}</section>`;
  }));
  const annexPages = notice.no === 1 ? await sitePhotoAnnex(c, notice) : [];
  const html = `<!doctype html>
    <html><head><meta charset="utf-8" />
    <style>
      @page { size: A4 portrait; margin: 0; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; }
      body { font-family: Arial, "Noto Sans Devanagari", sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .page { position: relative; width: 210mm; height: 297mm; overflow: hidden; page-break-after: always; break-after: page; }
      .page:last-child { page-break-after: auto; break-after: auto; }
      .template { position: absolute; inset: 0; width: 210mm; height: 297mm; }
      .field { position: absolute; min-height: 4mm; padding: 0 1mm; white-space: normal; color: #111; background: rgba(255,255,255,.94); line-height: 1.25; }
      .annex { padding: 15mm; color: #111; font-size: 11pt; }
      .annex header { border-bottom: 1px solid #444; padding-bottom: 5mm; text-align: center; }
      .authority { font-weight: bold; font-size: 14pt; }
      .annex-title { font-weight: bold; font-size: 13pt; margin: 3mm 0; }
      .details { display: grid; grid-template-columns: 1fr 1fr; gap: 3mm; padding: 5mm 0; }
      .details div { display: flex; flex-direction: column; border-bottom: 1px solid #bbb; padding: 2mm; }
      .details .remarks { grid-column: 1 / -1; min-height: 18mm; }
      .details .remarks span { white-space: pre-wrap; overflow-wrap: anywhere; }
      .photos { display: grid; grid-template-columns: 1fr; gap: 4mm; }
      .photos figure { margin: 0; page-break-inside: avoid; text-align: center; }
      .photos img { max-width: 100%; object-fit: contain; }
      .photos.count-1 img { max-height: 120mm; }
      .photos.count-2 img { max-height: 48mm; }
      .photos figcaption { font-size: 9pt; margin-top: 1mm; }
      .annex footer { position: absolute; bottom: 10mm; left: 15mm; right: 15mm; border-top: 1px solid #bbb; padding-top: 2mm; font-size: 8pt; }
    </style></head><body>${[...htmlPages, ...annexPages].join('')}</body></html>`;

  const result = await Print.printToFileAsync({
    html,
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
  });
  const expectedPages = pages.length + annexPages.length;
  const androidPageCountOverreported = Platform.OS === 'android' && result.numberOfPages === expectedPages + 1;
  if (result.numberOfPages !== expectedPages && !androidPageCountOverreported) {
    throw new Error(`The generated notice has ${result.numberOfPages} pages; ${expectedPages} pages were expected.`);
  }
  if (new File(result.uri).size > 10 * 1024 * 1024) {
    throw new Error('The A4 notice PDF is larger than 10 MB. Remove some photos and try again.');
  }

  const directory = new Directory(Paths.document, 'case-notices', c.id);
  if (!directory.exists) directory.create({ intermediates: true, idempotent: true });
  const safeName = (notice.outwardNo ?? notice.noticeId ?? `notice-${notice.no}-${notice.issuedAt}`).replace(/[^A-Za-z0-9-]/g, '_');
  const destination = new File(directory, `${safeName}-${Date.now()}.pdf`);
  const temporary = new File(result.uri);
  await temporary.copy(destination);
  return destination.uri;
}
