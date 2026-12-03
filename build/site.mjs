// Génère le site Lookmiz (création de sites web, 5 langues) : node build/site.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import BASE_TEXT from "./text.mjs";
import OFFER, { PRICE, PAY_URL } from "./offer.mjs";
const T = Object.fromEntries(Object.entries(BASE_TEXT).map(([l, t]) => [l, { ...t, ...OFFER[l] }]));

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "https://lookmiz.com";
const MAIL = "babo.96@hotmail.fr";
const VITRINE = [0, 4, 6]; // types vendus au prix fixe : vitrine, portfolio, page de lancement ; les autres sur devis
const LANGS = ["fr", "en", "hy", "ru", "de"];
const ICONS = ["◆", "🛒", "🍽", "📅", "✦", "⌂", "➚", "＋"].map((_, i) => `<i class="ti ti${i}" aria-hidden="true"></i>`);
const STYLES = ["sapphire", "emerald", "amethyst", "gold", "ruby"];
const V = Date.now().toString(36);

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
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;700;800&family=Noto+Sans+Armenian:wght@400;500;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/agence.css?v=${V}">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` : ""}
</head>`;
}

const GA = `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "cdd9ad7e2e6f44e39d21157ecadb644e"}'></script>`;
const logo = (l) => `<a class="logo" href="${home(l)}"><span class="mark"></span><span>Look<b>miz</b></span></a>`;
const langPick = (l, pathOf) => `<select class="lang" aria-label="Language" onchange="location.href=this.value">${LANGS.map((x) => `<option value="${pathOf(x)}"${x === l ? " selected" : ""}>${T[x].name}</option>`).join("")}</select>`;
const footer = (l) => `<footer><div class="wrap foot">${logo(l)}<p>© ${new Date().getFullYear()} Lookmiz. ${T[l].rights}</p><p><a href="${legal(l)}">${T[l].legal}</a> · <a href="mailto:${MAIL}">${MAIL}</a></p></div></footer>`;

