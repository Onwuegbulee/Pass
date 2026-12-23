export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][],
) {
  const escape = (val: string | number | boolean | null | undefined) => {
    const str = val == null ? '' : String(val)
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }

  const lines = [
    headers.map(escape).join(','),
    ...rows.map((row) => row.map(escape).join(',')),
  ]
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function downloadJsonSummary(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.json') ? filename : `${filename}.json`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function triggerPrintableReport(title: string, subtitle: string, headers: string[], rows: (string | number)[][]) {
  const win = window.open('', '_blank', 'noopener,noreferrer,width=960,height=720')
  if (!win) return false

  const escapeHtml = (s: string | number) =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} · PASS Operations</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; color: #191c21; background: #fff; margin: 32px; }
    .brand { display: inline-block; background: #C8F53C; color: #14171C; font-weight: 800; padding: 4px 10px; border-radius: 6px; font-size: 12px; letter-spacing: 0.08em; }
    h1 { margin: 12px 0 4px; font-size: 22px; }
    p { margin: 0 0 20px; color: #5a606b; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border-bottom: 1px solid #e4e2da; padding: 8px 10px; text-align: left; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #5a606b; }
  </style>
</head>
<body>
  <span class="brand">PASS OPERATIONS</span>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(subtitle)}</p>
  <table>
    <thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`
  win.document.write(html)
  win.document.close()
  return true
}
