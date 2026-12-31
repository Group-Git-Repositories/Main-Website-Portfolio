import ExcelJS from 'exceljs';
import { calculatePackageTotal } from './pricing';

const NAVY = 'FF0F172A';
const CYAN = 'FF0891B2';
const CYAN_LIGHT = 'FFECFEFF';
const SLATE_BG = 'FFF8FAFC';
const INPUT_BG = 'FFFEF9C3';
const WHITE = 'FFFFFFFF';
const BORDER_COLOR = 'FFCBD5E1';

const thinBorder = {
  top: { style: 'thin', color: { argb: BORDER_COLOR } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } },
};

const totalBorder = {
  top: { style: 'thin', color: { argb: NAVY } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'double', color: { argb: NAVY } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } },
};

function addBanner(ws, colSpan, title, subtitle) {
  ws.mergeCells(1, 1, 1, colSpan);
  const t = ws.getCell(1, 1);
  t.value = title;
  t.font = { name: 'Calibri', size: 15, bold: true, color: { argb: WHITE } };
  t.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  t.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(1).height = 34;

  ws.mergeCells(2, 1, 2, colSpan);
  const s = ws.getCell(2, 1);
  s.value = subtitle;
  s.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFE2E8F0' } };
  s.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CYAN } };
  s.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ws.getRow(2).height = 22;
}

