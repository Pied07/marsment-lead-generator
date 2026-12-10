import ExcelJS from "exceljs";

type ExportColumn = { header: string; key: string; width: number; numFmt?: string };

export function buildXlsxWorkbook(sheetName: string, columns: ExportColumn[], rows: Record<string, ExcelJS.CellValue>[]) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "MarsMent Lead Generator";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(sheetName);
  sheet.columns = columns;
  sheet.addRows(rows);
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(rows.length + 1, 1), column: columns.length },
  };

  const header = sheet.getRow(1);
  header.height = 26;
  header.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF172033" } };
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.alignment = { vertical: "middle", horizontal: "left" };
  });
  for (let row = 2; row <= rows.length + 1; row++) {
    sheet.getRow(row).height = 22;
    if (row % 2 === 1) {
      sheet.getRow(row).eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF3F6FA" } };
      });
    }
    sheet.getRow(row).eachCell((cell) => { cell.alignment = { vertical: "top", wrapText: true }; });
  }
  return workbook;
}
