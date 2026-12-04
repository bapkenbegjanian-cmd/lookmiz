// Calculs astronomiques (positions réelles à l'instant donné), à partir de la bibliothèque Astronomy Engine.
(function () {
  "use strict";
  const C = (window.Ciel = window.Ciel || {});
  const A = window.Astronomy;
  const D2R = Math.PI / 180;
  const R2D = 180 / Math.PI;
  const AU_KM = 149597870.7;

  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.sqrt(dot(a, a));
  const norm = (a) => mul(a, 1 / (len(a) || 1));
  const arr = (v) => [v.x, v.y, v.z];

  C.place = { lat: 48.8566, lon: 2.3522, name: "Paris" };
  const observer = () => new A.Observer(C.place.lat, C.place.lon, 0);

  // Repère attaché à un astre (méridien d'origine, 90° est, pôle nord), exprimé dans le repère céleste J2000 (modèle de l'UAI)
  function bodyFrame(body, time) {
    const ax = A.RotationAxis(body, time); // ra en heures ; dec et rotation en degrés
    const ra = ax.ra * 15 * D2R;
    const dec = ax.dec * D2R;
    const w = ax.spin * D2R;
    const Z = [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
    const Q = [-Math.sin(ra), Math.cos(ra), 0];
    const X = add(mul(Q, Math.cos(w)), mul(cross(Z, Q), Math.sin(w)));
    return { X, Y: cross(Z, X), Z };
  }
  const inFrame = (f, v) => [dot(v, f.X), dot(v, f.Y), dot(v, f.Z)];
  // Instant où est partie la lumière que l'on voit maintenant (distance en unités astronomiques)
  const emitted = (date, au) => A.MakeTime(new Date(date.getTime() - au * 499004.78));

  // Aspect d'un astre vu depuis chez soi : directions vers l'observateur et vers le Soleil dans le repère de l'astre
  function aspect(name, date) {
    const t = A.MakeTime(date);
    const body = A.Body[name];
    const geo = arr(A.GeoVector(body, t, true));
    const me = arr(A.ObserverVector(t, observer(), false));
    const sun = arr(A.GeoVector(A.Body.Sun, t, true));
    const f = bodyFrame(body, emitted(date, len(geo))); // l'orientation au moment où la lumière est partie
    const view = norm(inFrame(f, sub(me, geo)));
    const light = norm(inFrame(f, sub(sun, geo)));
    return {
      view,
      light,
      upSky: norm(inFrame(f, norm(me))), // le zénith : « comme dans mon ciel »
      upPole: [0, 0, 1], // pôle nord de l'astre en haut
      lat: Math.asin(view[2]) * R2D,
      lon: Math.atan2(view[1], view[0]) * R2D,
    };
  }

  // Hauteur et direction dans le ciel
  function horizon(name, date) {
    const t = A.MakeTime(date);
    const eq = A.Equator(A.Body[name], t, observer(), true, true);
    const h = A.Horizon(t, observer(), eq.ra, eq.dec, "normal");
    return { alt: h.altitude, az: h.azimuth, dist: eq.dist };
  }

  const DIRS = ["nord", "nord-est", "est", "sud-est", "sud", "sud-ouest", "ouest", "nord-ouest"];
  const direction = (az) => DIRS[Math.round((((az % 360) + 360) % 360) / 45) % 8];

  const nextEvent = (name, date, dir) => {
    const r = A.SearchRiseSet(A.Body[name], observer(), dir, A.MakeTime(date), 2);
    return r ? r.date : null;
  };

  function phaseName(p) {
    if (p < 6 || p > 354) return "Nouvelle lune";
    if (p < 84) return "Premier croissant";
    if (p <= 96) return "Premier quartier";
    if (p < 174) return "Lune gibbeuse croissante";
    if (p <= 186) return "Pleine lune";
    if (p < 264) return "Lune gibbeuse décroissante";
    if (p <= 276) return "Dernier quartier";
    return "Dernier croissant";
  }

  function moonFacts(date) {
    const t = A.MakeTime(date);
    const phase = A.MoonPhase(t);
    const lastNew = A.SearchMoonPhase(0, t, -35);
    const full = A.SearchMoonPhase(180, t, 40);
    const dark = A.SearchMoonPhase(0, t, 40);
    return {
      phase,
      name: phaseName(phase),
      lit: A.Illumination(A.Body.Moon, t).phase_fraction,
      age: lastNew ? (date - lastNew.date) / 86400000 : null,
      distance: A.Libration(t).dist_km,
      nextFull: full && full.date,
      nextNew: dark && dark.date,
      sky: horizon("Moon", date),
      rise: nextEvent("Moon", date, +1),
      set: nextEvent("Moon", date, -1),
    };
  }

  // Axes du ciel autour d'un astre : est et nord célestes vus depuis la Terre
  function skyAxes(name, date) {
    const t = A.MakeTime(date);
    const d = norm(arr(A.GeoVector(A.Body[name], t, true)));
    const east = norm(cross([0, 0, 1], d));
    return { t, d, east, north: cross(d, east) };
  }

  Object.assign(C, { A, D2R, R2D, AU_KM, add, sub, mul, dot, cross, norm, len, arr, observer, bodyFrame, aspect, horizon, direction, nextEvent, moonFacts, phaseName, skyAxes, emitted });
})();