export async function buildPricingWorkbookBuffer(pricingModel) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ROHA Dev Pricing Bot';
  wb.created = new Date();

  const exportedAt = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

  // --- Sheet 1: Custom Calculator ---
  const ws1 = wb.addWorksheet('Custom Calculator');
  addBanner(
    ws1,
    6,
    'ROHA Dev — Live Modular Pricing Sheet (ETB)',
    `Exported from Telegram Admin Bot • ${exportedAt} • Edit yellow cells (YES/NO or QR qty) to quote clients.`
  );

  ws1.getRow(3).height = 10;
  const h1 = ws1.getRow(4);
  h1.values = ['#', 'Website Item / Module', 'Group', 'Unit Price (ETB)', 'Include? / Qty', 'Line Total (ETB)'];
  h1.height = 26;
  h1.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = thinBorder;
  });

  const stdPkg = pricingModel.packages[1] || pricingModel.packages[0];
  const stdSet = new Set(stdPkg?.itemIds || []);

  pricingModel.items.forEach((item, idx) => {
    const r = 5 + idx;
    const row = ws1.getRow(r);
    row.height = 23;
    const includedDefault = item.isPerUnit ? (stdPkg?.qrStandQty || 0) : stdSet.has(item.id) ? 'YES' : 'NO';
    const formula = item.isPerUnit ? `=D${r}*E${r}` : `=IF(UPPER(E${r})="YES",D${r},0)`;

    row.values = [item.num, item.nameEn, item.group, item.unitPrice, includedDefault, { formula }];
    const bg = idx % 2 === 0 ? WHITE : SLATE_BG;

    row.eachCell((cell, col) => {
      cell.border = thinBorder;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: col === 5 ? INPUT_BG : bg } };
      cell.font = { name: 'Calibri', size: 10, bold: col === 5 || col === 6 };
      if (col === 1 || col === 3 || col === 5) cell.alignment = { vertical: 'middle', horizontal: 'center' };
      else if (col === 2) cell.alignment = { vertical: 'middle', horizontal: 'left' };
      else cell.alignment = { vertical: 'middle', horizontal: 'right' };
      if (col === 4 || col === 6) cell.numFmt = '#,##0';
    });

    if (!item.isPerUnit) {
      ws1.getCell(r, 5).dataValidation = {
        type: 'list',
        allowBlank: false,
        formulae: ['"YES,NO"'],
      };
    }
  });

  const lastItemRow = 4 + pricingModel.items.length;
  const totRowIdx = lastItemRow + 2;
  ws1.mergeCells(totRowIdx, 1, totRowIdx, 5);
  const totLbl = ws1.getCell(totRowIdx, 1);
  totLbl.value = 'CUSTOM QUOTE TOTAL (ETB)';
  totLbl.font = { name: 'Calibri', size: 11, bold: true, color: { argb: WHITE } };
  totLbl.alignment = { vertical: 'middle', horizontal: 'right' };
  for (let c = 1; c <= 5; c++) {
    ws1.getCell(totRowIdx, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    ws1.getCell(totRowIdx, c).border = totalBorder;
  }
  const totVal = ws1.getCell(totRowIdx, 6);
  totVal.value = { formula: `=SUM(F5:F${lastItemRow})` };
  totVal.font = { name: 'Calibri', size: 11, bold: true, color: { argb: WHITE } };
  totVal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  totVal.alignment = { vertical: 'middle', horizontal: 'right' };
  totVal.numFmt = '#,##0 "ETB"';
  totVal.border = totalBorder;
  ws1.getRow(totRowIdx).height = 28;

  ws1.columns = [
    { width: 6 },
    { width: 40 },
    { width: 15 },
    { width: 16 },
    { width: 15 },
    { width: 19 },
  ];

  // --- Sheet 2: Packages Breakdown ---
  const ws2 = wb.addWorksheet('Packages Breakdown');
  const colSpan2 = 3 + pricingModel.packages.length;
  addBanner(
    ws2,
    colSpan2,
    'ROHA Dev — Packages Matrix (Auto-Synced)',
    `All package totals equal the exact sum of their included items. Exported ${exportedAt}.`
  );
  ws2.getRow(3).height = 10;

  const h2 = ws2.getRow(4);
  h2.values = ['#', 'Item (EN)', 'Unit Price (ETB)', ...pricingModel.packages.map((p) => p.nameEn)];
  h2.height = 30;
  h2.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = thinBorder;
  });

  pricingModel.items.forEach((item, idx) => {
    const r = 5 + idx;
    const row = ws2.getRow(r);
    row.height = 22;
    const pkgCells = pricingModel.packages.map((pkg) => {
      if (!pkg.itemIds.includes(item.id)) return 0;
      if (item.isPerUnit) return { formula: `=C${r}*${Math.max(0, Number(pkg.qrStandQty) || 0)}` };
      return { formula: `=C${r}` };
    });
    row.values = [item.num, item.nameEn, { formula: `='Custom Calculator'!D${r}` }, ...pkgCells];
    const bg = idx % 2 === 0 ? WHITE : SLATE_BG;

    row.eachCell((cell, col) => {
      cell.border = thinBorder;
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.font = { name: 'Calibri', size: 10 };
      if (col === 1) cell.alignment = { vertical: 'middle', horizontal: 'center' };
      else if (col === 2) cell.alignment = { vertical: 'middle', horizontal: 'left' };
      else {
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        cell.numFmt = '#,##0;-#,##0;"—"';
      }
    });
  });

  const pTotRow = 5 + pricingModel.items.length;
  ws2.mergeCells(pTotRow, 1, pTotRow, 3);
  const pTotLbl = ws2.getCell(pTotRow, 1);
  pTotLbl.value = 'EXACT PACKAGE TOTAL (ETB)';
  pTotLbl.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: WHITE } };
  pTotLbl.alignment = { vertical: 'middle', horizontal: 'right' };
  for (let c = 1; c <= 3; c++) {
    ws2.getCell(pTotRow, c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    ws2.getCell(pTotRow, c).border = totalBorder;
  }
  pricingModel.packages.forEach((pkg, pIdx) => {
    const col = 4 + pIdx;
    const colLetter = ws2.getColumn(col).letter;
    const cell = ws2.getCell(pTotRow, col);
    cell.value = { formula: `=SUM(${colLetter}5:${colLetter}${pTotRow - 1})` };
    cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    cell.alignment = { vertical: 'middle', horizontal: 'right' };
    cell.numFmt = '#,##0 "ETB"';
    cell.border = totalBorder;
    // Set cached-like metadata row below
    const metaCell = ws2.getCell(pTotRow + 1, col);
    metaCell.value = `Live: ${calculatePackageTotal(pricingModel, pkg).toLocaleString('en-US')} ETB (${pkg.turnaroundEn})`;
    metaCell.font = { name: 'Calibri', size: 9, italic: true, color: { argb: 'FF475569' } };
    metaCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: CYAN_LIGHT } };
    metaCell.alignment = { vertical: 'middle', horizontal: 'center' };
    metaCell.border = thinBorder;
  });
  ws2.getRow(pTotRow).height = 26;
  ws2.getRow(pTotRow + 1).height = 20;

  ws2.columns = [
    { width: 6 },
    { width: 38 },
    { width: 16 },
    ...pricingModel.packages.map(() => ({ width: 22 })),
  ];

  // --- Sheet 3: Price Change Log ---
  const ws3 = wb.addWorksheet('Price Change Log');
  addBanner(ws3, 5, 'ROHA Dev — Price Change Audit Log', 'Recent updates made via the private Telegram admin bot.');
  ws3.getRow(3).height = 10;

  const h3 = ws3.getRow(4);
  h3.values = ['Timestamp (UTC)', 'Updated By', 'Action', 'Target', 'Old → New'];
  h3.height = 25;
  h3.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = thinBorder;
  });

  const hist = pricingModel.history || [];
  if (hist.length === 0) {
    ws3.mergeCells(5, 1, 5, 5);
    const empty = ws3.getCell(5, 1);
    empty.value = 'No price changes recorded yet.';
    empty.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } };
    empty.alignment = { vertical: 'middle', horizontal: 'center' };
    empty.border = thinBorder;
  } else {
    hist.forEach((h, i) => {
      const r = 5 + i;
      const row = ws3.getRow(r);
      row.values = [
        (h.at || '').replace('T', ' ').slice(0, 16),
        h.actorName || 'Admin',
        h.action || 'update',
        h.targetLabel || h.targetId || '',
        `${h.oldValue} → ${h.newValue}`,
      ];
      row.eachCell((cell) => {
        cell.border = thinBorder;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 === 0 ? WHITE : SLATE_BG } };
        cell.font = { name: 'Calibri', size: 9.5 };
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      });
    });
  }
  ws3.columns = [{ width: 20 }, { width: 18 }, { width: 16 }, { width: 38 }, { width: 22 }];

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
