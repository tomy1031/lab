// Writes the list as a real Excel file (.xlsx) with each photo inside the cell next to its item.
// No library: an .xlsx is a ZIP of XML files (ECMA-376), written here directly.
import { ZipWriter } from './zip.js';

export const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG = 'http://schemas.openxmlformats.org/package/2006';
const EMU = 9525; // one pixel
const PHOTO_PX = 104, PAD_PX = 6;

// characters XML 1.0 does not allow would make Excel call the file damaged
const clean = (s) => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[\ud800-\udbff][\udc00-\udfff]|[\ud800-\udfff]/g, (m) => (m.length === 2 ? m : ''));
const xml = (s) => clean(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** How many lines a text needs in a column `chars` wide (Japanese letters are twice as wide). */
export function linesFor(text, chars) {
  let n = 0;
  for (const line of String(text).split('\n')) {
    let w = 0;
    for (const ch of line) w += ch.codePointAt(0) > 0x2e7f ? 2 : 1;
    n += Math.max(1, Math.ceil(w / chars));
  }
  return n;
}

/**
 * rows: [{ name, features: [..], qty, photo: { blob, w, h } | null }]
 * labels: { sheet, no, photo, name, features, qty, font }
 */
export async function buildXlsx(rows, labels, onStep = () => {}) {
  const zip = new ZipWriter();
  const strings = new Map();
  let used = 0;
  const str = (s) => { const v = clean(s); used++; if (!strings.has(v)) strings.set(v, strings.size); return strings.get(v); };
  const text = (ref, s, style) => `<c r="${ref}" s="${style}" t="s"><v>${str(s)}</v></c>`;
  const num = (ref, n, style) => `<c r="${ref}" s="${style}"><v>${n}</v></c>`;

  const sheetRows = [`<row r="1" spans="1:5" ht="26" customHeight="1">${text('A1', labels.no, 1)}${text('B1', labels.photo, 1)}${text('C1', labels.name, 1)}${text('D1', labels.features, 1)}${text('E1', labels.qty, 1)}</row>`];
  const anchors = [], media = [];
  for (let i = 0; i < rows.length; i++) {
    const r = i + 2, it = rows[i];
    const features = it.features.join('\n');
    const height = Math.min(405, Math.max((PHOTO_PX + PAD_PX * 2) * 0.75, linesFor(features, 44) * 16 + 10, linesFor(it.name, 22) * 18 + 10));
    sheetRows.push(`<row r="${r}" spans="1:5" ht="${height}" customHeight="1">${num('A' + r, i + 1, 2)}<c r="B${r}" s="2"/>${text('C' + r, it.name, 3)}${text('D' + r, features, 4)}${num('E' + r, it.qty, 5)}</row>`);
    if (it.photo) {
      const n = media.length + 1;
      const k = Math.min(PHOTO_PX / it.photo.w, PHOTO_PX / it.photo.h);
      const w = Math.max(1, Math.round(it.photo.w * k)), h = Math.max(1, Math.round(it.photo.h * k));
      const x = Math.round(PAD_PX + (PHOTO_PX - w) / 2), y = Math.max(PAD_PX, Math.round((height / 0.75 - h) / 2));
      // both corners sit inside the same cell, so the photo stays with its row when rows move
      anchors.push(`<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>1</xdr:col><xdr:colOff>${x * EMU}</xdr:colOff><xdr:row>${r - 1}</xdr:row><xdr:rowOff>${y * EMU}</xdr:rowOff></xdr:from><xdr:to><xdr:col>1</xdr:col><xdr:colOff>${(x + w) * EMU}</xdr:colOff><xdr:row>${r - 1}</xdr:row><xdr:rowOff>${(y + h) * EMU}</xdr:rowOff></xdr:to><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${n + 1}" name="Photo ${i + 1}" descr="${xml(it.name)}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="${REL}" r:embed="rId${n}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w * EMU}" cy="${h * EMU}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:twoCellAnchor>`);
      media.push(`image${n}.jpeg`);
      await zip.add(`xl/media/image${n}.jpeg`, it.photo.blob);
    }
    onStep(i + 1, rows.length);
  }
  const last = rows.length + 1;
  const sheetName = clean(labels.sheet).replace(/[\\/?*[\]:']/g, ' ').slice(0, 31) || 'List';
  const font = xml(labels.font || 'Calibri');

  await zip.add('[Content_Types].xml', `${HEAD}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/xl/workbook.xml" ContentType="${XLSX_TYPE}.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>${media.length ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ''}</Types>`);
  await zip.add('_rels/.rels', `${HEAD}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  await zip.add('xl/workbook.xml', `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="${xml(sheetName)}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'${xml(sheetName)}'!$1:$1</definedName></definedNames></workbook>`);
  await zip.add('xl/_rels/workbook.xml.rels', `${HEAD}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId3" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`);
  const line = '<color rgb="FFF3C6D3"/>';
  const border = `<border><left style="thin">${line}</left><right style="thin">${line}</right><top style="thin">${line}</top><bottom style="thin">${line}</bottom><diagonal/></border>`;
  const xf = (f, fill, align) => `<xf numFmtId="0" fontId="${f}" fillId="${fill}" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${align}/></xf>`;
  await zip.add('xl/styles.xml', `${HEAD}<styleSheet xmlns="${MAIN}"><fonts count="3"><font><sz val="11"/><color rgb="FF4A2238"/><name val="${font}"/></font><font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="${font}"/></font><font><b/><sz val="12"/><color rgb="FF4A2238"/><name val="${font}"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD6407A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${border}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${xf(1, 2, 'horizontal="center" vertical="center"')}${xf(0, 0, 'horizontal="center" vertical="center"')}${xf(2, 0, 'horizontal="left" vertical="center" wrapText="1" indent="1"')}${xf(0, 0, 'horizontal="left" vertical="center" wrapText="1" indent="1"')}${xf(2, 0, 'horizontal="center" vertical="center"')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  await zip.add('xl/worksheets/sheet1.xml', `${HEAD}<worksheet xmlns="${MAIN}" xmlns:r="${REL}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:E${last}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="6" customWidth="1"/><col min="2" max="2" width="16" customWidth="1"/><col min="3" max="3" width="26" customWidth="1"/><col min="4" max="4" width="48" customWidth="1"/><col min="5" max="5" width="11" customWidth="1"/></cols><sheetData>${sheetRows.join('')}</sheetData>${rows.length ? `<autoFilter ref="A1:E${last}"/>` : ''}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToHeight="0"/>${media.length ? '<drawing r:id="rId1"/>' : ''}</worksheet>`);
  if (media.length) {
    await zip.add('xl/worksheets/_rels/sheet1.xml.rels', `${HEAD}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/drawing" Target="../drawings/drawing1.xml"/></Relationships>`);
    await zip.add('xl/drawings/drawing1.xml', `${HEAD}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${anchors.join('')}</xdr:wsDr>`);
    await zip.add('xl/drawings/_rels/drawing1.xml.rels', `${HEAD}<Relationships xmlns="${PKG}/relationships">${media.map((m, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/image" Target="../media/${m}"/>`).join('')}</Relationships>`);
  }
  await zip.add('xl/sharedStrings.xml', `${HEAD}<sst xmlns="${MAIN}" count="${used}" uniqueCount="${strings.size}">${[...strings.keys()].map((s) => `<si><t xml:space="preserve">${xml(s)}</t></si>`).join('')}</sst>`);
  return zip.finish(XLSX_TYPE);
}
