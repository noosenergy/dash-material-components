import {Workbook} from 'exceljs';
import type {Cell, Fill, Worksheet} from 'exceljs';
import type {ExcelData, SheetData} from '../components/display/ExcelDownload';
import {C} from '../utils/theme';
import logo from '../assets/logo.png';

// Sheet layout: a 2-row banner, the header on row 4, the table from B5 (column A is a margin)
const FONT = 'Helvetica';
const BANNER_ROWS = 2;
const HEADER_ROW = 4;
const TABLE_ROW = 5;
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

/** Write `values` from column B of the given row, and return the cells for styling. */
const putRow = (ws: Worksheet, row: number, values: SheetData['table']['data'][number]): Cell[] =>
  values.map((value, i) => {
    const cell = ws.getCell(row, FIRST_COL + i);
    cell.value = value;
    return cell;
  });

const addBanner = (ws: Worksheet, lastCol: number, logoId: number) => {
  for (let row = 1; row <= BANNER_ROWS; row++) {
    for (let col = 1; col <= lastCol; col++) ws.getCell(row, col).fill = solid(C.ink);
  }
  ws.addImage(logoId, {tl: {col: FIRST_COL - 1, row: 0.1}, ext: {width: 72, height: 36}});
};

const addHeader = (ws: Worksheet, text: string) => {
  const cell = ws.getCell(HEADER_ROW, FIRST_COL);
  cell.value = text;
  cell.font = {name: FONT, size: 14, bold: true};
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

const addSheet = (workbook: Workbook, sheet: SheetData, logoId: number) => {
  const ws = workbook.addWorksheet(sheetName(sheet.name), {
    views: [{showGridLines: false, state: 'frozen', xSplit: FIRST_COL, ySplit: TABLE_ROW}]
  });
  const lastCol = FIRST_COL + sheet.table.columns.length - 1;
  ws.getColumn(1).width = 2;
  ws.getColumn(FIRST_COL).width = 26;
  for (let col = FIRST_COL + 1; col <= lastCol; col++) ws.getColumn(col).width = 12;

  addBanner(ws, lastCol, logoId);
  addHeader(ws, sheet.header);
  addTable(ws, sheet);
  if (sheet.footer) addFooter(ws, sheet.footer, TABLE_ROW + sheet.table.data.length + 2);
};

/** Build the styled workbook described by `data`, as an .xlsx Blob. */
export const writeWorkbook = async ({sheets}: ExcelData): Promise<Blob> => {
  const workbook = new Workbook();
  const logoId = workbook.addImage({base64: logo, extension: 'png'});
  sheets.forEach((sheet) => addSheet(workbook, sheet, logoId));
  return new Blob([await workbook.xlsx.writeBuffer()], {type: XLSX_MIME});
};
