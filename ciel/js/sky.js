// Carte du ciel en direct : étoiles, constellations, planètes, Lune et Soleil au-dessus de l'observateur.
(function () {
  "use strict";
  const C = window.Ciel;
  const DATA = "https://cdn.jsdelivr.net/npm/d3-celestial@0.7.35/data";
  const STAR_NAMES = { 32349: "Sirius", 91262: "Véga", 27989: "Bételgeuse", 24436: "Rigel", 21421: "Aldébaran", 24608: "Capella", 69673: "Arcturus", 97649: "Altaïr", 102098: "Deneb", 11767: "Étoile Polaire", 80763: "Antarès", 65474: "Spica", 37279: "Procyon", 37826: "Pollux", 49669: "Régulus", 113368: "Fomalhaut" };
  C.BODIES = [
    ["Moon", "Lune", "#e9ecf5"], ["Mercury", "Mercure", "#c9b8a6"], ["Venus", "Vénus", "#ffe9b0"], ["Mars", "Mars", "#ff8057"],
    ["Jupiter", "Jupiter", "#f3cfa0"], ["Saturn", "Saturne", "#ecd48a"], ["Uranus", "Uranus", "#9fe6e8"], ["Neptune", "Neptune", "#7fa8ff"],
  ];

  let data = null;
  async function loadData() {
    if (data) return data;
    const get = (f) => fetch(`${DATA}/${f}`).then((r) => r.json());
    const [stars, lines, names] = await Promise.all([get("stars.6.json"), get("constellations.lines.json"), get("constellations.json")]);
    data = {
      stars: stars.features.filter((f) => f.properties.mag <= 5.2).map((f) => ({ id: f.id, ra: f.geometry.coordinates[0], dec: f.geometry.coordinates[1], mag: f.properties.mag, bv: Number(f.properties.bv) || 0 })),
      lines: lines.features.flatMap((f) => f.geometry.coordinates),
      names: names.features.map((f) => ({ name: f.properties.fr || f.properties.name, ra: f.geometry.coordinates[0], dec: f.geometry.coordinates[1], rank: Number(f.properties.rank) || 3 })),
    };
    return data;
  }

  const color = (bv) => (bv < 0 ? "#b9ccff" : bv < 0.4 ? "#e8eeff" : bv < 0.8 ? "#fff6e0" : bv < 1.4 ? "#ffdcb0" : "#ffc093");

  C.Sky = function (canvas) {
    const state = { heading: null, lines: true };

    async function draw(date) {
      const w = canvas.clientWidth;
      if (!w) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.height = Math.round(w * dpr);
      const g = canvas.getContext("2d");
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cx = w / 2;
      const R = w / 2 - 20;
      const t = C.A.MakeTime(date);
      const sun = C.horizon("Sun", date);
      const day = sun.alt > -6;
      const bg = g.createRadialGradient(cx, cx, 0, cx, cx, R);
      bg.addColorStop(0, day ? "#132a52" : "#0a1230");
      bg.addColorStop(1, day ? "#2e5791" : "#1b2750");
      const labels = []; // les noms sont posés à la fin, sans se chevaucher
      const label = (rank, text, x, y, fill, bold, centered) => labels.push({ rank, text, x, y, fill, bold, centered });
      g.fillStyle = bg;
      g.beginPath();
      g.arc(cx, cx, R, 0, Math.PI * 2);
      g.fill();

      const offset = state.heading === null ? 0 : 180 - state.heading;
      const flat = (alt, az) => {
        const r = Math.tan(((90 - alt) / 2) * C.D2R) * R;
        const a = (az + offset) * C.D2R;
        return [cx - r * Math.sin(a), cx - r * Math.cos(a)]; // carte vue de dessous : l'est est à gauche quand le nord est en haut
      };
      const rot = C.A.Rotation_EQJ_HOR(t, C.observer());
      const star = (ra, dec) => {
        const a = ra * C.D2R;
        const d = dec * C.D2R;
        const v = C.A.RotateVector(rot, new C.A.Vector(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d), t));
        const alt = Math.asin(Math.max(-1, Math.min(1, v.z))) * C.R2D; // repère horizontal : x nord, y ouest, z zénith
        return { alt, az: (Math.atan2(-v.y, v.x) * C.R2D + 360) % 360 };
      };

      let d = null;
      try {
        d = await loadData();
      } catch (e) {
        document.getElementById("sky-hint").textContent = "Les étoiles n'ont pas pu être chargées. Vérifiez votre connexion.";
      }
      if (d) {
        if (state.lines) {
          g.strokeStyle = "rgba(150,180,255,.32)";
          g.lineWidth = 1;
          for (const line of d.lines) {
            const p = line.map(([ra, dec]) => star(ra, dec));
            g.beginPath();
            for (let i = 1; i < p.length; i++) {
              if (p[i].alt < 0 || p[i - 1].alt < 0) continue;
              g.moveTo(...flat(p[i - 1].alt, p[i - 1].az));
              g.lineTo(...flat(p[i].alt, p[i].az));
            }
            g.stroke();
          }
          for (const n of d.names) {
            if (n.rank > 1) continue;
            const p = star(n.ra, n.dec);
            if (p.alt > 12) label(3, n.name, ...flat(p.alt, p.az), "rgba(170,190,240,.8)", false, true);
          }
        }
        for (const s of d.stars) {
          const p = star(s.ra, s.dec);
          if (p.alt < 0) continue;
          const [x, y] = flat(p.alt, p.az);
          g.fillStyle = color(s.bv);
          g.beginPath();
          g.arc(x, y, Math.max(0.55, (5.6 - s.mag) * 0.46), 0, Math.PI * 2);
          g.fill();
          if (STAR_NAMES[s.id]) label(2, STAR_NAMES[s.id], x + 6, y - 5, "rgba(240,244,255,.95)");
        }
      }

      const visible = [];
      for (const [id, name, col] of [["Sun", "Soleil", "#ffd54a"], ...C.BODIES]) {
        const h = C.horizon(id, date);
        if (h.alt < 0) continue;
        visible.push({ id, name, ...h });
        const [x, y] = flat(h.alt, h.az);
        const r = id === "Sun" ? 10 : id === "Moon" ? 8 : 5;
        g.shadowColor = col;
        g.shadowBlur = 14;
        g.fillStyle = col;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
        g.shadowBlur = 0;
        label(1, name, x + r + 4, y + 4, "#fff", true);
      }

      const taken = [];
      g.textAlign = "left";
      for (const l of labels.sort((a, b) => a.rank - b.rank)) {
        g.font = `${l.bold ? "bold 12px" : "11px"} system-ui, sans-serif`;
        const wide = g.measureText(l.text).width;
        const x = Math.max(2, Math.min(w - wide - 2, l.centered ? l.x - wide / 2 : l.x));
        const box = [x - 2, l.y - 10, x + wide + 2, l.y + 3];
        if (l.rank > 1 && taken.some((b) => box[0] < b[2] && b[0] < box[2] && box[1] < b[3] && b[1] < box[3])) continue;
        taken.push(box);
        g.fillStyle = l.fill;
        g.fillText(l.text, x, l.y);
      }

      g.strokeStyle = "rgba(255,255,255,.25)";
      g.beginPath();
      g.arc(cx, cx, R, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#f4d58d";
      g.font = "bold 13px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      for (const [label, az] of [["N", 0], ["E", 90], ["S", 180], ["O", 270]]) {
        const a = (az + offset) * C.D2R;
        g.fillText(label, cx - (R + 11) * Math.sin(a), cx - (R + 11) * Math.cos(a));
      }
      g.textBaseline = "alphabetic";
      return { day, visible };
    }
    return { state, draw };
  };
})();
