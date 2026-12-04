// Planètes entières en 3D, qu'on fait tourner comme un globe, et sur lesquelles on laisse sa trace.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  if (!window.THREE) {
    $("loading").textContent = "Le site n'a pas pu se charger. Vérifie ta connexion puis recharge la page.";
    return;
  }
  const T = window.THREE;
  const D2R = Math.PI / 180;

  // Adresse du paiement : vide tant que le paiement n'est pas branché (les traces restent alors un aperçu sur l'appareil)
  const PAY_URL = "";

  /* ---------- images des planètes ---------- */
  const TREK = "https://trek.nasa.gov/tiles";
  const WIKI = "https://upload.wikimedia.org/wikipedia/commons";
  const EARTH = "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=BlueMarble_ShadedRelief_Bathymetry&CRS=EPSG:4326&BBOX=-90,-180,90,180&FORMAT=image/jpeg";
  const COUNTRIES = "https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/ne_50m_admin_0_countries.geojson";

  const loadImage = (src) =>
    new Promise((ok) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => ok(img);
      img.onerror = () => ok(null);
      img.src = src;
    });
  function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }
  async function tiles(path, level) {
    const cols = 2 ** (level + 1);
    const rows = 2 ** level;
    const cv = canvas(cols * 256, rows * 256);
    const g = cv.getContext("2d");
    const queue = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) queue.push([x, y]);
    let missing = 0;
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        while (queue.length) {
          const [x, y] = queue.shift();
          const img = await loadImage(`${TREK}/${path}/1.0.0/default/default028mm/${level}/${y}/${x}.jpg`);
          if (img) g.drawImage(img, x * 256, y * 256, 256, 256);
          else missing++;
        }
      })
    );
    return missing > (cols * rows) / 4 ? null : cv;
  }
  // image de secours (bandes de couleur) si une photo ne répond pas
  function bands(colors) {
    const cv = canvas(1024, 512);
    const g = cv.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 512);
    colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c));
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);
    return cv;
  }
  const rocky = (path) => ({
    first: () => tiles(path, 2),
    better: () => tiles(path, 3),
  });
  const photo = (file) => ({ first: () => loadImage(`${WIKI}/${file}`) });

  const PLANETS = [
    { id: "terre", name: "La Terre", short: "Terre", dot: ["#9fd4ff", "#1f5fae"], atmo: [0.35, 0.65, 1.0, 0.95], view: [30, 12], fallback: ["#e8f4ff", "#2d6fb5", "#e8f4ff"], earth: true },
    { id: "lune", name: "La Lune", short: "Lune", dot: ["#ffffff", "#8d919c"], view: [5, 0], fallback: ["#999", "#777"],
      ...rocky("Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02"), gain: 1.3,
      places: [["Tycho", -43.3, -11.4], ["Copernic", 9.6, -20.1], ["Mer de la Tranquillité", 8.5, 31.4], ["Mer des Pluies", 32.8, -15.6], ["Océan des Tempêtes", 18.4, -57.4], ["Apollo 11", 0.67, 23.47], ["Mer des Crises", 17, 59.1], ["Platon", 51.6, -9.4]] },
    { id: "mars", name: "Mars", short: "Mars", dot: ["#ffb08a", "#a8431f"], atmo: [1.0, 0.55, 0.35, 0.45], view: [-5, -70], fallback: ["#d99", "#a52"], gain: 1.12,
      ...rocky("Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m"),
      places: [["Olympus Mons", 18.7, -133.8], ["Valles Marineris", -13.9, -59.2], ["Robot Curiosity", -5.4, 137.4], ["Robot Perseverance", 18.4, 77.5], ["Bassin Hellas", -42.4, 70.5]] },
    { id: "mercure", name: "Mercure", short: "Mercure", dot: ["#e6ded4", "#77706a"], view: [10, 30], fallback: ["#aaa", "#777"], gain: 1.2,
      ...rocky("Mercury/EQ/Mercury_MESSENGER_MDIS_Basemap_LOI_Mosaic_Global_166m"),
      places: [["Bassin Caloris", 31.5, 162.7], ["Kuiper", -11.3, -31.2], ["Hokusai", 57.8, 16.8]] },
    { id: "venus", name: "Vénus", short: "Vénus", dot: ["#fff0c4", "#c69a52"], atmo: [1.0, 0.85, 0.5, 0.8], view: [5, 0], fallback: ["#e8cf9a", "#f3e3b8", "#d9b878"],
      ...photo("6/63/Solarsystemscope_texture_2k_venus_atmosphere.jpg") },
    { id: "jupiter", name: "Jupiter", short: "Jupiter", dot: ["#f6e2c2", "#a8754f"], atmo: [0.95, 0.8, 0.6, 0.4], view: [4, 0], fallback: ["#b98", "#eed", "#a76", "#eed", "#b98", "#eed", "#987"],
      ...photo("b/be/Solarsystemscope_texture_2k_jupiter.jpg") },
    { id: "saturne", name: "Saturne", short: "Saturne", dot: ["#f6e8b8", "#a98f55"], atmo: [0.95, 0.85, 0.6, 0.35], view: [24, 0], fallback: ["#bda", "#eddcaa", "#c9ae78", "#eddcaa"], ring: true,
      ...photo("e/ea/Solarsystemscope_texture_2k_saturn.jpg") },
    { id: "uranus", name: "Uranus", short: "Uranus", dot: ["#e2fdfd", "#58adb5"], atmo: [0.55, 0.95, 0.95, 0.6], view: [10, 0], fallback: ["#bee", "#8cd"],
      ...photo("9/95/Solarsystemscope_texture_2k_uranus.jpg") },
    { id: "neptune", name: "Neptune", short: "Neptune", dot: ["#c4d8ff", "#2e50b4"], atmo: [0.4, 0.55, 1.0, 0.7], view: [10, 0], fallback: ["#68c", "#35a"],
      ...photo("1/1e/Solarsystemscope_texture_2k_neptune.jpg") },
  ];

  /* ---------- la Terre et ses pays ---------- */
  let countries = null;
  async function loadCountries() {
    if (countries) return countries;
    try {
      const json = await fetch(COUNTRIES).then((r) => r.json());
      countries = json.features.map((f) => ({
        name: f.properties.NAME_FR || f.properties.NAME,
        lat: f.properties.LABEL_Y,
        lon: f.properties.LABEL_X,
        rank: f.properties.LABELRANK,
        polys: f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates,
      }));
    } catch (e) {
      countries = null;
    }
    return countries;
  }
  function drawBorders(cv, list) {
    const g = cv.getContext("2d");
    g.strokeStyle = "rgba(255,255,255,.62)";
    g.lineWidth = cv.width / 3000;
    g.lineJoin = "round";
    for (const c of list) {
      for (const poly of c.polys) {
        g.beginPath();
        for (const ring of poly) ring.forEach(([lon, lat], i) => g[i ? "lineTo" : "moveTo"](((lon + 180) / 360) * cv.width, ((90 - lat) / 180) * cv.height));
        g.stroke();
      }
    }
  }
  function countryAt(lat, lon) {
    const inside = (ring) => {
      let hit = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
      }
      return hit;
    };
    const c = (countries || []).find((c) => c.polys.some((p) => inside(p[0]) && !p.slice(1).some(inside)));
    return c ? c.name : null;
  }

  /* ---------- scène 3D ---------- */
  const view = $("space");
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ canvas: view, antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch (e) {
    $("loading").textContent = "Ce téléphone ne peut pas afficher les planètes en 3D.";
    return;
  }
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(35, 1, 0.01, 400);
  const maxSize = renderer.capabilities.maxTextureSize;

  // étoiles
  {
    const n = 1400;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new T.Vector3().randomDirection().multiplyScalar(150);
      if (v.z > 40) v.z = -v.z;
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    scene.add(new T.Points(geo, new T.PointsMaterial({ color: 0xdfe6ff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.75 })));
  }

  const globe = new T.Group();
  scene.add(globe);
  const VERT = "varying vec2 vUv;varying vec3 vN;varying vec3 vP;void main(){vUv=uv;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}";
  const surface = new T.ShaderMaterial({
    uniforms: { map: { value: null }, gain: { value: 1 }, atmo: { value: new T.Vector4(0, 0, 0, 0) } },
    vertexShader: VERT,
    // éclairage doux venant de face : la planète reste entière, sans moitié noire, tout en gardant son volume
    fragmentShader: `uniform sampler2D map;uniform float gain;uniform vec4 atmo;varying vec2 vUv;varying vec3 vN;varying vec3 vP;
void main(){vec3 n=normalize(vN);float facing=max(dot(n,normalize(-vP)),0.);
float sun=max(dot(n,normalize(vec3(-.5,.38,.78))),0.);
vec3 c=texture2D(map,vUv).rgb*gain*(.36+.8*sun)*(.62+.38*sqrt(facing));
c+=atmo.rgb*pow(1.-facing,2.6)*atmo.a;gl_FragColor=vec4(c,1.);}`,
  });
  const ball = new T.Mesh(new T.SphereGeometry(1, 128, 96), surface);
  globe.add(ball);
  const halo = new T.Mesh(
    new T.SphereGeometry(1.13, 96, 64),
    new T.ShaderMaterial({
      uniforms: { atmo: surface.uniforms.atmo },
      vertexShader: VERT,
      fragmentShader: "uniform vec4 atmo;varying vec3 vN;varying vec3 vP;void main(){float d=abs(dot(normalize(vN),normalize(-vP)));float a=pow(clamp(d/0.47,0.,1.),2.2)*atmo.a;gl_FragColor=vec4(atmo.rgb*a,a);}",
      side: T.BackSide,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
  );
  scene.add(halo);

  // anneaux de Saturne
  const ring = (() => {
    const cv = canvas(1024, 4);
    const g = cv.getContext("2d");
    for (let x = 0; x < 1024; x++) {
      const k = x / 1023;
      let a = k < 0.22 ? 0.18 + k : k < 0.62 ? 0.92 : k < 0.68 ? 0.06 : k < 0.93 ? 0.7 : k < 0.95 ? 0.15 : 0.55;
      a *= 0.82 + 0.18 * Math.sin(k * 190) * Math.sin(k * 67);
      const l = 62 + 14 * Math.sin(k * 31);
      g.fillStyle = `hsla(40,38%,${l}%,${Math.max(0, Math.min(1, a))})`;
      g.fillRect(x, 0, 1, 4);
    }
    const geo = new T.RingGeometry(1.24, 2.27, 180, 1);
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - 1.24) / 1.03, 0.5);
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, side: T.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    globe.add(m);
    return m;
  })();

  /* ---------- traces ---------- */
  const footTexture = (() => {
    const cv = canvas(128, 256);
    const g = cv.getContext("2d");
    const sole = new Path2D("M64 8 C104 8 118 46 114 92 C111 124 96 132 96 156 C96 170 106 184 104 206 C102 236 86 248 62 248 C38 248 24 236 22 206 C20 184 32 170 32 154 C32 132 16 122 14 90 C10 44 26 8 64 8 Z");
    g.shadowColor = "rgba(0,0,0,.8)";
    g.shadowBlur = 12;
    const grad = g.createLinearGradient(0, 0, 128, 256);
    grad.addColorStop(0, "#fff0bd");
    grad.addColorStop(1, "#d39a2f");
    g.fillStyle = grad;
    g.fill(sole);
    g.shadowBlur = 0;
    g.save();
    g.clip(sole);
    g.fillStyle = "rgba(70,45,0,.55)";
    for (const y of [40, 62, 84, 106, 184, 204, 224]) g.fillRect(24, y, 80, 8);
    g.restore();
    g.strokeStyle = "#5a3d05";
    g.lineWidth = 4;
    g.stroke(sole);
    const t = new T.CanvasTexture(cv);
    t.anisotropy = 4;
    return t;
  })();
  const footGeo = new T.PlaneGeometry(1, 2);
  const footMat = new T.MeshBasicMaterial({ map: footTexture, transparent: true, depthWrite: false });
  const vec = (lat, lon, r = 1) => new T.Vector3(Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.sin(lat * D2R), -Math.cos(lat * D2R) * Math.sin(lon * D2R)).multiplyScalar(r);
  const sizeFor = (eur) => Math.min(0.15, 0.028 * (1 + Math.log2(Math.max(1, eur)) * 0.62));
  function footprint(lat, lon, eur) {
    const m = new T.Mesh(footGeo, footMat);
    const n = vec(lat, lon);
    let east = new T.Vector3(0, 1, 0).cross(n);
    if (east.lengthSq() < 1e-6) east = new T.Vector3(1, 0, 0);
    east.normalize();
    m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(east, n.clone().cross(east), n));
    place(m, n, eur);
    return m;
  }
  function place(m, n, eur) {
    const s = sizeFor(eur);
    m.scale.set(s, s, s);
    m.position.copy(n).multiplyScalar(1.004 + s * s * 0.5);
  }
  let saved = [];
  try {
    saved = JSON.parse(localStorage.getItem("lookmiz_traces") || "[]").filter((t) => Number.isFinite(t.lat) && Number.isFinite(t.lon));
  } catch (e) {
    saved = [];
  }
  const traces = new T.Group();
  globe.add(traces);

  /* ---------- état, caméra, rotation ---------- */
  let current = PLANETS[0];
  let pitch = 0;
  let yaw = 0;
  let zoom = 1;
  let spinX = 0;
  let spinY = 0;
  let lastTouch = 0;
  let mode = "browse"; // browse | pick | sheet
  let draft = null; // { lat, lon, mesh }
  let amount = 5;
  let width = 0;
  let height = 0;
  let baseDistance = 6;
  let top = 96;
  let bottom = 500;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // la planète tient entièrement entre le titre et le menu (ou au-dessus du panneau)
    const panel = $(mode === "sheet" ? "sheet" : mode === "pick" ? "pick" : "dock");
    top = mode === "sheet" ? 52 : 96;
    bottom = height - (panel.offsetHeight || 220);
    const tan = Math.tan((camera.fov / 2) * D2R);
    const free = Math.max(0.28, (bottom - top) / height);
    const r = current.ring ? 2.3 : 1.08;
    baseDistance = Math.max(r / (tan * camera.aspect * 0.96), r / (tan * free));
    camera.setViewOffset(width, height, 0, height / 2 - (top + bottom) / 2, width, height);
    camera.updateProjectionMatrix();
  }

  function setPlanetView(p) {
    pitch = p.view[0] * D2R;
    yaw = -Math.PI / 2 - p.view[1] * D2R;
    zoom = 1;
    spinX = spinY = 0;
  }

  const cache = new Map();
  function texture(source) {
    let img = source;
    if ((img.width || 0) > maxSize) {
      const small = canvas(maxSize, maxSize / 2);
      small.getContext("2d").drawImage(img, 0, 0, small.width, small.height);
      img = small;
    }
    const t = new T.Texture(img);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    t.wrapS = T.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  }
  async function textureFor(p, update) {
    if (cache.has(p.id)) return update(cache.get(p.id));
    const show = (src) => {
      const t = texture(src);
      cache.set(p.id, t);
      update(t);
    };
    if (p.earth) {
      const wide = maxSize >= 4096 ? 4096 : 2048;
      const [img, list] = await Promise.all([loadImage(`${EARTH}&WIDTH=${wide}&HEIGHT=${wide / 2}`), loadCountries()]);
      const cv = canvas(wide, wide / 2);
      cv.getContext("2d").drawImage(img || bands(p.fallback), 0, 0, cv.width, cv.height);
      if (list) drawBorders(cv, list);
      return show(cv);
    }
    const first = (await p.first()) || bands(p.fallback);
    show(first);
    if (p.better && maxSize >= 4096) {
      const better = await p.better();
      if (better) {
        const old = cache.get(p.id);
        show(better);
        old.dispose();
      }
    }
  }

  const blank = texture(bands(["#26314f", "#141b30"]));
  function choose(p) {
    current = p;
    cancel();
    setPlanetView(p);
    $("planet-name").textContent = p.name;
    ring.visible = !!p.ring;
    surface.uniforms.gain.value = p.gain || 1;
    surface.uniforms.atmo.value.set(...(p.atmo || [0, 0, 0, 0]));
    halo.visible = !!p.atmo;
    surface.uniforms.map.value = cache.get(p.id) || blank;
    $("loading").hidden = cache.has(p.id);
    textureFor(p, (t) => {
      if (current !== p) return;
      surface.uniforms.map.value = t;
      $("loading").hidden = true;
    });
    for (const b of $("planets").children) b.setAttribute("aria-selected", String(b.dataset.id === p.id));
    buildTraces();
    buildLabels();
    resize();
  }

  function buildTraces() {
    traces.clear();
    for (const t of saved.filter((t) => t.planet === current.id)) traces.add(footprint(t.lat, t.lon, t.amount));
  }

  /* ---------- noms (pays, cratères, traces) ---------- */
  let tags = [];
  function tag(text, lat, lon, rank, cls) {
    const el = document.createElement("span");
    el.textContent = text;
    if (cls) el.className = cls;
    el.style.display = "none";
    $("labels").appendChild(el);
    tags.push({ el, local: vec(lat, lon, 1.01), rank, wide: text.length * 6.6 + (cls ? 20 : 6) });
  }
  function buildLabels() {
    $("labels").textContent = "";
    tags = [];
    for (const t of saved.filter((t) => t.planet === current.id)) tag(t.name, t.lat, t.lon, -1, "trace");
    for (const [name, lat, lon] of current.places || []) tag(name, lat, lon, 1);
    if (current.earth)
      loadCountries().then((list) => {
        if (!current.earth || !list) return;
        for (const c of [...list].sort((a, b) => a.rank - b.rank)) tag(c.name, c.lat, c.lon, c.rank);
      });
  }
  const world = new T.Vector3();
  const toCam = new T.Vector3();
  function placeLabels() {
    const limit = zoom < 1.35 ? 2 : zoom < 2.2 ? 3 : zoom < 3.6 ? 4 : 99;
    const taken = [];
    for (const t of tags) {
      let show = t.rank <= limit && mode !== "sheet";
      if (show) {
        world.copy(t.local).applyMatrix4(globe.matrixWorld);
        toCam.copy(camera.position).sub(world).normalize();
        show = world.clone().normalize().dot(toCam) > 0.35;
      }
      if (show) {
        world.project(camera);
        const x = ((world.x + 1) / 2) * width;
        const y = ((1 - world.y) / 2) * height - (t.rank < 0 ? 20 : 0);
        show = x - t.wide / 2 > -4 && x + t.wide / 2 < width + 4 && y > top - 20 && y < bottom - 6 && !taken.some((r) => Math.abs(r.y - y) < 15 && Math.abs(r.x - x) < (r.w + t.wide) / 2);
        if (show) {
          taken.push({ x, y, w: t.wide });
          t.el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
        }
      }
      t.el.style.display = show ? "" : "none";
    }
  }

  /* ---------- gestes ---------- */
  const pointers = new Map();
  let moved = 0;
  let spread = 0;
  let downAt = 0;
  const radiusPx = () => height / 2 / Math.tan((camera.fov / 2) * D2R) / Math.max(0.35, camera.position.z - 0.85);
  const setZoom = (z) => (zoom = Math.max(1, Math.min(14, z)));
  view.addEventListener("pointerdown", (e) => {
    try {
      view.setPointerCapture(e.pointerId);
    } catch (err) {
      /* pointeur déjà relâché */
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      moved = 0;
      downAt = performance.now();
    }
    spread = 0;
    spinX = spinY = 0;
    $("tip").classList.add("off");
  });
  view.addEventListener("pointermove", (e) => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const now = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, now);
    lastTouch = performance.now();
    if (pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (spread) setZoom(zoom * Math.pow(d / spread, 1.5));
      spread = d;
      moved += 20;
      return;
    }
    const dx = now.x - old.x;
    const dy = now.y - old.y;
    moved += Math.abs(dx) + Math.abs(dy);
    spinY = dx / radiusPx();
    spinX = dy / radiusPx();
    yaw += spinY;
    pitch += spinX;
  });
  function release(e) {
    if (!pointers.delete(e.pointerId)) return;
    spread = 0;
    if (e.type === "pointerup" && pointers.size === 0 && moved < 9 && performance.now() - downAt < 600) tap(e.clientX, e.clientY);
    if (performance.now() - lastTouch > 80) spinX = spinY = 0;
  }
  view.addEventListener("pointerup", release);
  view.addEventListener("pointercancel", release);
  view.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      lastTouch = performance.now();
      setZoom(zoom * Math.exp(-Math.max(-300, Math.min(300, e.deltaY)) * 0.0022));
    },
    { passive: false }
  );

  const ray = new T.Raycaster();
  function tap(x, y) {
    ray.setFromCamera(new T.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    const hit = ray.intersectObject(ball)[0];
    if (!hit) return;
    const p = ball.worldToLocal(hit.point.clone()).normalize();
    const lat = Math.asin(p.y) / D2R;
    const lon = Math.atan2(-p.z, p.x) / D2R;
    const land = current.earth ? countryAt(lat, lon) : null;
    if (mode === "browse") {
      if (current.earth) toast(land || "L'océan", 1800);
      return;
    }
    if (draft) globe.remove(draft.mesh);
    draft = { lat, lon, mesh: footprint(lat, lon, amount) };
    globe.add(draft.mesh);
    $("where").textContent = `Ta trace sur ${current.name.replace(/^La /, "la ")}${current.earth ? ` : ${land || "en pleine mer"}` : ""}`;
    setMode("sheet");
    // on amène l'endroit choisi face à soi
    spinX = spinY = 0;
    const targetYaw = -Math.PI / 2 - lon * D2R;
    glide = { pitch: lat * D2R, yaw: yaw + Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw)) };
  }
  let glide = null;

  /* ---------- panneaux ---------- */
  function setMode(m) {
    mode = m;
    $("dock").hidden = m !== "browse";
    $("pick").hidden = m !== "pick";
    $("sheet").hidden = m !== "sheet";
    $("tip").classList.toggle("off", m !== "browse");
    $("tip").hidden = m === "sheet";
    resize();
  }
  function cancel() {
    if (draft) globe.remove(draft.mesh);
    draft = null;
    glide = null;
    setMode("browse");
  }
  let timer = 0;
  function toast(text, ms) {
    $("toast").textContent = text;
    $("toast").hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => ($("toast").hidden = true), ms || 5000);
  }
  function setAmount(eur) {
    amount = Math.max(1, Math.min(999, Math.round(eur) || 1));
    $("send").textContent = `Valider ma trace · ${amount} €`;
    if (draft) place(draft.mesh, vec(draft.lat, draft.lon), amount);
  }
  $("leave").addEventListener("click", () => setMode("pick"));
  $("pick-cancel").addEventListener("click", cancel);
  $("close").addEventListener("click", cancel);
  $("amounts").addEventListener("click", (e) => {
    const b = e.target.closest("[data-eur]");
    if (!b) return;
    for (const x of $("amounts").children) x.classList.toggle("on", x === b);
    $("other").value = "";
    setAmount(Number(b.dataset.eur));
  });
  $("other").addEventListener("input", (e) => {
    if (!e.target.value) return;
    for (const x of $("amounts").children) x.classList.toggle("on", x === e.target);
    setAmount(Number(e.target.value));
  });
  $("sheet").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("who").value.trim().slice(0, 24);
    if (!draft || !name) return $("who").focus();
    const trace = { planet: current.id, lat: +draft.lat.toFixed(3), lon: +draft.lon.toFixed(3), name, amount };
    if (PAY_URL) {
      window.location.href = `${PAY_URL}?client_reference_id=${encodeURIComponent(`${trace.planet}_${Math.round(trace.lat * 1000)}_${Math.round(trace.lon * 1000)}`)}`;
      return;
    }
    saved.push(trace);
    try {
      localStorage.setItem("lookmiz_traces", JSON.stringify(saved.slice(-50)));
    } catch (err) {
      /* stockage indisponible */
    }
    $("who").blur();
    cancel();
    buildTraces();
    buildLabels();
    toast("Voici ta trace ! Le paiement n'est pas encore branché : rien n'a été débité et elle n'est visible que sur ton appareil.", 8000);
  });
  $("pay-note").hidden = !!PAY_URL;
  $("about").addEventListener("click", () => ($("credits").hidden = false));
  $("credits-close").addEventListener("click", () => ($("credits").hidden = true));

  for (const p of PLANETS) {
    const b = document.createElement("button");
    b.type = "button";
    b.role = "tab";
    b.dataset.id = p.id;
    if (p.ring) b.className = "ringed";
    b.innerHTML = `<i style="--a:${p.dot[0]};--b:${p.dot[1]}"></i>${p.short}`;
    b.addEventListener("click", () => choose(p));
    $("planets").appendChild(b);
  }

  let before = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - before) / 1000);
    before = now;
    if (!pointers.size) {
      if (glide) {
        const k = 1 - Math.pow(0.002, dt);
        yaw += (glide.yaw - yaw) * k;
        pitch += (glide.pitch - pitch) * k;
        if (Math.abs(glide.yaw - yaw) + Math.abs(glide.pitch - pitch) < 0.002) glide = null;
      } else {
        yaw += spinY;
        pitch += spinX;
        const slow = Math.pow(0.04, dt);
        spinX *= slow;
        spinY *= slow;
        if (mode === "browse" && now - lastTouch > 3500) yaw += (dt * 0.09) / zoom;
      }
    }
    pitch = Math.max(-1.45, Math.min(1.45, pitch));
    globe.rotation.set(pitch, yaw, 0);
    const near = current.ring ? 1.6 : 1.3;
    const wanted = Math.max(near, 1 + (baseDistance - 1) / zoom);
    camera.position.z += (wanted - camera.position.z) * (1 - Math.pow(0.0005, dt));
    camera.lookAt(0, 0, 0);
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    placeLabels();
    requestAnimationFrame(frame);
  }

  window.addEventListener("resize", resize);
  choose(PLANETS[0]);
  camera.position.z = baseDistance;
  requestAnimationFrame(frame);
  window.Monde = { choose: (id) => choose(PLANETS.find((p) => p.id === id)), state: () => ({ id: current.id, zoom, mode, loaded: cache.has(current.id), traces: saved.length }), setZoom, tap: (x, y) => tap(x, y), diag: () => ({ cam: camera.position.z, yaw, pitch, w: width, h: height }) };
})();
