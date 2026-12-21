import { Workbook, type Fill } from 'exceljs';
import { type buildReport, sectionNames } from './tournament-report';
import { leagueMark } from './league-mark';

const ink = 'FF172220';
const accent = 'FFD6FF3F';
const fill = (argb: string): Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb },
});
const formattedDate = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  dateStyle: 'short',
  timeStyle: 'short',
});

// Assign untrusted names and captions as literal strings, never as formulas or hyperlinks.
function text(value: string) {
  return value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').slice(0, 32767);
}

export async function writeWorkbook(report: ReturnType<typeof buildReport>) {
  const book = new Workbook();
  book.creator = 'Дворовая лига';
  const date = formattedDate.format(new Date());
  const logo = book.addImage({ base64: leagueMark, extension: 'png' });
  const { summary } = report;
  for (const { key, columns, rows, note } of report.sheets) {
    const sheet = book.addWorksheet(sectionNames[key], {
      views: [{ state: 'frozen', ySplit: 4, showGridLines: false }],
      properties: {
        tabColor: { argb: key === 'summary' ? accent : 'FF305B44' },
      },
      pageSetup: {
        orientation: columns.length > 6 ? 'landscape' : 'portrait',
        paperSize: 9,
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        printTitlesRow: '1:4',
      },
      headerFooter: { oddFooter: '&LДворовая лига&RСтраница &P из &N' },
    });
    const widths = columns.map((title, i) => {
      if (key === 'summary') return i === 0 ? 36 : 62;
      let max = title.length;
      for (const row of rows) {
        const value = row[i];
        if (value instanceof Date) max = Math.max(max, 11);
        else if (typeof value === 'string')
          max = Math.max(max, ...value.split('\n').map((s) => s.length));
      }
      return Math.min(
        42,
        Math.max(i === 0 ? 16 : 9, Math.ceil(max * 1.12) + 5),
      );
    });
    widths.forEach((width, i) => (sheet.getColumn(i + 1).width = width));
    const banner = (
      row: number,
      start: number,
      value: string,
      size: number,
      bg: string,
      color: string,
    ) => {
      if (start < columns.length)
        sheet.mergeCells(row, start, row, columns.length);
      const cell = sheet.getCell(row, start);
      cell.value = text(value);
      cell.fill = fill(bg);
      cell.font = {
        name: 'Calibri',
        bold: row === 1,
        size,
        color: { argb: color },
      };
      cell.alignment = {
        horizontal: 'left',
        vertical: 'middle',
        indent: 1,
        wrapText: true,
      };
      sheet.getRow(row).height = Math.max(
        row === 1 ? 42 : 25,
        Math.ceil(
          value.length /
            ((widths.slice(start - 1).reduce((a, b) => a + b, 0) * 10) / size -
              2),
        ) *
          (size + 4) +
          8,
      );
    };
    sheet.getCell('A1').fill = fill(ink);
    sheet.addImage(logo, {
      tl: { col: 0.1, row: 0.17 },
      ext: { width: 78, height: 36 },
    });
    banner(
      1,
      2,
      sectionNames[key] + '   /   ' + summary.name,
      16,
      ink,
      'FFFFFFFF',
    );
    banner(
      2,
      1,
      [
        summary.finished ? 'Итоговый отчёт' : 'Промежуточный отчёт',
        summary.season,
        'Выгружено ' + date + ' МСК',
      ].join('   ·   '),
      11,
      'FF30463D',
      'FFFFFFFF',
    );
    banner(
      3,
      1,
      note ??
        'Дворовая лига   /   ' +
          summary.competition +
          '   /   ' +
          summary.community,
      10,
      'FFEBF2EB',
      ink,
    );
    const head = sheet.getRow(4);
    head.values = columns;
    head.height = 28;
    head.eachCell((cell) => {
      cell.fill = fill(accent);
      cell.font = { bold: true, size: 11, color: { argb: ink } };
      cell.alignment = { vertical: 'middle', indent: 1, wrapText: true };
    });
    const place = columns.indexOf('Место');
    for (const [index, values] of rows.entries()) {
      const row = sheet.addRow(
        values.map((v) => (typeof v === 'string' ? text(v) : (v ?? null))),
      );
      let lines = 1;
      row.eachCell({ includeEmpty: true }, (cell, col) => {
        const v = cell.value;
        if (typeof v === 'string') {
          const length = Math.max(1, widths[col - 1] - 4);
          lines = Math.max(
            lines,
            v
              .split('\n')
              .reduce(
                (n, s) => n + Math.max(1, Math.ceil(s.length / length)),
                0,
              ),
          );
        }
        const medal =
          col === place + 1 && typeof v === 'number' && v >= 1 && v <= 3;
        cell.fill = fill(
          medal
            ? ['FFFFE599', 'FFE1E7EC', 'FFF4C7A1'][Number(v) - 1]
            : index % 2
              ? 'FFF0F5F1'
              : 'FFFFFFFF',
        );
        cell.font = {
          name: 'Calibri',
          size: 11,
          bold:
            medal || columns[col - 1] === 'Очки' || columns[col - 1] === 'OVR',
          color: { argb: ink },
        };
        cell.alignment = {
          horizontal: typeof v === 'number' ? 'center' : 'left',
          indent: typeof v === 'number' ? 0 : 1,
          vertical: 'middle',
          wrapText: true,
        };
        if (v instanceof Date) cell.numFmt = 'dd.mm.yyyy';
      });
      row.height = Math.min(405, lines * 16 + 8);
    }
    if (rows.length) {
      sheet.autoFilter = {
        from: { row: 4, column: 1 },
        to: { row: rows.length + 4, column: columns.length },
      };
    } else {
      banner(5, 1, 'Нет данных по этому разделу', 11, 'FFF0F5F1', ink);
    }
  }
  return Buffer.from(await book.xlsx.writeBuffer());
}
