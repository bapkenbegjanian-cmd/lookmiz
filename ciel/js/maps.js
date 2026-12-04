// « Zoom télescope » : exploration très détaillée de la surface (photos NASA Moon / Mars / Mercury Trek).
(function () {
  "use strict";
  const C = window.Ciel;

  // Photos très rapprochées (caméra NAC de la sonde LRO) autour des six alunissages : environ un mètre par point ou mieux
  C.APOLLO = [
    { name: "Apollo 11", layer: "LRO_NAC_Apollo11_Mosaic_p", lat: 0.67334, lon: 23.4733, max: 15, bounds: [[0.1464, 23.4485], [1.1149, 23.5397]] }, // position calée sur cette photo
    { name: "Apollo 12", layer: "LRO_NAC_Apollo12_Mosaic_p", lat: -3.01239, lon: -23.42157, max: 16, bounds: [[-3.4713, -23.4442], [-2.5019, -23.3572]] },
    { name: "Apollo 14", layer: "LRO_NAC_Apollo14_Mosaic_p", lat: -3.6453, lon: -17.47136, max: 15, bounds: [[-4.1921, -17.4901], [-3.2254, -17.3908]] },
    { name: "Apollo 15", layer: "LRO_NAC_Apollo15_Mosaic_p", lat: 26.13222, lon: 3.63386, max: 16, bounds: [[25.7965, 3.5811], [26.7636, 3.6899]] },
    { name: "Apollo 16", layer: "LRO_NAC_Apollo16_Mosaic_p", lat: -8.97325, lon: 15.50074, max: 14, view: 15, bounds: [[-9.6061, 15.3788], [-8.6617, 15.5545]] },
    { name: "Apollo 17", layer: "NAC_DTM_APOLLO17_MOSAIC_120CM", lat: 20.19113, lon: 30.77215, max: 14, view: 15, bounds: [[19.3905, 29.9059], [21.3035, 31.658]] },
  ];

  C.PLACES = {
    Moon: [
      ["Cratère Tycho", -43.31, -11.36, 6], ["Cratère Copernic", 9.62, -20.08, 6], ["Cratère Platon", 51.6, -9.38, 6], ["Cratère Aristarque", 23.7, -47.4, 7],
      ["Mer de la Tranquillité", 8.5, 31.4, 4], ["Mer des Pluies", 32.8, -15.6, 4], ["Cratère Clavius", -58.4, -14.4, 5], ["Pôle Sud", -88.5, 0, 5], ["Face cachée (Chang'e 4)", -45.46, 177.6, 6],
    ],
    Mars: [
      ["Olympus Mons, le plus grand volcan", 18.65, -133.8, 5], ["Valles Marineris", -13.9, -59.2, 4], ["Robot Curiosity", -5.4, 137.4, 7],
      ["Robot Perseverance", 18.4, 77.45, 7], ["Bassin Hellas", -42.4, 70.5, 4],
    ],
    Mercury: [["Bassin Caloris", 31.5, 162.7, 4], ["Cratère Kuiper", -11.3, -31.2, 6], ["Cratère Hokusai", 57.8, 16.8, 5]],
  };
  const TITLES = { Moon: "La surface de la Lune", Mars: "La surface de Mars", Mercury: "La surface de Mercure" };

  let map = null;
  C.explore = function (body, lat, lon, zoom) {
    const box = document.getElementById("explorer");
    box.hidden = false;
    document.getElementById("ex-title").textContent = TITLES[body];
    if (map) map.remove();
    const layer = C.LAYERS[body];
    const moon = body === "Moon";
    const deepest = moon ? 17 : layer.max + 1;
    map = L.map("map", { crs: L.CRS.EPSG4326, minZoom: 1, maxZoom: deepest, zoomControl: true, worldCopyJump: true });
    map.attributionControl.setPrefix(false);
    L.tileLayer(`${layer.url}/{z}/{y}/{x}.jpg`, { tileSize: 256, maxNativeZoom: layer.max, maxZoom: deepest, attribution: "Photos NASA" }).addTo(map);
    if (moon) {
      for (const s of C.APOLLO) {
        L.tileLayer(`https://trek.nasa.gov/tiles/Moon/EQ/${s.layer}/1.0.0/default/default028mm/{z}/{y}/{x}.png`, {
          tileSize: 256, minZoom: 9, maxNativeZoom: s.max, maxZoom: deepest, bounds: s.bounds, zIndex: 2,
        }).addTo(map);
      }
    }

    const pin = (name, a, o, ring) =>
      L.marker([a, o], { icon: L.divIcon({ className: ring ? "pin ring" : "pin", html: `<span>${name}</span>`, iconSize: [0, 0] }), keyboard: false, interactive: false }).addTo(map);
    const chips = document.getElementById("ex-places");
    chips.innerHTML = "";
    const chip = (label, go, cls) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      if (cls) b.className = cls;
      b.addEventListener("click", go);
      chips.appendChild(b);
    };
    if (moon) {
      for (const s of C.APOLLO) {
        pin(s.name, s.lat, s.lon, true);
        chip(`${s.name} : le module au sol`, () => map.setView([s.lat, s.lon], s.view || s.max), "gold");
      }
    }
    for (const [name, a, o, z] of C.PLACES[body]) {
      pin(name, a, o);
      chip(name, () => map.setView([a, o], z));
    }

    const note = document.getElementById("ex-note");
    const check = () => {
      const c = map.getCenter();
      const sharp = moon && C.APOLLO.some((s) => c.lat >= s.bounds[0][0] && c.lat <= s.bounds[1][0] && c.lng >= s.bounds[0][1] && c.lng <= s.bounds[1][1]);
      note.hidden = !(map.getZoom() > layer.max && !sharp);
      note.textContent = moon ? "Ici la photo ne va pas plus près. Le zoom maximum est sur les sites Apollo (boutons dorés)." : "Zoom maximum de la photo atteint.";
    };
    map.on("moveend", check);
    map.setView([lat, lon], zoom || 4);
    chips.scrollLeft = 0;
    setTimeout(() => map && map.invalidateSize(), 60);
    return map;
  };
})();
