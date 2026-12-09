export function toCsv(rows: Array<Array<string | number | null | undefined>>): string {
  return rows
    .map((row) => row
      .map((cell) => {
        const text = cell === null || cell === undefined ? "" : String(cell);
        return `"${text.replace(/"/g, '""')}"`;
      })
      .join(","))
    .join("\r\n");
}

export function csvHeaders(filename: string) {
  return {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
  };
}
