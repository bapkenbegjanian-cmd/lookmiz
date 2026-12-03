// Choix du type de site, de l'ambiance et de la formule ; envoi de la demande par e-mail (service FormSubmit).
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const all = (s) => [...document.querySelectorAll(s)];
  const pick = (list, el) => list.forEach((x) => x.classList.toggle("on", x === el));

  all(".type").forEach((b) =>
    b.addEventListener("click", () => {
      const i = Number(b.dataset.index);
      pick(all(".type"), b);
      $("#f-type").selectedIndex = i;
      $("#m-type").textContent = b.querySelector("strong").textContent;
      const old = $(".tiles");
      const fresh = old.cloneNode(true); // relance l'animation
      fresh.dataset.kind = i;
      old.replaceWith(fresh);
      // prix fixe pour les sites vitrines, devis pour les autres
      const cta = $("#type-cta");
      const fixed = b.dataset.fixed === "1";
      cta.href = fixed ? cta.dataset.pay : "#order";
      cta.textContent = fixed ? cta.dataset.paytext : cta.dataset.quotetext;
      const m = $(".studio").getBoundingClientRect();
      if (m.bottom < 0 || m.top > innerHeight) $(".studio").scrollIntoView({ block: "center" });
    })
  );
  all(".sw").forEach((b) =>
    b.addEventListener("click", () => {
      pick(all(".sw"), b);
      $(".studio").dataset.style = b.dataset.style;
      $("#f-style").selectedIndex = Number(b.dataset.index);
    })
  );

  const form = $("#form");
  if (!form) return;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (data._honey) return;
    const button = form.querySelector("button[type=submit]");
    const status = $("#status");
    button.disabled = true;
    button.textContent = form.dataset.sending;
    status.textContent = "";
    try {
      const r = await fetch("https://formsubmit.co/ajax/" + form.dataset.mail, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...data, _subject: "Lookmiz : nouvelle demande de site", _template: "table" }),
      });
      const j = await r.json();
      if (!r.ok || String(j.success) !== "true") throw new Error(j.message || r.status);
      form.reset();
      status.textContent = form.dataset.ok;
    } catch {
      const body = Object.entries(data).filter(([k, v]) => k !== "_honey" && v).map(([k, v]) => `${k}: ${v}`).join("\n");
      status.textContent = form.dataset.fail + " ";
      const a = document.createElement("a");
      a.href = `mailto:${form.dataset.mail}?subject=Lookmiz&body=${encodeURIComponent(body)}`;
      a.textContent = form.dataset.mailtext;
      status.appendChild(a);
    } finally {
      button.disabled = false;
      button.textContent = form.dataset.send;
    }
  });
})();
