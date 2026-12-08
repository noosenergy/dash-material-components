import React from 'react';
import {render, waitFor} from '@testing-library/react';
import '@testing-library/jest-dom';
import ExcelDownload, {ExcelData} from '../components/display/ExcelDownload';
import excelWriter from '../utils/LazyLoader/ExcelWriter';

jest.mock('../utils/LazyLoader/ExcelWriter', () => ({__esModule: true, default: jest.fn()}));

const data: ExcelData = {filename: 'report', sheets: []};
const blob = new Blob(['xlsx']);
const writeWorkbook = jest.fn();

describe('ExcelDownload', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    writeWorkbook.mockResolvedValue(blob);
    (excelWriter as jest.Mock).mockResolvedValue({writeWorkbook});
    URL.createObjectURL = jest.fn(() => 'blob:report');
    URL.revokeObjectURL = jest.fn();
  });

  afterEach(() => jest.restoreAllMocks());

  it('does not load the writer while there is no data', () => {
    const {container, rerender} = render(<ExcelDownload setProps={undefined} />);
    rerender(<ExcelDownload data={null} setProps={undefined} />);

    expect(container).toBeEmptyDOMElement();
    expect(excelWriter).not.toHaveBeenCalled();
  });

  it('downloads the generated file when data is received', async () => {
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toBe('report.xlsx');
      });
    render(<ExcelDownload data={data} setProps={undefined} />);

    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(writeWorkbook).toHaveBeenCalledWith(data);
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:report');
  });

  it('logs an error when the file cannot be generated', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    writeWorkbook.mockRejectedValueOnce(new Error('boom'));
    render(<ExcelDownload data={data} setProps={undefined} />);

    await waitFor(() => expect(error).toHaveBeenCalledTimes(1));
  });
});
