// ANCIEN site de vente (création de sites web, 5 langues), remplacé le 2026-12-04 par « Ciel en direct ».
// lookmiz.com se prépare maintenant avec C:\crs\ciel\publier-lookmiz.cjs. Ce script ne fait plus rien sans l'option --ancien.
if (!process.argv.includes("--ancien")) {
  console.log("Ancien site désactivé : lookmiz.com se prépare avec C:\\crs\\ciel\\publier-lookmiz.cjs. Rien n'a été modifié.");
  process.exit(0);
}
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import BASE_TEXT from "./text.mjs";
import OFFER, { PRICE, PAY_URL } from "./offer.mjs";
import SIMPLE from "./simple.mjs";
const T = Object.fromEntries(Object.entries(BASE_TEXT).map(([l, t]) => [l, { ...t, ...OFFER[l], s: SIMPLE[l] }]));

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "https://lookmiz.com";
const MAIL = "babo.96@hotmail.fr";
const VITRINE = [0, 4, 6]; // types vendus au prix fixe : vitrine, portfolio, page de lancement ; les autres sur devis
const LANGS = ["fr", "en", "hy", "ru", "de"];
const ICONS = ["◆", "🛒", "🍽", "📅", "✦", "⌂", "➚", "＋"].map((_, i) => `<i class="ti ti${i}" aria-hidden="true"></i>`);
const STYLES = ["sapphire", "emerald", "amethyst", "gold", "ruby"];
const V = Date.now().toString(36);
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="o" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff3c4"/><stop offset=".5" stop-color="#f0cd72"/><stop offset="1" stop-color="#a9791f"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="18" fill="#0f1224" stroke="url(#o)" stroke-width="3"/><path d="M19 16h8v24h18v8H19z" fill="url(#o)"/><path d="M43 13c1.2 6.2 3.8 8.8 10 10-6.2 1.2-8.8 3.8-10 10-1.2-6.2-3.8-8.8-10-10 6.2-1.2 8.8-3.8 10-10z" fill="url(#o)"/></svg>`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const home = (l) => (l === "fr" ? "/" : `/${l}/`);
const legal = (l) => (l === "fr" ? "/legal/" : `/${l}/legal/`);
const write = (rel, s) => { const f = path.join(ROOT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };

function head(l, title, desc, url, pathOf, ld) {
  return `<!doctype html>
<html lang="${l}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="google-site-verification" content="tPkA79ZQCeMVM4kRewvgCNKZUg0uWoztpdDwAbVpFfc">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${BASE}${url}">
${LANGS.map((x) => `<link rel="alternate" hreflang="${x}" href="${BASE}${pathOf(x)}">`).join("\n")}
<link rel="alternate" hreflang="x-default" href="${BASE}${pathOf("en")}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Lookmiz"><meta property="og:locale" content="${T[l].locale}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${BASE}${url}">
<meta name="theme-color" content="#070a16">
<link rel="icon" href="/favicon.svg?v=${V}" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;700;800&family=Noto+Sans+Armenian:wght@400;500;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/agence.css?v=${V}">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` : ""}
</head>`;
}

const GA = `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "cdd9ad7e2e6f44e39d21157ecadb644e"}'></script>`;
const logo = (l) => `<a class="logo" href="${home(l)}"><img class="mark" src="/favicon.svg?v=${V}" alt="" width="40" height="40"><span>Look<b>miz</b></span></a>`;
const langPick = (l, pathOf) => `<select class="lang" aria-label="Language" onchange="location.href=this.value">${LANGS.map((x) => `<option value="${pathOf(x)}"${x === l ? " selected" : ""}>${T[x].name}</option>`).join("")}</select>`;
const footer = (l) => `<footer><div class="wrap foot">${logo(l)}<p>© ${new Date().getFullYear()} Lookmiz. ${T[l].rights}</p><p><a href="${legal(l)}">${T[l].legal}</a> · <a href="mailto:${MAIL}">${MAIL}</a></p></div></footer>`;

