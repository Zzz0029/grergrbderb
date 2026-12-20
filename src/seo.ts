/*
 * Search and share metadata, built from data.ts at build time.
 */
import type { Profile } from "./data";
import { escape } from "./util";

export function headTags(p: Profile): string {
  const { url, title, description } = p.site;
  const image = `${url}/og.jpg`;
  return [
    `<title>${escape(title)}</title>`,
    `<meta name="description" content="${escape(description)}">`,
    `<meta name="author" content="${escape(p.name)}">`,
    `<meta name="robots" content="index, follow, max-image-preview:large">`,
    `<link rel="canonical" href="${url}/">`,
    `<meta name="theme-color" content="#1b2130">`,
    `<meta property="og:type" content="profile">`,
    `<meta property="og:site_name" content="${escape(p.name)}">`,
    `<meta property="og:locale" content="id_ID">`,
    `<meta property="og:title" content="${escape(title)}">`,
    `<meta property="og:description" content="${escape(description)}">`,
    `<meta property="og:url" content="${url}/">`,
    `<meta property="og:image" content="${image}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${escape(p.name)}, ${escape(p.role)}">`,
    `<meta property="profile:first_name" content="Riski">`,
    `<meta property="profile:last_name" content="Permana">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escape(title)}">`,
    `<meta name="twitter:description" content="${escape(description)}">`,
    `<meta name="twitter:image" content="${image}">`,
    `<script type="application/ld+json">${jsonLd(p)}</script>`,
  ].join("\n  ");
}

/** schema.org Person and WebSite, so search engines connect the name to this site and its profiles */
function jsonLd(p: Profile): string {
  const { url } = p.site;
  const person = {
    "@type": "Person",
    "@id": `${url}/#person`,
    name: p.name,
    url: `${url}/`,
    image: `${url}/img/riski-permana.webp`,
    jobTitle: p.role,
    description: p.site.description,
    nationality: { "@type": "Country", name: "Indonesia" },
    memberOf: { "@type": "Organization", name: p.team },
    knowsAbout: ["Bug bounty", "Web application security", "Penetration testing", "Responsible disclosure", ...p.focus.map((f) => f.title)],
    award: [
      ...p.competitions.map((c) => `${c.title} ${c.detail} ${c.year}`),
      ...p.recognition.map((r) => `${r.org} ${r.kind}${r.year ? ` ${r.year}` : ""}`),
    ],
    hasCredential: p.certifications.map((c) => ({
      "@type": "EducationalOccupationalCredential",
      name: c.detail.split(" · ")[0],
      alternateName: c.title,
      credentialCategory: "certification",
      recognizedBy: { "@type": "Organization", name: c.detail.split(" · ")[1] ?? "" },
    })),
    sameAs: p.handles.map((h) => h.url),
  };
  const site = {
    "@type": "WebSite",
    "@id": `${url}/#website`,
    url: `${url}/`,
    name: p.name,
    inLanguage: "id-ID",
    about: { "@id": `${url}/#person` },
  };
  const page = {
    "@type": "ProfilePage",
    "@id": `${url}/#page`,
    url: `${url}/`,
    name: p.site.title,
    isPartOf: { "@id": `${url}/#website` },
    mainEntity: { "@id": `${url}/#person` },
    inLanguage: "id-ID",
  };
  // Escape "<" so the JSON can never close the script tag
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [person, site, page] }).replace(/</g, "\\u003c");
}

export const robots = (p: Profile) => `User-agent: *\nAllow: /\n\nSitemap: ${p.site.url}/sitemap.xml\n`;

export const sitemap = (p: Profile) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${p.site.url}/</loc>
    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>1.0</priority>
    <image:image><image:loc>${p.site.url}/img/riski-permana.webp</image:loc></image:image>
  </url>
</urlset>
`;
