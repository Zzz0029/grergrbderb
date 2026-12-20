export interface Recognition {
  org: string;
  kind: string;
  year?: number;
  url: string;
}

export interface Achievement {
  title: string;
  detail: string;
  year: number;
  /** Marks the one result that should stand out */
  top?: boolean;
}

export interface Handle {
  name: string;
  handle: string;
  url: string;
}

export interface Profile {
  site: { url: string; title: string; description: string };
  name: string;
  role: string;
  team: string;
  email?: string;
  focus: { title: string; detail: string }[];
  recognition: Recognition[];
  competitions: Achievement[];
  certifications: Achievement[];
  handles: Handle[];
}

const LINKEDIN = "https://www.linkedin.com/in/riskipermana/";

export const profile: Profile = {
  site: {
    // Ganti dengan domain my.id kamu, tanpa garis miring di akhir
    url: "https://riskipermana.my.id",
    title: "Riski Permana · Bug Hunter & Security Researcher",
    description:
      "Riski Permana, bug hunter dan security researcher di Phoenix Cysec. Hall of fame NASA, WHO, UNESCO, Nokia dan CERT-EU. Juara 1 LKS Provinsi Lampung 2026.",
  },
  name: "Riski Permana",
  role: "Bug Hunter & Security Researcher",
  team: "Phoenix Cysec",
  // Isi email di sini agar baris Email muncul dan tombol utama menjadi "Kirim email"
  email: undefined,

  focus: [
    { title: "Access control", detail: "IDOR, privilege escalation, tenant isolation antar akun" },
    { title: "Authentication", detail: "Password reset, OAuth dan SSO flow, session, MFA" },
    { title: "Business logic", detail: "Payment, coupon, rate limit, dan race condition" },
    { title: "Recon", detail: "Subdomain, forgotten host, exposed source code dan build file" },
    { title: "Browser security", detail: "Sedang mendalami bug di browser dan client-side" },
  ],

  recognition: [
    { org: "UNESCO", kind: "Hall of fame · 2 report", year: 2026, url: "https://www.unesco.org/en/vulnerability-disclosure" },
    { org: "CERT-EU", kind: "Hall of fame", year: 2026, url: "https://cert.europa.eu/cert/newsletter/en/latest_HallOfFame_.html" },
    { org: "BT", kind: "Responsible disclosure hall of fame", year: 2026, url: "https://www.bt.com/about/contact-bt/responsible-disclosure/hall-of-fame" },
    { org: "Siemens ProductCERT", kind: "Hall of thanks", year: 2026, url: "https://productcert.siemens.com/hall-of-thanks/" },
    { org: "TU Delft", kind: "Hall of fame", year: 2026, url: "https://www.tudelft.nl/en/hall-of-fame" },
    { org: "Wageningen University & Research", kind: "Hall of fame", year: 2026, url: "https://www.wur.nl/en/about-wur/organisation-profile/good-governance/information-security/hall-fame-responsible-disclosure" },
    { org: "GEA", kind: "Hall of fame · 2 report", year: 2026, url: "https://www.gea.com/en/about-us/information-security/products/responsible-disclosure-of-security-issues/hall-of-fame/" },
    { org: "Nokia", kind: "Security hall of fame", year: 2025, url: "https://www.nokia.com/we-are-nokia/security/products/cvd/hall-of-fame/" },
    { org: "KPN-CERT", kind: "Hall of fame", year: 2025, url: "https://www.kpn.com/kpn-cert-en/hall-of-fame-en" },
    { org: "Erasmus University Rotterdam", kind: "Hall of fame", year: 2025, url: "https://www.eur.nl/en/campus/locations/campus-woudestein/security-safety/information-security/hall-fame" },
    { org: "WHO", kind: "Vulnerability hall of fame", url: "https://www.who.int/about/cyber-security/vulnerability-hall-of-fame/ethical-hacker-list" },
    { org: "Sword", kind: "Security hall of fame", url: "https://sword.com/security/hall-of-fame" },
    { org: "NASA", kind: "Letter of recognition", url: LINKEDIN },
  ],

  competitions: [
    { title: "Juara 1", detail: "LKS Provinsi Lampung", year: 2026, top: true },
    { title: "Finalis", detail: "LKS Nasional", year: 2026 },
  ],

  certifications: [
    { title: "CRTOM", detail: "Certified Red Team Operations Management · Red Team Leaders", year: 2026 },
    { title: "CCEP", detail: "Certified Cybersecurity Educator Professional · Red Team Leaders", year: 2026 },
  ],

  handles: [
    { name: "LinkedIn", handle: "in/riskipermana", url: LINKEDIN },
    { name: "Instagram", handle: "@rskprmn_668", url: "https://www.instagram.com/rskprmn_668/" },
  ],
};