function page(l) {
  const t = T[l];
  const f = t.f;
  const opts = (list) => list.map((x) => `<option>${esc(x)}</option>`).join("");
  const ld = { "@context": "https://schema.org", "@type": "ProfessionalService", name: "Lookmiz", url: BASE + home(l), description: t.desc, email: MAIL,
    makesOffer: [{ "@type": "Offer", name: t.offers[0][0], price: PRICE, priceCurrency: "EUR", url: PAY_URL }] };
  return `${head(l, t.title, t.desc, home(l), home, ld)}
<body>
<header><div class="wrap bar">${logo(l)}
<nav>${["types", "pricing", "how", "faq"].map((id, i) => `<a href="#${id}">${t.nav[i]}</a>`).join("")}</nav>
${langPick(l, home)}<a class="btn small" href="#pricing">${t.cta}</a></div></header>
<main>
<section class="hero"><div class="glow g1"></div><div class="glow g2"></div><div class="wrap hero-grid">
<div><p class="badge">${t.badge}</p>
<h1>${t.h1[0]} <em>${t.h1[1]}</em> ${t.h1[2]}</h1>
<p class="lead">${t.lead}</p>
<p class="actions"><a class="btn" href="${PAY_URL}">${t.pay}</a><a class="btn ghost" href="#pricing">${t.cta2}</a></p>
<ul class="points">${t.points.map((x) => `<li>${x}</li>`).join("")}</ul></div>
<div class="studio" data-style="sapphire">
<div class="mock" aria-hidden="true"><div class="dots"><span></span><span></span><span></span></div><div class="m-body"><small id="m-type">${t.types[0][0]}</small><strong>${t.mock[0]}</strong><p>${t.mock[1]}</p><u>${t.mock[2]}</u><div class="tiles" data-kind="0"><i></i><i></i><i></i><i></i><i></i><i></i></div></div></div>
<p class="style-title">${t.styleTitle}</p>
<div class="swatches">${t.styles.map((s, i) => `<button type="button" class="sw ${STYLES[i]}${i ? "" : " on"}" data-style="${STYLES[i]}" data-index="${i}"><span></span>${s}</button>`).join("")}</div>
</div></div></section>

<section id="types" class="block"><div class="wrap"><h2>${t.typesTitle}</h2><p class="sub">${t.typesLead}</p>
<div class="types">${t.types.map((x, i) => `<button type="button" class="type${i ? "" : " on"}" data-index="${i}" data-fixed="${VITRINE.includes(i) ? 1 : 0}">${ICONS[i]}<strong>${x[0]}</strong><span>${x[1]}</span></button>`).join("")}</div>
<p class="type-cta"><a class="btn" id="type-cta" href="${PAY_URL}" data-pay="${PAY_URL}" data-paytext="${esc(t.pay)}" data-quotetext="${esc(t.cta3)}">${t.pay}</a></p></div></section>

<section id="pricing" class="block alt"><div class="wrap"><h2>${t.pricingTitle}</h2><p class="sub">${t.pricingLead}</p>
<div class="plans">
<article class="plan hot"><h3>${t.offers[0][0]}</h3><p class="for">${t.offers[0][1]}</p><p class="price"><b>${PRICE} €</b><span>${t.once}</span></p>
<ul>${t.offers[0][2].map((x) => `<li>${x}</li>`).join("")}</ul><a class="btn" href="${PAY_URL}">${t.pay}</a></article>
<article class="plan"><h3>${t.offers[1][0]}</h3><p class="for">${t.offers[1][1]}</p><p class="price"><b class="quote">${t.quote}</b></p>
<ul>${t.offers[1][2].map((x) => `<li>${x}</li>`).join("")}</ul><a class="btn ghost" href="#order">${t.cta3}</a></article></div>
<p class="note">${t.note} <a href="${legal(l)}">${t.legal}</a></p></div></section>

<section id="how" class="block"><div class="wrap"><h2>${t.howTitle}</h2><ol class="steps">${t.how.map((x) => `<li><strong>${x[0]}</strong><span>${x[1]}</span></li>`).join("")}</ol></div></section>

<section id="faq" class="block alt"><div class="wrap narrow"><h2>${t.faqTitle}</h2>${t.faq.map((x) => `<details><summary>${x[0]}</summary><p>${x[1]}</p></details>`).join("")}</div></section>

<section id="order" class="block"><div class="wrap narrow"><h2>${t.formTitle}</h2><p class="sub">${t.formLead}</p>
<form id="form" data-mail="${MAIL}" data-ok="${esc(f.ok)}" data-fail="${esc(f.fail)}" data-sending="${esc(f.sending)}" data-send="${esc(f.send)}" data-mailtext="${esc(f.mail)}">
<div class="two"><label>${f.type}<select name="type" id="f-type">${opts(t.types.map((x) => x[0]))}</select></label>
</div>
<div class="two"><label>${f.style}<select name="style" id="f-style">${opts(t.styles)}</select></label><label>${f.domain}<input name="domain" maxlength="80"></label></div>
<div class="two"><label>${f.name}<input name="name" required maxlength="80" autocomplete="name"></label><label>${f.email}<input name="email" type="email" required maxlength="120" autocomplete="email"></label></div>
<label>${f.phone}<input name="phone" maxlength="30" autocomplete="tel"></label>
<label>${f.msg}<textarea name="message" rows="5" required maxlength="2000"></textarea></label>
<input type="text" name="_honey" class="honey" tabindex="-1" autocomplete="off" aria-hidden="true">
<input type="hidden" name="language" value="${t.name}">
<label class="check"><input type="checkbox" required> <span>${f.consent} <a href="${legal(l)}">${t.legal}</a></span></label>
<button class="btn wide" type="submit">${f.send}</button><p id="status" role="status"></p></form></div></section>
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
write("favicon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#6d5dfc"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs><rect width="64" height="64" rx="18" fill="url(#g)"/><path d="M20 16h9v23h16v9H20z" fill="#fff"/></svg>`);
console.log(`Site construit : ${LANGS.length} langues, ${urls.length} pages.`);