function page(l) {
  const t = T[l];
  const s = t.s;
  const f = t.f;
  const ld = { "@context": "https://schema.org", "@type": "ProfessionalService", name: "Lookmiz", url: BASE + home(l), description: t.desc, email: MAIL,
    makesOffer: [{ "@type": "Offer", name: s.choices[0][0], price: PRICE, priceCurrency: "EUR", url: PAY_URL }] };
  return `${head(l, t.title, t.desc, home(l), home, ld)}
<body>
<header><div class="wrap bar">${logo(l)}${langPick(l, home)}</div></header>
<main class="wrap main">
<div class="sparks" aria-hidden="true">${"<i></i>".repeat(14)}</div>
<section class="intro"><div class="crown" aria-hidden="true">✦</div><h1>${s.h1}</h1><p>${s.lead}</p></section>
<section><h2>${s.step1}</h2>
<div class="choices">${s.choices.map((c, i) => `<button type="button" class="choice" data-index="${i}" data-name="${esc(c[0])}" aria-pressed="false" style="--d:${i}"><i aria-hidden="true">${["♛", "◈", "✦"][i]}</i><strong>${c[0]}</strong><span>${c[1]}</span><b>${c[2]}</b></button>`).join("")}</div></section>
<section id="order" hidden><h2>${s.step2}</h2>
<div class="panel" id="pay" hidden><h3>${s.getTitle}</h3>
<ul>${t.offers[0][2].map((x) => `<li>${x}</li>`).join("")}</ul>
<p class="muted">${t.note.split(". ").slice(1).join(". ")}</p>
<p class="total"><span>${s.choices[0][0]}</span><b>${PRICE} €</b></p>
<a class="btn wide" href="${PAY_URL}">${t.pay}</a>
<p class="muted center">${s.secure}<br>${s.after}<br>${s.accept} <a href="${legal(l)}">${s.terms}</a>.</p></div>
<form class="panel" id="form" hidden data-mail="${MAIL}" data-ok="${esc(f.ok)}" data-fail="${esc(f.fail)}" data-sending="${esc(f.sending)}" data-send="${esc(f.send)}" data-mailtext="${esc(f.mail)}">
<h3>${s.quoteTitle}</h3>
<input type="hidden" name="type" id="f-type"><input type="hidden" name="language" value="${t.name}">
<label>${f.name}<input name="name" required maxlength="80" autocomplete="name"></label>
<label>${f.email}<input name="email" type="email" required maxlength="120" autocomplete="email"></label>
<label>${f.phone}<input name="phone" maxlength="30" autocomplete="tel"></label>
<label>${s.message}<textarea name="message" rows="4" required maxlength="2000"></textarea></label>
<input type="text" name="_honey" class="honey" tabindex="-1" autocomplete="off" aria-hidden="true">
<label class="check"><input type="checkbox" required> <span>${f.consent} <a href="${legal(l)}">${t.legal}</a></span></label>
<button class="btn wide" type="submit">${f.send}</button><p id="status" role="status"></p></form></section>
</main>
${footer(l)}
<script src="/js/agence.js?v=${V}" defer></script>
${GA}
</body></html>
`;
}

function legalPage(l) {
  const t = T[l];
  return `${head(l, `${t.legal} | Lookmiz`, t.desc, legal(l), legal)}
<body><header><div class="wrap bar">${logo(l)}<nav></nav>${langPick(l, legal)}<a class="btn small" href="${home(l)}">${t.back}</a></div></header>
<main class="block"><div class="wrap narrow"><h1 class="legal-h">${t.legal}</h1>${[...t.legalBody, ...t.conditions].map((x) => `<h3>${x[0]}</h3><p>${x[1].replaceAll("{mail}", `<a href="mailto:${MAIL}">${MAIL}</a>`)}</p>`).join("")}</div></main>
${footer(l)}${GA}</body></html>
`;
}

write("merci/index.html", `${head("fr", "Merci | Lookmiz", T.fr.desc, "/merci/", () => "/merci/", null).replace("<title>", '<meta name="robots" content="noindex">\n<title>')}
<body><header><div class="wrap bar">${logo("fr")}<nav></nav></div></header><main class="block"><div class="wrap narrow">${LANGS.map((l) => `<div lang="${l}"><h3>${T[l].thanks[0]}</h3><p>${T[l].thanks[1]} <a href="mailto:${MAIL}">${MAIL}</a></p></div>`).join("")}</div></main>${footer("fr")}</body></html>`);
const today = new Date().toISOString().slice(0, 10);
const urls = [];
for (const l of LANGS) {
  write(path.join(home(l).slice(1), "index.html"), page(l));
  write(path.join(legal(l).slice(1), "index.html"), legalPage(l));
  urls.push(home(l), legal(l));
}
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...urls, "/cartes/"].map((u) => `<url><loc>${BASE}${u}</loc><lastmod>${today}</lastmod></url>`).join("\n")}
</urlset>
`);
write("favicon.svg", LOGO);
write("img/logo-lookmiz.svg", LOGO);
console.log(`Site construit : ${LANGS.length} langues, ${urls.length} pages.`);
