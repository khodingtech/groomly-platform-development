import { mkdir, writeFile } from 'node:fs/promises'

const marks = {
  hair: '<path d="M32 48c-10 0-17-8-17-19 0-9 6-15 14-15 7 0 11 4 14 10 4 8 2 18-2 24M23 21c-3 7-2 14 2 20m11-21c4 5 5 12 2 19"/>',
  beard: '<path d="M16 17c5 4 10 5 16 5s11-1 16-5v13c0 11-7 19-16 21-9-2-16-10-16-21zM22 33c3 2 6 3 10 3s7-1 10-3M26 40h12"/>',
  skin: '<path d="M32 12c-8 10-15 17-15 25a15 15 0 0 0 30 0c0-8-7-15-15-25zM26 39c1 4 4 6 8 6"/>',
  'body-care': '<path d="M23 13h18l3 8v29H20V21zM26 13V9h12v4M20 25h24M25 34h14"/>',
  'smile-care': '<path d="M13 22c5-7 11-10 19-10s14 3 19 10c-2 17-10 29-19 29S15 39 13 22zM22 31c3 4 6 6 10 6s7-2 10-6M27 38l-2 7m12-7 2 7"/>',
  'nail-care': '<path d="M32 11c-7 0-11 6-11 14v10c0 9 4 15 11 15s11-6 11-15V25c0-8-4-14-11-14zM23 31h18M27 22c1-3 3-4 5-4s4 1 5 4"/>',
  scent: '<path d="M25 14h14v8l5 5v23H20V27l5-5zM29 14V9h6v5M20 32h24M27 40h10"/>',
  'style-studio': '<path d="M19 14h26l4 8-17 29-17-29zM19 14l13 8 13-8M15 22h34M32 22v29"/>',
  'style-finder': '<circle cx="29" cy="29" r="15"/><path d="m40 40 10 10M23 31c2-6 10-6 12 0M25 24h.1M35 24h.1"/>',
  routine: '<circle cx="32" cy="32" r="20"/><path d="M32 18v15l10 6M20 13l-5 5m29-5 5 5"/>',
  'groomly-360': '<circle cx="32" cy="32" r="20"/><path d="M32 12v40M12 32h40M18 18l28 28M46 18 18 46"/>',
  budget: '<path d="M17 19h30v30H17zM23 13h30v30M25 35c2 3 5 4 8 4s6-1 8-4M32 25v2m0 14v2"/>',
  market: '<path d="M15 22h34l-3 28H18zM13 22l4-10h30l4 10M25 22a7 7 0 0 1 14 0M24 33h16"/>',
  connect: '<circle cx="22" cy="25" r="8"/><circle cx="42" cy="25" r="8"/><path d="M8 49c1-8 6-13 14-13 5 0 9 2 11 6 2-4 6-6 11-6 8 0 13 5 14 13M30 26h4"/>',
  ai: '<path d="M32 11v8m0 26v8M11 32h8m26 0h8M17 17l6 6m18 18 6 6m0-30-6 6m-18 18-6 6"/><path d="M32 21c2 7 5 10 12 11-7 2-10 5-12 12-2-7-5-10-12-12 7-1 10-4 12-11z"/>',
  academy: '<path d="M12 17c8-3 14-2 20 3 6-5 12-6 20-3v30c-8-3-14-2-20 3-6-5-12-6-20-3zM32 20v30M19 25c4-1 7 0 9 2m17-2c-4-1-7 0-9 2"/>',
  challenges: '<path d="M22 12h20v8h8v10c0 11-7 18-18 18s-18-7-18-18V20h8zM22 20h-8v8c0 6 3 10 9 12m19-20h8v8c0 6-3 10-9 12M28 12V8h8v4M25 33l5 5 10-12"/>',
}
const palette = { light: ['#142A22', '#B5D5C0'], dark: ['#F5F3ED', '#B5D5C0'] }
await mkdir('public/groomly/apps', { recursive: true })
for (const [id, mark] of Object.entries(marks)) {
  for (const [theme, [foreground, accent]] of Object.entries(palette)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" fill="none"><rect x="2" y="2" width="60" height="60" rx="20" fill="${foreground}"/><rect x="2.5" y="2.5" width="59" height="59" rx="19.5" stroke="${accent}" stroke-opacity=".45"/><g stroke="${accent}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${mark}</g></svg>`
    await writeFile(`public/groomly/apps/${id}.${theme}.svg`, svg)
  }
}
