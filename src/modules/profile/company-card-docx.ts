import 'server-only';

import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';

import { companyCardRows, type CompanyCardDetails } from './company-card';

const borders = {
  top: { style: BorderStyle.SINGLE, size: 4, color: 'A3A3A3' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'A3A3A3' },
  left: { style: BorderStyle.SINGLE, size: 4, color: 'A3A3A3' },
  right: { style: BorderStyle.SINGLE, size: 4, color: 'A3A3A3' },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'A3A3A3' },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'A3A3A3' },
};

function displayValue(label: string, value: string) {
  if (label !== 'Дата регистрации' || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return value;
  const [year, month, day] = value.split('-');
  return `${day}.${month}.${year}`;
}

export async function buildCompanyCardDocx(details: CompanyCardDetails): Promise<Uint8Array> {
  const rows = companyCardRows(details);
  const document = new Document({
    styles: {
      default: {
        document: { run: { font: 'Arial', size: 22 } },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: { top: 900, right: 900, bottom: 900, left: 900 },
          },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 420 },
            children: [new TextRun({ text: 'КАРТОЧКА ПРЕДПРИЯТИЯ', bold: true, size: 28 })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders,
            rows: rows.map(
              ({ label, value }) =>
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 40, type: WidthType.PERCENTAGE },
                      margins: { top: 100, right: 120, bottom: 100, left: 120 },
                      children: [
                        new Paragraph({ children: [new TextRun({ text: label, bold: true })] }),
                      ],
                    }),
                    new TableCell({
                      width: { size: 60, type: WidthType.PERCENTAGE },
                      margins: { top: 100, right: 120, bottom: 100, left: 120 },
                      children: [
                        new Paragraph({
                          children: [new TextRun(displayValue(label, value))],
                        }),
                      ],
                    }),
                  ],
                }),
            ),
          }),
          new Paragraph({ spacing: { before: 900 }, children: [] }),
          new Paragraph({
            children: [
              new TextRun('Индивидуальный предприниматель '),
              new TextRun('____________________ / ____________________ /'),
            ],
          }),
        ],
      },
    ],
  });

  return new Uint8Array(await Packer.toBuffer(document));
}
