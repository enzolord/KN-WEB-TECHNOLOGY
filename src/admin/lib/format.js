// Petits utilitaires de l'admin : dates, nombres, CSV, détection de tables manquantes.

const rtf = typeof Intl !== 'undefined' && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat('fr', { numeric: 'auto' }) : null;

export function timeAgo(value) {
  if (!value) return '';
  const diff = (new Date(value).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, sec] of units) {
    if (abs >= sec) return rtf ? rtf.format(Math.round(diff / sec), unit) : new Date(value).toLocaleDateString('fr-FR');
  }
  return "à l'instant";
}

export function formatDate(value, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('fr-FR', opts);
}

export function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export const nf = (n) => new Intl.NumberFormat('fr-FR').format(n || 0);

export function pct(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 1000) / 10;
}

/** Variation en % entre deux périodes ; null si pas de base de comparaison. */
export function trend(current, previous) {
  if (!previous) return current ? null : 0;
  return Math.round(((current - previous) / previous) * 100);
}

export function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function daysAgo(n) {
  const d = startOfDay();
  d.setDate(d.getDate() - n);
  return d;
}

/** Regroupe des lignes par jour sur les `days` derniers jours → [{ date, label, value }]. */
export function bucketByDay(rows, days, field = 'created_at', valueOf = () => 1) {
  const start = daysAgo(days - 1);
  const buckets = Array.from({ length: days }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return { date: d, key: d.toDateString(), value: 0 };
  });
  const index = new Map(buckets.map((b, i) => [b.key, i]));
  rows.forEach((r) => {
    const k = new Date(r[field]).toDateString();
    if (index.has(k)) buckets[index.get(k)].value += valueOf(r);
  });
  return buckets.map((b) => ({ ...b, label: b.date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) }));
}

/** Compte les occurrences d'une clé → [{ label, value }] trié. */
export function countBy(rows, keyOf, limit = 8) {
  const m = new Map();
  rows.forEach((r) => {
    const k = keyOf(r);
    if (k == null || k === '') return;
    m.set(k, (m.get(k) || 0) + 1);
  });
  return [...m.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

export function isMissingTable(error) {
  if (!error) return false;
  const msg = `${error.code || ''} ${error.message || ''}`;
  return /42P01|PGRST205|42703|does not exist|schema cache|Could not find/i.test(msg);
}

function csvCell(v) {
  if (v == null) return '';
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(rows, columns) {
  const head = columns.map((c) => csvCell(c.label)).join(';');
  const body = rows.map((r) => columns.map((c) => csvCell(typeof c.value === 'function' ? c.value(r) : r[c.key])).join(';'));
  return '﻿' + [head, ...body].join('\n');
}

export function downloadFile(name, content, type = 'text/csv;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

const COUNTRY_NAMES = typeof Intl !== 'undefined' && Intl.DisplayNames ? new Intl.DisplayNames(['fr'], { type: 'region' }) : null;
export function countryName(code) {
  if (!code) return 'Inconnu';
  try {
    return COUNTRY_NAMES ? COUNTRY_NAMES.of(code) : code;
  } catch {
    return code;
  }
}
export function countryFlag(code) {
  if (!code || code.length !== 2) return '🌐';
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)));
}
