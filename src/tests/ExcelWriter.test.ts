/** @jest-environment node */
import {Workbook} from 'exceljs';
import {writeWorkbook} from '../fragments/ExcelWriter';
import {ExcelData} from '../components/display/ExcelDownload';
import {C} from '../utils/theme';

const readBlob = async (blob: Blob) => new Workbook().xlsx.load(await blob.arrayBuffer());

const data: ExcelData = {
  filename: 'report',
  title: 'Project report',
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
    expect(ws.getRow(4).height).toBe(26);
    expect(ws.getCell('B4').alignment.vertical).toBe('middle');
    expect(ws.getCell('B5').value).toBeNull();
    expect(ws.getCell('B6').value).toBe('Item');
    expect(ws.getCell('E10').value).toBe(900.25);
    expect(ws.getCell('B12').value).toBe('Source: simulation');
    expect(ws.getCell('A1').fill).toMatchObject({fgColor: {argb: 'FF' + C.gold.slice(1)}});
    expect(ws.views[0]).toMatchObject({
      showGridLines: false,
      state: 'frozen',
      xSplit: 2,
      ySplit: 6
    });
  });

  it('adds the title after the logo, including on narrow sheets', () => {
    workbook.worksheets.forEach((ws) => {
      expect(ws.getCell('B1').value).toBe(data.title);
      expect(ws.getCell('E2').master.address).toBe('B1');
      expect(ws.getCell('B1').alignment).toMatchObject({
        vertical: 'middle',
        horizontal: 'left',
        indent: 1
      });
      expect(ws.getCell('B1').font.color).toEqual({argb: 'FF' + C.gold.slice(1)});
      expect(ws.getCell('B1').fill).toMatchObject({fgColor: {argb: 'FF' + C.ink.slice(1)}});
      expect(ws.getCell('A2').master.address).toBe('A1');
      expect(ws.getColumn(1).width).toBe(13);
      const {tl} = ws.getImages()[0].range;
      expect(tl.nativeCol).toBe(0);
      expect(tl.nativeRow).toBe(0);
      expect(tl.nativeColOff / 9525).toBeCloseTo((96 - 72) / 2);
      expect(tl.nativeRowOff / 9525).toBeCloseTo((48 - 36) / 2);
      expect(ws.getImages()[0].range).toMatchObject({ext: {width: 72, height: 36}});
      for (const row of [1, 2]) {
        expect(ws.getRow(row).height).toBe(18);
        expect(ws.getCell(row, 1).fill).toMatchObject({
          fgColor: {argb: 'FF' + C.gold.slice(1)}
        });
      }
    });
  });

  it('still generates a workbook without a banner title', async () => {
    const untitled = await readBlob(await writeWorkbook({...data, title: undefined}));
    expect(untitled.getWorksheet('Summary').getCell('C1').value).toBeNull();
    expect(untitled.getWorksheet('Summary').getCell('B6').value).toBe('Item');
  });

  it('styles the header, the alternate rows and the highlighted rows', () => {
    const ws = workbook.getWorksheet('Summary');
    const fill = (address: string) =>
      (ws.getCell(address).fill as {fgColor: {argb: string}}).fgColor.argb;
    expect(fill('B6')).toBe('FF' + C.ink.slice(1));
    expect(ws.getCell('B6').font).toMatchObject({
      name: 'Helvetica',
      bold: true,
      color: {argb: 'FFFFFFFF'}
    });
    expect(ws.getCell('B7').fill).toMatchObject({pattern: 'none'});
    expect(fill('B8')).toBe('FF' + C.bgSurfaceWarm.slice(1));
    expect(fill('C10')).toBe('FF' + C.gold.slice(1));
    expect(ws.getCell('C10').font).toMatchObject({name: 'Helvetica', bold: true});
    expect(ws.getCell('C10').border.top).toMatchObject({style: 'thin'});
  });

  it('aligns table headers and data left in the first column and right in the others', () => {
    workbook.worksheets.forEach((ws, i) => {
      const {table} = data.sheets[i];
      for (let row = 6; row <= 6 + table.data.length; row++) {
        table.columns.forEach((_, col) => {
          expect(ws.getCell(row, 2 + col).alignment.horizontal).toBe(col === 0 ? 'left' : 'right');
        });
      }
    });
  });

  it('formats the numbers: row format first, then integer or decimal default', () => {
    const ws = workbook.getWorksheet('Summary');
    expect(ws.getCell('D7').numFmt).toBe('#,##0.0;[Red]-#,##0.0');
    expect(ws.getCell('D8').numFmt).toBe('0');
    expect(ws.getCell('D9').numFmt).toBe('0.00');
    expect(ws.getCell('D10').numFmt).toBe('#,##0.0;[Red]-#,##0.0');
    expect(ws.getCell('B7').numFmt).toBeUndefined();
  });
});
