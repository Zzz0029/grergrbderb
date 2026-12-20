/*
 * Pure HTML builders for the content that comes from data.ts.
 * They run at build time (vite.config.ts) so the text is already in index.html
 * for search engines, and nothing has to be rendered in the browser.
 */
import type { Achievement, Profile } from "./data";
import { arrowIcon, escape, mailIcon } from "./util";

const years = (p: Profile) => p.recognition.map((r) => r.year).filter((y): y is number => y !== undefined);

export const focusList = (p: Profile) =>
  p.focus.map((f) => `<li><b>${escape(f.title)}</b><span>${escape(f.detail)}</span></li>`).join("");

export function stats(p: Profile) {
  const ys = years(p);
  const latest = Math.max(...ys);
  return [
    { label: "Organisasi", value: p.recognition.length, count: true },
    { label: `Tercatat di ${latest}`, value: ys.filter((y) => y === latest).length, count: true },
    { label: "Pertama tercatat", value: Math.min(...ys), count: false },
  ]
    .map((s) => `<div class="stat"><span>${escape(s.label)}</span><b${s.count ? ` data-count="${s.value}"` : ""}>${s.value}</b></div>`)
    .join("");
}

export const recognitionRows = (p: Profile) =>
  p.recognition
    .map(
      (r) => `<tr>
          <td class="org">${escape(r.org)}</td>
          <td>${escape(r.kind)}</td>
          <td class="num">${r.year ?? "—"}</td>
          <td><a class="wu" href="${r.url}" target="_blank" rel="noopener" aria-label="Lihat hall of fame ${escape(r.org)}">Lihat ${arrowIcon}</a></td>
        </tr>`,
    )
    .join("");

export const achievementRows = (items: Achievement[]) =>
  items
    .map(
      (a) => `<li class="${a.top ? "top" : ""}">
          <div><b>${a.top ? '<span class="cell"></span>' : ""}${escape(a.title)}</b><span>${escape(a.detail)}</span></div>
          <time class="num" datetime="${a.year}">${a.year}</time>
        </li>`,
    )
    .join("");

export function handles(p: Profile) {
  const list = [...p.handles];
  if (p.email) list.unshift({ name: "Email", handle: p.email, url: `mailto:${p.email}` });
  return list
    .map(
      (h) =>
        `<li><a href="${h.url}" target="_blank" rel="noopener me"><span>${escape(h.name)}</span><span>${escape(h.handle)} ${arrowIcon}</span></a></li>`,
    )
    .join("");
}

export function primaryContact(p: Profile) {
  if (p.email) return `<a class="btn btn-primary" id="primary-contact" href="mailto:${p.email}">${mailIcon} Kirim email</a>`;
  const h = p.handles[0];
  return `<a class="btn btn-primary" id="primary-contact" href="${h.url}" target="_blank" rel="noopener me">Kirim pesan di ${escape(h.name)} ${arrowIcon}</a>`;
}

/** Every placeholder in index.html and the HTML that replaces it */
export const blocks = (p: Profile): Record<string, string> => ({
  focus: focusList(p),
  stats: stats(p),
  recognition: recognitionRows(p),
  competitions: achievementRows(p.competitions),
  certifications: achievementRows(p.certifications),
  handles: handles(p),
  contact: primaryContact(p),
  hofCount: String(p.recognition.length),
});
