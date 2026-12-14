export function toCsv(rows: Array<Array<string | number | null | undefined>>): string {
  return rows
    .map((row) => row
      .map((cell) => {
        const original = cell === null || cell === undefined ? "" : String(cell);
        const text = typeof cell === "string" && /^(?:\s*[=+@-]|[\t\r\n])/.test(original) ? `'${original}` : original;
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
