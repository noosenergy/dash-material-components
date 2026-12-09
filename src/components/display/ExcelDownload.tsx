import {useEffect} from 'react';
import {DashComponentProps} from 'props';
import excelWriter from '../../utils/LazyLoader/ExcelWriter';

export type SheetData = {
  /** Sheet tab name (31 characters at most, characters forbidden by Excel are removed) */
  name: string;
  /** Text displayed above the table */
  header: string;
  /** Table content, as pandas `df.to_dict(orient="split", index=False)` */
  table: {columns: string[]; data: (string | number | boolean | null)[][]};
  /** Optional note displayed below the table */
  footer?: string;
  /** Optional 0-based indices of the rows to emphasise */
  highlight?: number[];
  /** Optional Excel number format for each row (`null` for the default: integers `#,##0`, decimals `#,##0.0`) */
  formats?: (string | null)[];
};

export type ExcelData = {
  /** File name, without the `.xlsx` extension */
  filename: string;
  /** Optional title displayed after the logo in every sheet's banner */
  title?: string;
  /** One styled sheet per table */
  sheets: SheetData[];
};

type Props = {
  /** Workbook to download: each new value generates and downloads an .xlsx file in the browser */
  data?: ExcelData | null;
} & DashComponentProps;

/**
 * ExcelDownload component
 *
 * Counterpart of `dcc.Download` for styled Excel files: the .xlsx file is built in the
 * browser, with ExcelJS loaded only when the first `data` is received.
 */
const ExcelDownload = ({data}: Props) => {
  useEffect(() => {
    if (!data) return;
    excelWriter()
      .then(({writeWorkbook}) => writeWorkbook(data))
      .then((blob) => {
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.href = url;
        link.download = `${data.filename}.xlsx`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url));
      })
      .catch((error) => console.error('ExcelDownload: could not generate the file', error));
  }, [data]);

  return null;
};

export default ExcelDownload;
