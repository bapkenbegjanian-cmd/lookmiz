// Choix du type de site ; envoi de la demande par e-mail (service FormSubmit).
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const all = (s) => [...document.querySelectorAll(s)];
  // étape 1 : choix du type de site ; étape 2 : paiement (site vitrine) ou demande de devis (autres)
  all(".choice").forEach((c) =>
    c.addEventListener("click", () => {
      all(".choice").forEach((x) => {
        x.classList.toggle("on", x === c);
        x.setAttribute("aria-pressed", String(x === c));
      });
      const vitrine = c.dataset.index === "0";
      $("#order").hidden = false;
      $("#pay").hidden = !vitrine;
      $("#form").hidden = vitrine;
      $("#f-type").value = c.dataset.name;
      $("#order").scrollIntoView({ behavior: "smooth", block: "start" });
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
      const type = data.type;
      form.reset();
      document.querySelector("#f-type").value = type;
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
