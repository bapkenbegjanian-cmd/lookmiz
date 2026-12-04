// Planètes : où elles sont en ce moment et à quoi elles ressemblent au télescope (phase, lunes de Jupiter, anneaux de Saturne, face de Mars).
(function () {
  "use strict";
  const C = window.Ciel;
  const RADIUS_KM = { Mercury: 2439.7, Venus: 6051.8, Mars: 3389.5, Jupiter: 69911, Saturn: 58232, Uranus: 25362, Neptune: 24622 };
  const hour = (d) => (d ? d.toLocaleString("fr-FR", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const nf = (v, n = 0) => v.toLocaleString("fr-FR", { maximumFractionDigits: n });

  function info(id, date) {
    const h = C.horizon(id, date);
    const sun = C.horizon("Sun", date);
    const il = C.A.Illumination(C.A.Body[id], C.A.MakeTime(date));
    const km = h.dist * C.AU_KM;
    let where;
    if (h.alt <= 0) where = `Sous l'horizon. Prochain lever : ${hour(C.nextEvent(id, date, +1))}`;
    else if (sun.alt > -6) where = `Au-dessus de vous (vers le ${C.direction(h.az)}, ${Math.round(h.alt)}°), mais cachée par la lumière du jour`;
    else where = `Visible maintenant vers le ${C.direction(h.az)}, à ${Math.round(h.alt)}° de hauteur`;
    return { h, il, km, where, up: h.alt > 0, night: sun.alt <= -6, arcsec: (2 * Math.atan(RADIUS_KM[id] / km) * C.R2D) * 3600, light: (h.dist * 499.005) / 60 };
  }

  function disk(g, r, colors) {
    const grad = g.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
    grad.addColorStop(0, colors[0]);
    grad.addColorStop(1, colors[1]);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
  }

  // angle (à l'écran) du pôle nord de la planète, le nord céleste étant en haut et l'est à gauche
  function poleAngle(id, date) {
    const ax = C.skyAxes(id, date);
    const Z = C.bodyFrame(C.A.Body[id], ax.t).Z;
    return Math.atan2(-C.dot(Z, ax.east), C.dot(Z, ax.north));
  }

  function banded(g, r, id) {
    const bands = id === "Jupiter" ? ["#e9dcc4", "#c7a07a", "#efe3cb", "#a97c5b", "#f1e6d0", "#b78d6b", "#e6d6ba"] : ["#e8d9a8", "#d8c086", "#efe2b8", "#c9ae78", "#ecdcae"];
    g.save();
    g.scale(1, id === "Jupiter" ? 0.935 : 0.9);
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.clip();
    const n = bands.length * 2;
    for (let i = 0; i < n; i++) {
      g.fillStyle = bands[i % bands.length];
      g.fillRect(-r, -r + (i * 2 * r) / n, 2 * r, (2 * r) / n + 1);
    }
    const shade = g.createRadialGradient(0, 0, r * 0.45, 0, 0, r);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,.45)");
    g.fillStyle = shade;
    g.fillRect(-r, -r, 2 * r, 2 * r);
    g.restore();
  }

  function drawJupiter(g, w, date) {
    const ax = C.skyAxes("Jupiter", date);
    const m = C.A.JupiterMoons(C.emitted(date, C.len(C.arr(C.A.GeoVector(C.A.Body.Jupiter, ax.t, true)))));
    const RJ = 71492 / C.AU_KM;
    const moons = [["Io", m.io], ["Europe", m.europa], ["Ganymède", m.ganymede], ["Callisto", m.callisto]].map(([name, s]) => {
      const p = [s.x, s.y, s.z];
      return { name, x: -C.dot(p, ax.east) / RJ, y: -C.dot(p, ax.north) / RJ, behind: C.dot(p, ax.d) > 0 };
    });
    const far = Math.max(8, ...moons.map((q) => Math.hypot(q.x, q.y)));
    const r = Math.max(4, (w / 2 - 30) / far);
    const angle = poleAngle("Jupiter", date);
    // en haut : la planète en grand ; en bas : ses lunes, à l'échelle
    g.save();
    g.translate(0, -w * 0.15);
    g.rotate(angle);
    banded(g, w * 0.24, "Jupiter");
    g.restore();
    g.save();
    g.translate(0, w * 0.27);
    g.save();
    g.rotate(angle);
    banded(g, r, "Jupiter");
    g.restore();
    g.font = "12px system-ui, sans-serif";
    g.textAlign = "center";
    moons.forEach((q, i) => {
      if (q.behind && Math.hypot(q.x, q.y) < 1) return; // cachée derrière Jupiter
      const x = q.x * r;
      const y = q.y * r;
      g.fillStyle = "#fdf6e3";
      g.beginPath();
      g.arc(x, y, 3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#c9d2f0";
      g.fillText(q.name, x, y + (i % 2 ? -10 - (i > 1 ? 13 : 0) : 19 + (i > 1 ? 13 : 0)));
    });
    g.restore();
    g.fillStyle = "#8f99bd";
    g.font = "11px system-ui, sans-serif";
    g.textAlign = "center";
    g.fillText("Ses 4 grandes lunes, à leur place de cet instant", 0, w * 0.47);
  }

  function drawSaturn(g, w, date) {
    const ax = C.skyAxes("Saturn", date);
    // latitude de la Terre au-dessus du plan des anneaux (positive : on voit leur face nord)
    const B = Math.asin(-C.dot(C.bodyFrame(C.A.Body.Saturn, ax.t).Z, ax.d)) * C.R2D;
    const r = w * 0.17;
    const squash = Math.max(0.015, Math.abs(Math.sin(B * C.D2R)));
    const rings = (front) => {
      const from = (B >= 0) === front ? 0 : Math.PI; // la partie avant des anneaux passe devant la planète
      for (const [k, wid, col] of [[2.2, 0.16, "#cdb98c"], [1.88, 0.3, "#efe0b6"], [1.45, 0.18, "rgba(190,170,130,.55)"]]) {
        g.strokeStyle = col;
        g.lineWidth = r * wid * Math.max(0.35, squash);
        g.beginPath();
        g.ellipse(0, 0, r * k, r * k * squash, 0, from, from + Math.PI);
        g.stroke();
      }
    };
    g.save();
    g.rotate(poleAngle("Saturn", date));
    rings(false);
    banded(g, r, "Saturn");
    rings(true);
    g.restore();
  }

  function drawPhase(g, w, id, date) {
    const ax = C.skyAxes(id, date);
    const geo = C.arr(C.A.GeoVector(C.A.Body[id], ax.t, true));
    const sun = C.arr(C.A.GeoVector(C.A.Body.Sun, ax.t, true));
    const s = C.norm(C.sub(sun, geo));
    const k = C.A.Illumination(C.A.Body[id], ax.t).phase_fraction;
    const r = w * 0.3;
    const cols = id === "Venus" ? ["#fff6d8", "#dcc489"] : ["#d8cfc6", "#8d8177"];
    disk(g, r, ["#1c2033", "#0b0d18"]);
    g.save();
    g.rotate(Math.atan2(-C.dot(s, ax.north), -C.dot(s, ax.east))); // le côté éclairé regarde vers le Soleil
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = -Math.PI / 2 + (i / 60) * Math.PI;
      g.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    for (let i = 0; i <= 60; i++) {
      const a = Math.PI / 2 - (i / 60) * Math.PI;
      g.lineTo(r * (1 - 2 * k) * Math.cos(a), r * Math.sin(a));
    }
    g.closePath();
    g.clip();
    disk(g, r, cols);
    g.restore();
  }

  let marsGlobe = null;
  function drawTelescope(id, date) {
    const cv = document.getElementById("d-canvas");
    const globe = document.getElementById("d-globe");
    cv.hidden = id === "Mars";
    globe.hidden = id !== "Mars";
    if (id === "Mars") {
      if (!marsGlobe) {
        marsGlobe = C.Globe(globe, { body: "Mars" });
        if (marsGlobe) marsGlobe.load();
        marsGlobe && (marsGlobe.state.up = "upPole");
      }
      if (marsGlobe) marsGlobe.set(C.aspect("Mars", date));
      return;
    }
    const w = cv.clientWidth;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = cv.height = Math.round(w * dpr);
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, (w / 2) * dpr, (w / 2) * dpr);
    if (id === "Jupiter") drawJupiter(g, w, date);
    else if (id === "Saturn") drawSaturn(g, w, date);
    else if (id === "Venus" || id === "Mercury") drawPhase(g, w, id, date);
    else disk(g, w * 0.2, id === "Uranus" ? ["#d5fbfb", "#5fb7bd"] : ["#bcd2ff", "#3a5fc4"]);
  }

  const NOTES = {
    Mercury: "Comme la Lune, Mercure montre des phases.",
    Venus: "Sa surface est cachée sous d'épais nuages : on voit seulement sa phase.",
    Mars: "Vous voyez la face de Mars tournée vers la Terre en ce moment.",
    Jupiter: "Les 4 grandes lunes sont à leur place exacte de cet instant.",
    Saturn: "L'inclinaison des anneaux est celle d'aujourd'hui.",
    Uranus: "Très lointaine : un petit disque bleu-vert, même au télescope.",
    Neptune: "La plus lointaine : un minuscule disque bleu.",
  };

  C.openPlanet = function (id, date) {
    const name = C.BODIES.find((b) => b[0] === id)[1];
    const i = info(id, date);
    document.getElementById("detail").hidden = false;
    document.getElementById("d-title").textContent = name;
    document.getElementById("d-facts").innerHTML = [
      ["Dans votre ciel", i.where],
      ["Distance", `${nf(i.km / 1e6)} millions de km`],
      ["Sa lumière met", `${nf(i.light, 1)} minutes à arriver`],
      ["Éclairée à", `${Math.round(i.il.phase_fraction * 100)} %`],
      ["Taille apparente", `${nf(i.arcsec, 1)} secondes d'arc`],
      ["À savoir", NOTES[id]],
    ].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join("");
    const ex = document.getElementById("d-explore");
    ex.hidden = !(id in C.LAYERS);
    ex.onclick = () => {
      const a = C.aspect(id, new Date());
      C.explore(id, a.lat, a.lon, 3);
    };
    drawTelescope(id, date);
  };

  C.planetCards = function (date) {
    const box = document.getElementById("planet-cards");
    box.innerHTML = "";
    for (const [id, name, col] of C.BODIES.slice(1)) {
      const i = info(id, date);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "card" + (i.up && i.night ? " now" : "");
      b.innerHTML = `<i style="--c:${col}"></i><strong>${name}</strong><span>${i.where}</span><small>${nf(i.km / 1e6)} millions de km</small>`;
      b.addEventListener("click", () => C.openPlanet(id, new Date()));
      box.appendChild(b);
    }
  };
})();
