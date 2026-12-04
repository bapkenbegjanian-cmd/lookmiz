// Assemblage : onglets, position de l'utilisateur, heure en direct et rafraîchissements.
(function () {
  "use strict";
  const C = window.Ciel;
  const $ = (id) => document.getElementById(id);
  if (!window.Astronomy) {
    document.querySelector("main").innerHTML = "<p class='note'>Le site n'a pas pu se charger. Vérifiez votre connexion internet puis rechargez la page.</p>";
    return;
  }

  // position mémorisée sur le téléphone
  try {
    const saved = JSON.parse(localStorage.getItem("ciel_place") || "null");
    if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lon)) C.place = saved;
  } catch (e) {
    /* stockage indisponible */
  }

  const hm = (d) => (d ? d.toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const dm = (d) => (d ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "—");
  const nf = (v) => Math.round(v).toLocaleString("fr-FR");

  /* ---------- Lune ---------- */
  // grands repères toujours proposés
  const NAMES = [
    ["Tycho", -43.31, -11.36], ["Copernic", 9.62, -20.08], ["Apollo 11", 0.674, 23.473], ["Mer de la Tranquillité", 8.5, 31.4], ["Platon", 51.6, -9.38], ["Aristarque", 23.7, -47.4],
    ["Mer des Pluies", 32.8, -15.6], ["Mer des Crises", 17.0, 59.1], ["Océan des Tempêtes", 18.4, -57.4], ["Clavius", -58.4, -14.4], ["Képler", 8.12, -38.0],
  ];
  // détails qui apparaissent quand on zoome
  const MORE = [
    ["Mer de la Sérénité", 28.0, 17.5], ["Mer des Nuées", -21.3, -16.6], ["Mer de la Fécondité", -7.8, 51.3], ["Mer du Nectar", -15.2, 35.5], ["Mer des Humeurs", -24.4, -38.6],
    ["Golfe des Iris", 44.1, -31.5], ["Mer du Froid", 56.0, 1.4], ["Grimaldi", -5.2, -68.6], ["Gassendi", -17.5, -39.9], ["Ératosthène", 14.5, -11.3], ["Archimède", 29.7, -4.0],
    ["Ptolémée", -9.3, -1.9], ["Arzachel", -18.2, -1.9], ["Théophile", -11.4, 26.4], ["Langrenus", -8.9, 60.9], ["Petavius", -25.3, 60.4], ["Schickard", -44.4, -54.6],
    ["Pythagore", 63.5, -63.0], ["Aristote", 50.2, 17.4], ["Posidonius", 31.8, 29.9], ["Albategnius", -11.2, 4.0], ["Maginus", -50.0, -6.2],
    ["Apollo 12", -3.012, -23.422], ["Apollo 14", -3.645, -17.471], ["Apollo 15", 26.132, 3.634], ["Apollo 16", -8.973, 15.5], ["Apollo 17", 20.191, 30.772],
  ];
  let showNames = true;
  function placeNames(globe) {
    $("moon-hint").textContent = globe.state.zoom > 2.5 ? "Pour voir encore plus près, touchez « Zoom télescope »" : "Pincez ou utilisez la molette pour zoomer";
    const box = $("moon-labels");
    box.innerHTML = "";
    if (!showNames) return;
    const width = box.clientWidth;
    const taken = [];
    const list = (globe.state.zoom > 1.8 ? NAMES.concat(MORE) : NAMES)
      .map(([name, lat, lon]) => ({ name, p: globe.project(lat, lon) }))
      .filter((x) => x.p)
      .sort((a, b) => b.p.lit - a.p.lit); // les lieux éclairés sont placés en premier
    for (const { name, p } of list) {
      const s = document.createElement("span");
      s.textContent = name;
      s.style.left = p.x + "px";
      s.style.top = p.y + "px";
      if (!p.lit) s.classList.add("dim");
      box.appendChild(s);
      const w = s.offsetWidth;
      const flip = p.x + w + 12 > width;
      if (flip) s.classList.add("flip");
      const rect = { x1: flip ? p.x - w - 12 : p.x - 4, x2: flip ? p.x + 4 : p.x + w + 12, y: p.y };
      if (taken.some((r) => Math.abs(r.y - rect.y) < 15 && r.x1 < rect.x2 && rect.x1 < r.x2)) s.remove();
      else taken.push(rect);
    }
  }
  const moon = C.Globe($("moon-canvas"), { body: "Moon", onChange: placeNames });
  if (moon) {
    moon.load().then((ok) => {
      $("moon-loading").textContent = ok ? "" : "Les photos de la NASA ne répondent pas. Réessayez dans un moment.";
      $("moon-loading").hidden = ok;
    });
  } else $("moon-loading").textContent = "Ce téléphone ne peut pas afficher la 3D. Utilisez « Zoom télescope ».";

  function moonFacts(now) {
    const f = C.moonFacts(now);
    const s = f.sky;
    $("moon-title").textContent = f.name;
    $("moon-facts").innerHTML = [
      ["Éclairée à", `${Math.round(f.lit * 100)} %`],
      ["Distance", `${nf(f.distance)} km`],
      ["Âge", f.age === null ? "—" : `${f.age.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} jours`],
      ["Dans votre ciel", s.alt > 0 ? `Vers le ${C.direction(s.az)}, à ${Math.round(s.alt)}°` : "Sous l'horizon en ce moment"],
      [s.alt > 0 ? "Elle se couche" : "Elle se lève", hm(s.alt > 0 ? f.set : f.rise)],
      ["Prochaine pleine lune", dm(f.nextFull)],
      ["Prochaine nouvelle lune", dm(f.nextNew)],
    ].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join("");
  }
  $("moon-names").addEventListener("click", (e) => {
    showNames = !showNames;
    e.currentTarget.setAttribute("aria-pressed", String(showNames));
    if (moon) moon.render();
  });
  $("moon-orient").addEventListener("click", (e) => {
    if (!moon) return;
    moon.state.up = moon.state.up === "upSky" ? "upPole" : "upSky";
    e.currentTarget.textContent = moon.state.up === "upSky" ? "Vue : comme dans mon ciel" : "Vue : nord de la Lune en haut";
    moon.render();
  });
  $("moon-apollo").addEventListener("click", () => {
    const s = C.APOLLO[0];
    C.explore("Moon", s.lat, s.lon, s.max);
  });
  $("moon-deep").addEventListener("click", () => {
    const zoomed = moon && moon.state.zoom > 1.4;
    const c = zoomed ? moon.center() : { lat: -43.31, lon: -11.36 };
    C.explore("Moon", c.lat, c.lon, zoomed ? 5 : 4);
  });

  /* ---------- Ciel ---------- */
  const sky = C.Sky($("sky-canvas"));
  async function drawSky() {
    const r = await sky.draw(new Date());
    if (!r) return;
    const items = r.visible.filter((b) => b.id !== "Sun").map((b) => `<li><b>${b.name}</b> vers le ${C.direction(b.az)}, à ${Math.round(b.alt)}° de hauteur</li>`);
    const head = r.day ? "<li class='warn'>Il fait jour : le Soleil cache les étoiles.</li>" : "";
    $("sky-list").innerHTML = head + (items.join("") || "<li>Aucune planète au-dessus de l'horizon en ce moment.</li>");
  }
  $("sky-lines").addEventListener("click", (e) => {
    sky.state.lines = !sky.state.lines;
    e.currentTarget.setAttribute("aria-pressed", String(sky.state.lines));
    drawSky();
  });
  let last = 0;
  function onTurn(e) {
    const h = typeof e.webkitCompassHeading === "number" ? e.webkitCompassHeading : e.absolute && e.alpha !== null ? 360 - e.alpha : null;
    if (h === null || Date.now() - last < 200) return;
    last = Date.now();
    sky.state.heading = h;
    drawSky();
  }
  $("sky-compass").addEventListener("click", async (e) => {
    const button = e.currentTarget;
    if (sky.state.heading !== null || button.dataset.on) {
      delete button.dataset.on;
      window.removeEventListener("deviceorientationabsolute", onTurn);
      window.removeEventListener("deviceorientation", onTurn);
      sky.state.heading = null;
      button.textContent = "Suivre la boussole";
      return drawSky();
    }
    try {
      if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") {
        if ((await DeviceOrientationEvent.requestPermission()) !== "granted") return;
      }
    } catch (err) {
      return;
    }
    button.dataset.on = "1";
    button.textContent = "Arrêter la boussole";
    window.addEventListener("deviceorientationabsolute", onTurn);
    window.addEventListener("deviceorientation", onTurn);
    $("sky-hint").textContent = "Tenez le téléphone à plat : ce qui est en bas de la carte est devant vous";
  });

  /* ---------- Soleil ---------- */
  let sunMode = "HMIIC";
  const sunImage = () => ($("sun-img").src = `https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_${sunMode}.jpg?t=${Math.floor(Date.now() / 600000)}`);
  $("sun-modes").addEventListener("click", (e) => {
    const b = e.target.closest("[data-sun]");
    if (!b) return;
    sunMode = b.dataset.sun;
    [...e.currentTarget.children].forEach((x) => x.classList.toggle("on", x === b));
    sunImage();
  });

  /* ---------- Onglets, position, horloge ---------- */
  let tab = "moon";
  function refresh() {
    const now = new Date();
    if (tab === "moon") {
      moonFacts(now);
      if (moon) moon.set(C.aspect("Moon", now));
    } else if (tab === "sky") drawSky();
    else if (tab === "planets") C.planetCards(now);
    else sunImage();
  }
  function show(name) {
    tab = name;
    document.querySelectorAll(".tab").forEach((s) => (s.hidden = s.id !== "tab-" + name));
    document.querySelectorAll(".bottom button").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
    window.scrollTo(0, 0);
    refresh();
  }
  document.querySelector(".bottom").addEventListener("click", (e) => {
    const b = e.target.closest("[data-tab]");
    if (b) show(b.dataset.tab);
  });
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => ($(b.dataset.close).hidden = true)));

  $("place").textContent = C.place.name;
  const askLabel = () => ($("locate").querySelector("em").hidden = C.place.name !== "Paris");
  askLabel();
  $("locate").addEventListener("click", () => {
    if (!navigator.geolocation) return;
    $("place").textContent = "Recherche…";
    navigator.geolocation.getCurrentPosition(
      (p) => {
        C.place = { lat: p.coords.latitude, lon: p.coords.longitude, name: "Ma position" };
        try {
          localStorage.setItem("ciel_place", JSON.stringify(C.place));
        } catch (e) {
          /* stockage indisponible */
        }
        $("place").textContent = C.place.name;
        askLabel();
        refresh();
      },
      () => ($("place").textContent = C.place.name + " (position refusée)"),
      { timeout: 10000 }
    );
  });

  const tick = () => ($("clock").textContent = new Date().toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", second: "2-digit" }));
  tick();
  setInterval(tick, 1000);
  setInterval(() => document.visibilityState === "visible" && refresh(), 30000);
  window.addEventListener("resize", () => (tab === "moon" && moon ? moon.render() : tab === "sky" ? drawSky() : null));
  C.show = show;
  C.moonGlobe = moon;
  show("moon");
})();
