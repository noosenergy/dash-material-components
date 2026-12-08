/** @jest-environment node */
import {Workbook} from 'exceljs';
import {writeWorkbook} from '../fragments/ExcelWriter';
import {ExcelData} from '../components/display/ExcelDownload';
import {C} from '../utils/theme';

const readBlob = async (blob: Blob) => new Workbook().xlsx.load(await blob.arrayBuffer());

const data: ExcelData = {
  filename: 'report',
  sheets: [
    {
      name: 'Summary',
      header: 'Project - Summary',
      table: {
        columns: ['Item', 'Unit', '2026', '2027'],
        data: [
          ['Revenue', 'k€', 1234.5, -20.25],
          ['Duration', 'days', 12, 30],
          ['Cycles', 'cycles/day', 0.5, null],
          ['Net', 'k€', 1000.5, 900.25]
        ]
      },
      footer: 'Source: simulation',
      highlight: [3],
      formats: [null, '0', '0.00', null]
    },
    {
      name: 'Inputs: [a]/b*c?\\' + 'x'.repeat(40),
      header: 'Inputs',
      table: {columns: ['A'], data: [['x']]}
    }
  ]
};

describe('writeWorkbook', () => {
  let workbook: Workbook;

  beforeAll(async () => {
    workbook = await readBlob(await writeWorkbook(data));
  });

  it('writes one sheet per table, with clean names and a logo', () => {
    expect(workbook.worksheets.map((ws) => ws.name)).toEqual([
      'Summary',
      'Inputs abc' + 'x'.repeat(21)
    ]);
    workbook.worksheets.forEach((ws) => expect(ws.getImages()).toHaveLength(1));
  });

  it('lays out the banner, header, table and footer', () => {
    const ws = workbook.getWorksheet('Summary');
    expect(ws.getCell('B4').value).toBe('Project - Summary');
    expect(ws.getCell('B5').value).toBe('Item');
    expect(ws.getCell('E9').value).toBe(900.25);
    expect(ws.getCell('B11').value).toBe('Source: simulation');
    expect(ws.getCell('A1').fill).toMatchObject({fgColor: {argb: 'FF' + C.ink.slice(1)}});
    expect(ws.views[0]).toMatchObject({
      showGridLines: false,
      state: 'frozen',
      xSplit: 2,
      ySplit: 5
    });
  });

  it('styles the header, the alternate rows and the highlighted rows', () => {
    const ws = workbook.getWorksheet('Summary');
    const fill = (address: string) =>
      (ws.getCell(address).fill as {fgColor: {argb: string}}).fgColor.argb;
    expect(fill('B5')).toBe('FF' + C.ink.slice(1));
    expect(ws.getCell('B5').font).toMatchObject({
      name: 'Helvetica',
      bold: true,
      color: {argb: 'FFFFFFFF'}
    });
    expect(ws.getCell('B6').fill).toMatchObject({pattern: 'none'});
    expect(fill('B7')).toBe('FF' + C.bgSurfaceWarm.slice(1));
    expect(fill('C9')).toBe('FF' + C.gold.slice(1));
    expect(ws.getCell('C9').font).toMatchObject({name: 'Helvetica', bold: true});
    expect(ws.getCell('C9').border.top).toMatchObject({style: 'thin'});
  });

  it('formats the numbers: row format first, then integer or decimal default', () => {
    const ws = workbook.getWorksheet('Summary');
    expect(ws.getCell('D6').numFmt).toBe('#,##0.0;[Red]-#,##0.0');
    expect(ws.getCell('D7').numFmt).toBe('0');
    expect(ws.getCell('D8').numFmt).toBe('0.00');
    expect(ws.getCell('D9').numFmt).toBe('#,##0.0;[Red]-#,##0.0');
    expect(ws.getCell('B6').numFmt).toBeUndefined();
  });
});
