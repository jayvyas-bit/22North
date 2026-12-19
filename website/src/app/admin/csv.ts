// One CSV cell. A cell that starts with = + - or @ is read as a formula by Excel and Sheets, so it gets a leading apostrophe.
export const csvCell = (c: unknown) => {
  let v = String(c ?? "");
  if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
  return `"${v.replace(/"/g, '""')}"`;
};
