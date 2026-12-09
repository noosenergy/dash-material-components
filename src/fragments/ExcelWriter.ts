import {Workbook} from 'exceljs';
import type {Cell, Fill, Worksheet} from 'exceljs';
import type {ExcelData, SheetData} from '../components/display/ExcelDownload';
import {C} from '../utils/theme';
import logo from '../assets/logo.png';

// Sheet layout: logo in A1:A2, banner title from B1, header on row 4, table from B6
const FONT = 'Helvetica';
const BANNER_ROWS = 2;
const HEADER_ROW = 4;
const TABLE_ROW = 6;
const FIRST_COL = 2;
const DECIMAL_FORMAT = '#,##0.0;[Red]-#,##0.0';
const INTEGER_FORMAT = '#,##0';
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const argb = (hex: string) => 'FF' + hex.slice(1);
const solid = (hex: string): Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: {argb: argb(hex)}
});

/** Excel sheet names: 31 characters at most, without `[ ] : * ? / \`. */
const sheetName = (name: string) => name.replace(/[[\]:*?/\\]/g, '').slice(0, 31);

/** Write from column B, aligning the first column left and the others right. */
const putRow = (ws: Worksheet, row: number, values: SheetData['table']['data'][number]): Cell[] =>
  values.map((value, i) => {
    const cell = ws.getCell(row, FIRST_COL + i);
    cell.value = value;
    cell.alignment = {horizontal: i === 0 ? 'left' : 'right'};
    return cell;
  });

const addBanner = (ws: Worksheet, lastCol: number, logoId: number, title?: string) => {
  const bannerLastCol = Math.max(lastCol, 5);
  for (let row = 1; row <= BANNER_ROWS; row++) {
    ws.getRow(row).height = 18;
    for (let col = 1; col <= bannerLastCol; col++)
      ws.getCell(row, col).fill = solid(col === 1 ? C.gold : C.ink);
  }
  ws.mergeCells('A1:A2');
  // Centre the 72x36 px logo in a 96x48 px cell; ExcelJS offsets use 9525 EMUs/px.
  ws.addImage(logoId, {
    tl: {col: (12 * 9525) / (13 * 10000), row: (6 * 9525) / (18 * 10000)},
    ext: {width: 72, height: 36}
  });
  ws.mergeCells(1, FIRST_COL, BANNER_ROWS, bannerLastCol);
  if (title) {
    const cell = ws.getCell(1, FIRST_COL);
    cell.value = title;
    cell.font = {name: FONT, size: 18, bold: true, color: {argb: argb(C.gold)}};
    cell.alignment = {vertical: 'middle', horizontal: 'left', indent: 1};
  }
};

const addHeader = (ws: Worksheet, text: string) => {
  const cell = ws.getCell(HEADER_ROW, FIRST_COL);
  cell.value = text;
  cell.font = {name: FONT, size: 14, bold: true};
  cell.alignment = {vertical: 'middle'};
  ws.getRow(HEADER_ROW).height = 26;
};

const addTable = (ws: Worksheet, {table, highlight = [], formats = []}: SheetData) => {
  putRow(ws, TABLE_ROW, table.columns).forEach((cell) => {
    cell.fill = solid(C.ink);
    cell.font = {name: FONT, bold: true, color: {argb: argb('#FFFFFF')}};
  });
  table.data.forEach((values, i) => {
    const isHighlighted = highlight.includes(i);
    putRow(ws, TABLE_ROW + 1 + i, values).forEach((cell) => {
      cell.font = {name: FONT, bold: isHighlighted};
      if (isHighlighted) {
        cell.fill = solid(C.gold);
        cell.border = {top: {style: 'thin'}};
      } else if (i % 2) {
        cell.fill = solid(C.bgSurfaceWarm);
      }
      if (typeof cell.value === 'number') {
        cell.numFmt =
          formats[i] || (Number.isInteger(cell.value) ? INTEGER_FORMAT : DECIMAL_FORMAT);
      }
    });
  });
};

const addFooter = (ws: Worksheet, text: string, row: number) => {
  const cell = ws.getCell(row, FIRST_COL);
  cell.value = text;
  cell.font = {name: FONT, italic: true, color: {argb: argb(C.textSecondary)}};
};

const addSheet = (workbook: Workbook, sheet: SheetData, logoId: number, title?: string) => {
  const ws = workbook.addWorksheet(sheetName(sheet.name), {
    views: [{showGridLines: false, state: 'frozen', xSplit: FIRST_COL, ySplit: TABLE_ROW}]
  });
  const lastCol = FIRST_COL + sheet.table.columns.length - 1;
  ws.getColumn(1).width = 13;
  ws.getColumn(FIRST_COL).width = 26;
  for (let col = FIRST_COL + 1; col <= lastCol; col++) ws.getColumn(col).width = 12;

  addBanner(ws, lastCol, logoId, title);
  addHeader(ws, sheet.header);
  addTable(ws, sheet);
  if (sheet.footer) addFooter(ws, sheet.footer, TABLE_ROW + sheet.table.data.length + 2);
};

/** Build the styled workbook described by `data`, as an .xlsx Blob. */
export const writeWorkbook = async ({sheets, title}: ExcelData): Promise<Blob> => {
  const workbook = new Workbook();
  const logoId = workbook.addImage({base64: logo, extension: 'png'});
  sheets.forEach((sheet) => addSheet(workbook, sheet, logoId, title));
  return new Blob([await workbook.xlsx.writeBuffer()], {type: XLSX_MIME});
};
