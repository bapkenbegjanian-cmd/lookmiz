// Planètes entières en 3D : on les tourne, on zoome jusqu'aux détails, et on y laisse sa trace.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  if (!window.THREE) {
    $("loading").textContent = "Le site n'a pas pu se charger. Vérifie ta connexion puis recharge la page.";
    return;
  }
  const T = window.THREE;
  const D2R = Math.PI / 180;

  // RADIO : actif depuis l'accord avec la station (confirmé le 4/12/2026). Remettre à false si elle ne transmet plus.
  const RADIO_LIVE = true;
  const RADIO = RADIO_LIVE
    ? {
        explain: "Ton empreinte dorée y apparaîtra. Après le paiement, notre station radio partenaire émettra un signal avec ton nom et les coordonnées de cet endroit.",
        note: "Signal radio compris : après le paiement, notre station partenaire émet le nom et les coordonnées de la trace.",
        info: "Chaque trace payée donne aussi lieu à l'émission, par notre station radio partenaire, d'un signal portant le nom affiché et les coordonnées de l'endroit choisi, qui lui sont communiqués pour cela. Le geste est symbolique : aucune réception n'est garantie.",
        footer: "lookmiz.com",
      }
    : {
        explain: "Ton empreinte dorée y apparaîtra, rejointe par des ondes radio animées. La vraie transmission radio est en préparation, elle n'est pas encore active.",
        note: "Ondes radio : animation pour l'instant. La transmission réelle par une station est en préparation et n'est pas encore comprise dans le prix.",
        info: "La transmission radio réelle est en préparation : elle n'est pas encore active et n'est pas comprise dans le prix. Les ondes affichées sont une animation.",
        footer: "lookmiz.com  ·  animation",
      };

  // sans la connexion sécurisée, le navigateur bloque le paiement : on y renvoie toujours
  if (location.protocol === "http:" && /(^|\.)lookmiz\.com$/.test(location.hostname)) location.replace("https://lookmiz.com" + location.pathname + location.search);

  // Serveur des traces et du paiement (tant que le paiement est fermé, rien n'est débité)
  const API = "https://lookmiz-traces-82564579505.europe-west1.run.app";

  /* ================= sources d'images ================= */
  const TREK = "https://trek.nasa.gov/tiles";
  const WIKI = "https://upload.wikimedia.org/wikipedia/commons";
  const EARTH = "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=BlueMarble_ShadedRelief_Bathymetry&CRS=EPSG:4326&BBOX=-90,-180,90,180&FORMAT=image/jpeg";
  const SENTINEL = "https://tiles.maps.eox.at/wms?service=WMS&request=GetMap&version=1.1.1&layers=s2cloudless&styles=&srs=EPSG:4326&width=256&height=256&format=image/jpeg";
  const GLOBE_PKG = "https://cdn.jsdelivr.net/npm/three-globe@2.31.0/example/img";
  const NE = "https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson";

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
  async function mosaic(path, level, ext) {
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
          const img = await loadImage(`${TREK}/${path}/1.0.0/default/default028mm/${level}/${y}/${x}.${ext || "jpg"}`);
          if (img) g.drawImage(img, x * 256, y * 256, 256, 256);
          else missing++;
        }
      })
    );
    return missing > (cols * rows) / 4 ? null : cv;
  }
  function bands(colors) {
    const cv = canvas(1024, 512);
    const g = cv.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 512);
    colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c));
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);
    return cv;
  }
  const rocky = (path, max, dem, bump) => ({
    first: () => mosaic(path, 2),
    better: () => mosaic(path, 3),
    tiles: { max, url: (l, x, y) => `${TREK}/${path}/1.0.0/default/default028mm/${l}/${y}/${x}.jpg` },
    height: () => mosaic(dem, 2, "png"),
    bump,
  });
  const photo = (file) => ({ first: () => loadImage(`${WIKI}/${file}`) });

  const PLANETS = [
    {
      id: "terre", name: "La Terre", short: "Terre", dot: ["#9fd4ff", "#1f5fae"], atmo: [0.35, 0.65, 1.0, 0.9], view: [30, 12], minAlt: 0.0022, earth: true, bump: 0.01,
      fallback: ["#e8f4ff", "#2d6fb5", "#e8f4ff"],
      tiles: {
        max: 13,
        url: (l, x, y) => {
          const s = 180 / 2 ** l;
          return `${SENTINEL}&bbox=${-180 + x * s},${90 - (y + 1) * s},${-180 + (x + 1) * s},${90 - y * s}`;
        },
      },
      height: () => loadImage(`${GLOBE_PKG}/earth-topology.png`),
    },
    {
      id: "lune", name: "La Lune", short: "Lune", dot: ["#ffffff", "#8d919c"], view: [5, 0], minAlt: 0.05, gain: 1.28, fallback: ["#999", "#777"],
      ...rocky("Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02", 8, "Moon/EQ/LRO_LOLA_DEM_Global_128ppd_v04", 0.05),
      places: [["Tycho", -43.3, -11.4], ["Copernic", 9.6, -20.1], ["Mer de la Tranquillité", 8.5, 31.4], ["Mer des Pluies", 32.8, -15.6], ["Océan des Tempêtes", 18.4, -57.4], ["Apollo 11", 0.67, 23.47], ["Mer des Crises", 17, 59.1], ["Platon", 51.6, -9.4], ["Clavius", -58.4, -14.4], ["Aristarque", 23.7, -47.4], ["Mer de la Sérénité", 28, 17.5], ["Pôle Sud", -89, 0], ["Apollo 17", 20.2, 30.8], ["Face cachée : Tsiolkovski", -20.4, 129.1]],
    },
    {
      id: "mars", name: "Mars", short: "Mars", dot: ["#ffb08a", "#a8431f"], atmo: [1.0, 0.55, 0.35, 0.42], view: [-5, -70], minAlt: 0.06, gain: 1.12, fallback: ["#d99", "#a52"],
      ...rocky("Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m", 7, "Mars/EQ/mola128_mola64_merge_90Nto90S_SimpleC_clon0", 0.04),
      places: [["Olympus Mons", 18.7, -133.8], ["Valles Marineris", -13.9, -59.2], ["Robot Curiosity", -5.4, 137.4], ["Robot Perseverance", 18.4, 77.5], ["Bassin Hellas", -42.4, 70.5], ["Tharsis", 1, -112], ["Syrtis Major", 8.4, 69.5], ["Pôle Nord", 87, 0], ["Elysium Mons", 25, 147.2]],
    },
    {
      id: "mercure", name: "Mercure", short: "Mercure", dot: ["#e6ded4", "#77706a"], view: [5, -60], minAlt: 0.06, gain: 1.18, fallback: ["#aaa", "#777"],
      ...rocky("Mercury/EQ/Mercury_MESSENGER_MDIS_Basemap_LOI_Mosaic_Global_166m", 7, "Mercury/EQ/Mercury_Messenger_USGS_DEM_Global_665m_v2", 0.03),
      places: [["Bassin Caloris", 31.5, 162.7], ["Kuiper", -11.3, -31.2], ["Hokusai", 57.8, 16.8], ["Rachmaninoff", 27.6, 57.6], ["Beethoven", -20.8, -123.6]],
    },
    {
      id: "venus", name: "Vénus", short: "Vénus", dot: ["#fff6dc", "#cdb27c"], atmo: [1.0, 0.9, 0.66, 0.7], view: [5, 0], minAlt: 0.55, fallback: ["#e8cf9a", "#f3e3b8", "#d9b878"],
      tint: [0.9, 0.845, 0.71, 0.66], tintMid: 0.66, // à l'œil, Vénus est presque unie, d'un blanc jaunâtre
      ...photo("6/63/Solarsystemscope_texture_2k_venus_atmosphere.jpg"),
    },
    {
      id: "jupiter", name: "Jupiter", short: "Jupiter", dot: ["#f6e2c2", "#a8754f"], atmo: [0.95, 0.8, 0.6, 0.36], view: [4, 0], minAlt: 0.35, fallback: ["#b98", "#eed", "#a76", "#eed", "#b98", "#eed", "#987"],
      ...photo("b/be/Solarsystemscope_texture_2k_jupiter.jpg"),
    },
    {
      id: "saturne", name: "Saturne", short: "Saturne", dot: ["#f6e8b8", "#a98f55"], atmo: [0.95, 0.85, 0.6, 0.32], view: [22, 0], minAlt: 0.6, ring: true, fallback: ["#bda", "#eddcaa", "#c9ae78", "#eddcaa"],
      ...photo("e/ea/Solarsystemscope_texture_2k_saturn.jpg"),
    },
    {
      id: "uranus", name: "Uranus", short: "Uranus", dot: ["#e2fdfd", "#68b4bb"], atmo: [0.6, 0.95, 0.95, 0.5], view: [10, 0], minAlt: 0.4, fallback: ["#bee", "#8cd"],
      ...photo("9/95/Solarsystemscope_texture_2k_uranus.jpg"),
    },
    {
      id: "neptune", name: "Neptune", short: "Neptune", dot: ["#dbf0f8", "#5f93bd"], atmo: [0.55, 0.78, 1.0, 0.55], view: [10, 0], minAlt: 0.4, fallback: ["#8bd", "#69b"],
      tint: [0.55, 0.74, 0.85, 0.74], tintMid: 0.36, // la vraie couleur est un bleu pâle, proche d'Uranus
      ...photo("1/1e/Solarsystemscope_texture_2k_neptune.jpg"),
    },
  ];

  /* ================= la Terre : pays et villes ================= */
  let countries = null;
  let countryJob = null;
  const loadCountries = () =>
    countryJob ||
    (countryJob = fetch(`${NE}/ne_50m_admin_0_countries.geojson`)
      .then((r) => r.json())
      .then((json) => {
        countries = json.features.map((f) => ({
          name: f.properties.NAME_FR || f.properties.NAME,
          lat: f.properties.LABEL_Y,
          lon: f.properties.LABEL_X,
          rank: f.properties.LABELRANK,
          polys: f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates,
        }));
        return countries;
      })
      .catch(() => {
        countryJob = null;
        return null;
      }));
  const cityJobs = {};
  function loadCities(which) {
    return (
      cityJobs[which] ||
      (cityJobs[which] = fetch(`${NE}/${which === 50 ? "ne_50m_populated_places" : "ne_10m_populated_places_simple"}.geojson`)
        .then((r) => r.json())
        .then((json) =>
          json.features.map((f) => {
            const p = f.properties;
            return { name: p.NAME_FR || p.name || p.NAME, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], rank: p.SCALERANK ?? p.scalerank };
          })
        )
        .catch(() => []))
    );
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

  /* ================= scène 3D ================= */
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
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const SUN = new T.Vector3(-0.55, 0.38, 0.74).normalize(); // lumière venant de face et d'un côté : la planète reste entière

  let stars;
  {
    const n = 1500;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new T.Vector3().randomDirection().multiplyScalar(150);
      if (v.z > 40) v.z = -v.z;
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    stars = new T.Points(geo, new T.PointsMaterial({ color: 0xdfe6ff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.75 }));
    scene.add(stars);
  }

  const globe = new T.Group();
  scene.add(globe);

  function texture(source, opts = {}) {
    let img = source;
    if ((img.width || 0) > maxSize) {
      const small = canvas(maxSize, maxSize / 2);
      small.getContext("2d").drawImage(img, 0, 0, small.width, small.height);
      img = small;
    }
    const t = new T.Texture(img);
    if (opts.data) {
      t.generateMipmaps = false;
      t.minFilter = T.LinearFilter;
    } else t.anisotropy = Math.min(8, maxAniso);
    if (!opts.clamp) t.wrapS = T.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  }
  const flat = (color) => {
    const cv = canvas(4, 2);
    const g = cv.getContext("2d");
    g.fillStyle = color;
    g.fillRect(0, 0, 4, 2);
    return texture(cv, { data: true });
  };

  const shared = {
    heightMap: { value: flat("#000") },
    nightMap: { value: flat("#000") },
    ringMap: { value: flat("rgba(0,0,0,0)") },
    hasHeight: { value: 0 },
    hasRing: { value: 0 },
    bump: { value: 0 },
    gain: { value: 1 },
    night: { value: 0 },
    atmo: { value: new T.Vector4() },
    tint: { value: new T.Vector4() },
    tintMid: { value: 0.5 },
    sunView: { value: SUN },
    sunLocal: { value: new T.Vector3().copy(SUN) },
    baseMap: { value: flat("#000") },
    waterMap: { value: flat("#000") },
    glint: { value: 0 },
  };

  const VERT = `varying vec2 vUv;varying vec3 vN;varying vec3 vP;varying vec3 vO;varying vec3 vE;varying vec3 vNo;
void main(){vUv=uv;vO=position;vec3 n=normalize(position);vec3 e=cross(vec3(0.,1.,0.),n);if(length(e)<1e-4)e=vec3(1.,0.,0.);e=normalize(e);
vN=normalize(normalMatrix*n);vE=normalMatrix*e;vNo=normalMatrix*cross(n,e);vec4 p=modelViewMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*p;}`;
  const FRAG = `uniform sampler2D map,heightMap,nightMap,ringMap,baseMap,waterMap;uniform float hasHeight,hasRing,bump,gain,night,tintMid,seaFix,glint;uniform vec4 atmo,tint,frame;uniform vec3 sunView,sunLocal;
varying vec2 vUv;varying vec3 vN;varying vec3 vP;varying vec3 vO;varying vec3 vE;varying vec3 vNo;
void main(){
vec3 n=normalize(vN);float facing=max(dot(n,normalize(-vP)),0.);vec3 o=normalize(vO);
vec2 g=vec2(atan(-o.z,o.x)/6.2831853+.5,asin(clamp(o.y,-1.,1.))/3.14159265+.5);
vec3 col=texture2D(map,vUv).rgb;
if(seaFix>.5){vec2 w=frame.xy+vUv*frame.zw;float blue=smoothstep(0.,.025,col.b-col.r)*(1.-smoothstep(.36,.48,max(col.r,max(col.g,col.b))));col=mix(col,texture2D(baseMap,w).rgb,blue*smoothstep(.35,.8,texture2D(waterMap,w).r));}
if(tint.a>0.){float lum=dot(col,vec3(.3,.59,.11));col=mix(col,tint.rgb*(1.+(lum-tintMid)*.75),tint.a);}
float relief=1.;
if(hasHeight>.5){vec2 d=vec2(1./2048.,1./1024.);
float hl=texture2D(heightMap,g-vec2(d.x,0.)).r,hr=texture2D(heightMap,g+vec2(d.x,0.)).r,hd=texture2D(heightMap,g-vec2(0.,d.y)).r,hu=texture2D(heightMap,g+vec2(0.,d.y)).r;
float cl=max(sqrt(1.-o.y*o.y),.25);
vec2 s=vec2((hr-hl)/(2.*d.x)/(6.2831853*cl),(hu-hd)/(2.*d.y)/3.14159265)*bump;
vec3 bn=normalize(n-s.x*normalize(vE)-s.y*normalize(vNo));
relief=clamp(1.+1.8*(dot(bn,sunView)-dot(n,sunView)),.38,1.7);}
float sun=max(dot(n,sunView),0.);
vec3 c=col*gain*(.36+.8*sun)*(.62+.38*sqrt(facing))*relief;
if(hasRing>.5&&abs(sunLocal.y)>.001){float t=-o.y/sunLocal.y;if(t>0.){vec3 q=o+t*sunLocal;float r=length(q.xz);if(r>1.239&&r<2.33){c*=1.-.62*texture2D(ringMap,vec2((r-1.239)/1.091,.5)).a;}}}
if(glint>.5){float w=texture2D(waterMap,g).r;float s=max(dot(n,normalize(sunView+normalize(-vP))),0.);c+=vec3(1.,.88,.66)*(pow(s,90.)*.5+pow(s,14.)*.1)*smoothstep(.4,.85,w)*(1.-night);}
if(night>.001){vec3 lights=texture2D(nightMap,g).rgb;vec3 dark=col*.075+pow(lights,vec3(1.2))*1.75;c=mix(c,dark,night);}
c+=atmo.rgb*pow(1.-facing,2.6)*atmo.a*(1.-.72*night);
gl_FragColor=vec4(c,1.);}`;
  const surfaceMaterial = (map, extra, patch) =>
    new T.ShaderMaterial({ uniforms: { ...shared, map: { value: map }, seaFix: { value: patch && patch.sea ? 1 : 0 }, frame: { value: (patch && patch.frame) || new T.Vector4() } }, vertexShader: VERT, fragmentShader: FRAG, ...extra });

  const blank = texture(bands(["#26314f", "#141b30"]));
  const surface = surfaceMaterial(blank);
  const ball = new T.Mesh(new T.SphereGeometry(1, 160, 120), surface);
  globe.add(ball);

  const halo = new T.Mesh(
    new T.SphereGeometry(1.13, 96, 64),
    new T.ShaderMaterial({
      uniforms: { atmo: shared.atmo, night: shared.night },
      vertexShader: VERT,
      fragmentShader: "uniform vec4 atmo;uniform float night;varying vec3 vN;varying vec3 vP;void main(){float d=abs(dot(normalize(vN),normalize(-vP)));float a=pow(clamp(d/.47,0.,1.),2.2)*atmo.a*(1.-.6*night);gl_FragColor=vec4(atmo.rgb*a,a);}",
      side: T.BackSide,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
  );
  scene.add(halo);

  /* nuages de la Terre */
  const cloudMat = new T.ShaderMaterial({
    uniforms: { map: { value: flat("#000") }, opacity: { value: 0 }, night: shared.night, sunView: shared.sunView },
    vertexShader: VERT,
    fragmentShader: "uniform sampler2D map;uniform float opacity,night;uniform vec3 sunView;varying vec2 vUv;varying vec3 vN;void main(){float a=texture2D(map,vUv).r;float s=max(dot(normalize(vN),sunView),0.);gl_FragColor=vec4(vec3(.5+.62*s)*(1.-.88*night),a*opacity*(1.-.55*night));}",
    transparent: true,
    depthWrite: false,
  });
  const clouds = new T.Mesh(new T.SphereGeometry(1.007, 128, 96), cloudMat);
  clouds.renderOrder = 30;
  globe.add(clouds);

  /* frontières : des traits nets à tous les niveaux de zoom */
  const borders = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
  borders.renderOrder = 20;
  globe.add(borders);
  const vec = (lat, lon, r = 1) => new T.Vector3(Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.sin(lat * D2R), -Math.cos(lat * D2R) * Math.sin(lon * D2R)).multiplyScalar(r);
  loadCountries().then((list) => {
    if (!list) return;
    const pts = [];
    for (const c of list)
      for (const poly of c.polys)
        for (const ring of poly)
          for (let i = 1; i < ring.length; i++) {
            const [a, b] = [ring[i - 1], ring[i]];
            if (Math.abs(a[0]) > 179.9 && Math.abs(b[0]) > 179.9) continue;
            const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8));
            for (let s = 0; s < steps; s++) {
              for (const k of [s / steps, (s + 1) / steps]) {
                const v = vec(a[1] + (b[1] - a[1]) * k, a[0] + (b[0] - a[0]) * k, 1.00004);
                pts.push(v.x, v.y, v.z);
              }
            }
          }
    borders.geometry.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
    borders.geometry.computeBoundingSphere();
  });

  /* anneaux de Saturne, avec leurs vraies proportions et l'ombre de la planète */
  const ringCanvas = (() => {
    const cv = canvas(2048, 4);
    const g = cv.getContext("2d");
    const noise = (i) => {
      const x = Math.sin(i * 127.1) * 43758.5453;
      return x - Math.floor(x);
    };
    for (let x = 0; x < 2048; x++) {
      const r = 1.239 + (1.091 * x) / 2047; // en rayons de Saturne
      let a = 0;
      let c = [0, 0, 0];
      if (r < 1.527) [a, c] = [0.1 + 0.12 * noise(x >> 3) + (r - 1.239) * 0.2, [128, 112, 96]];
      else if (r < 1.74) [a, c] = [0.62 + 0.25 * noise(x >> 2), [196, 175, 140]];
      else if (r < 1.951) [a, c] = [0.86 + 0.12 * noise(x >> 1), [230, 214, 180]];
      else if (r < 2.027) [a, c] = [0.05 + 0.12 * noise(x >> 2), [150, 138, 120]];
      else if (r > 2.2135 && r < 2.2205) a = 0.03;
      else if (r < 2.269) [a, c] = [0.62 + 0.16 * noise(x >> 2), [208, 194, 168]];
      else if (r > 2.321 && r < 2.329) [a, c] = [0.45, [214, 204, 186]];
      const l = 0.9 + 0.2 * noise(x);
      g.fillStyle = `rgba(${c.map((v) => Math.min(255, Math.round(v * l))).join(",")},${Math.min(1, a)})`;
      g.fillRect(x, 0, 1, 4);
    }
    return cv;
  })();
  shared.ringMap.value = texture(ringCanvas, { clamp: true });
  const ring = (() => {
    const geo = new T.RingGeometry(1.239, 2.33, 256, 1);
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - 1.239) / 1.091, 0.5);
    geo.rotateX(-Math.PI / 2);
    const m = new T.Mesh(
      geo,
      new T.ShaderMaterial({
        uniforms: { map: shared.ringMap, sunLocal: shared.sunLocal },
        vertexShader: "varying vec2 vUv;varying vec3 vO;void main(){vUv=uv;vO=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "uniform sampler2D map;uniform vec3 sunLocal;varying vec2 vUv;varying vec3 vO;void main(){vec4 t=texture2D(map,vUv);float b=dot(vO,sunLocal);float d=b*b-dot(vO,vO)+1.;float shade=(d>0.&&-b-sqrt(d)>0.)?.22:1.;gl_FragColor=vec4(t.rgb*shade,t.a);}",
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
      })
    );
    globe.add(m);
    return m;
  })();

  /* ================= zoom détaillé : morceaux d'images posés sur le globe ================= */
  const tiles = new Map();
  let queue = [];
  let active = 0;
  let needed = new Set();
  function pump() {
    while (active < 6 && queue.length) {
      const t = queue.shift();
      if (t.state !== "wait") continue;
      t.state = "load";
      active++;
      loadImage(t.url).then((img) => {
        active--;
        if (tiles.get(t.key) !== t) return pump();
        if (!img) t.state = "fail";
        else {
          const s = 180 / 2 ** t.level;
          const geo = new T.SphereGeometry(1 + t.level * 3e-7, 20, 20, t.x * s * D2R, s * D2R, t.y * s * D2R, s * D2R);
          const patch = { sea: t.planet === "terre", frame: new T.Vector4((t.x * s) / 360, 1 - ((t.y + 1) * s) / 180, s / 360, s / 180) };
          const mat = surfaceMaterial(texture(img, { clamp: true }), { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -t.level }, patch);
          t.mesh = new T.Mesh(geo, mat);
          t.mesh.renderOrder = t.level;
          t.mesh.visible = current.id === t.planet;
          t.state = "ok";
          globe.add(t.mesh);
        }
        pump();
      });
    }
  }
  function dropTile(t) {
    if (t.mesh) {
      globe.remove(t.mesh);
      t.mesh.geometry.dispose();
      t.mesh.material.uniforms.map.value.dispose();
      t.mesh.material.dispose();
    }
    tiles.delete(t.key);
  }
  const ray = new T.Raycaster();
  const unit = new T.Sphere(new T.Vector3(), 1);
  // lieu du globe vu à un point de l'écran
  function pickSphere(x, y) {
    ray.setFromCamera(new T.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    const hit = ray.ray.intersectSphere(unit, new T.Vector3());
    if (!hit) return null;
    const p = globe.worldToLocal(hit).normalize();
    return { lat: Math.asin(Math.max(-1, Math.min(1, p.y))) / D2R, lon: Math.atan2(-p.z, p.x) / D2R };
  }
  let stamp = 0;
  function selectTiles() {
    const p = current;
    needed = new Set();
    let level = 0;
    const alt = camera.position.z - 1;
    if (p.tiles) {
      const degPx = (2 * Math.tan((camera.fov / 2) * D2R) * alt) / height / D2R;
      level = Math.min(p.tiles.max, Math.ceil(Math.log2(180 / (256 * degPx)) - 0.45));
    }
    const center = level >= 4 ? pickSphere(width / 2, (top + bottom) / 2) : null;
    if (center) {
      stamp++;
      const reach = Math.min(80, (alt * Math.tan((camera.fov / 2) * D2R) * 1.2) / D2R);
      // morceaux couvrant la vue à un niveau de détail donné (null s'il y en aurait trop)
      const cover = (l) => {
        const s = 180 / 2 ** l;
        const wide = Math.min(179, (reach * Math.max(0.6, camera.aspect * 1.15)) / Math.max(0.15, Math.cos(center.lat * D2R)));
        const y1 = Math.max(0, Math.floor((90 - center.lat - reach) / s));
        const y2 = Math.min(2 ** l - 1, Math.floor((90 - center.lat + reach) / s));
        const x1 = Math.floor((center.lon + 180 - wide) / s);
        const x2 = Math.floor((center.lon + 180 + wide) / s);
        if ((x2 - x1 + 1) * (y2 - y1 + 1) > 48) return null;
        const list = [];
        const cols = 2 ** (l + 1);
        for (let y = y1; y <= y2; y++)
          for (let x = x1; x <= x2; x++) list.push({ level: l, x: ((x % cols) + cols) % cols, y, d: Math.hypot((x + 0.5) * s - 180 - center.lon, 90 - (y + 0.5) * s - center.lat) });
        return list.sort((a, b) => a.d - b.d);
      };
      let list = null;
      while (level >= 4 && !(list = cover(level))) level--;
      // d'abord quelques grands morceaux (vite chargés), puis les détails
      const wanted = [...((level >= 7 && cover(level - 3)) || []), ...(list || [])];
      queue = [];
      for (const q of wanted) {
        const key = `${p.id}/${q.level}/${q.x}/${q.y}`;
        needed.add(key);
        let t = tiles.get(key);
        if (!t) {
          t = { key, planet: p.id, level: q.level, x: q.x, y: q.y, url: p.tiles.url(q.level, q.x, q.y), state: "wait" };
          tiles.set(key, t);
        }
        t.used = stamp;
        if (t.state === "wait") queue.push(t);
      }
    } else queue = [];
    for (const t of tiles.values()) {
      if (t.mesh) t.mesh.visible = t.planet === p.id && level >= 4 && t.level <= level;
      if (t.state === "wait" && !needed.has(t.key)) tiles.delete(t.key);
    }
    if (tiles.size > 240) [...tiles.values()].filter((t) => !needed.has(t.key) && t.state !== "load").sort((a, b) => a.used - b.used).slice(0, tiles.size - 200).forEach(dropTile);
    pump();
  }

  /* ================= traces ================= */
  function footTexture(light, dark, edge) {
    const cv = canvas(128, 256);
    const g = cv.getContext("2d");
    const sole = new Path2D("M64 8 C104 8 118 46 114 92 C111 124 96 132 96 156 C96 170 106 184 104 206 C102 236 86 248 62 248 C38 248 24 236 22 206 C20 184 32 170 32 154 C32 132 16 122 14 90 C10 44 26 8 64 8 Z");
    g.shadowColor = "rgba(0,0,0,.85)";
    g.shadowBlur = 12;
    const grad = g.createLinearGradient(0, 0, 128, 256);
    grad.addColorStop(0, light);
    grad.addColorStop(1, dark);
    g.fillStyle = grad;
    g.fill(sole);
    g.shadowBlur = 0;
    g.save();
    g.clip(sole);
    g.fillStyle = "rgba(30,20,0,.45)";
    for (const y of [40, 62, 84, 106, 184, 204, 224]) g.fillRect(14, y, 100, 8);
    g.restore();
    g.strokeStyle = edge;
    g.lineWidth = 6;
    g.stroke(sole);
    const t = new T.CanvasTexture(cv);
    t.anisotropy = 4;
    return t;
  }
  const footGeo = new T.PlaneGeometry(1, 2);
  const footMat = (map, opacity) => new T.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false });
  const footImage = footTexture("#fff0bd", "#d39a2f", "#5a3d05");
  const GOLD = footMat(footImage, 1);
  const sprite = (draw) => {
    const cv = canvas(128, 128);
    draw(cv.getContext("2d"));
    return new T.CanvasTexture(cv);
  };
  const radial = (g, stops) => {
    const r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    stops.forEach(([k, c]) => r.addColorStop(k, c));
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  };
  // lueur dorée autour de chaque empreinte
  const glowMat = new T.MeshBasicMaterial({ map: sprite((g) => radial(g, [[0, "rgba(255,230,160,.9)"], [0.38, "rgba(255,196,96,.32)"], [1, "rgba(255,180,80,0)"]])), transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  // étoile argentée des grandes figures
  const STAR = new T.MeshBasicMaterial({
    map: sprite((g) => {
      radial(g, [[0, "rgba(220,232,255,.8)"], [0.45, "rgba(170,195,255,.18)"], [1, "rgba(150,180,255,0)"]]);
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const r = i % 2 ? 9 : i % 4 ? 38 : 52;
        g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
      }
      g.closePath();
      g.fillStyle = "#fff";
      g.shadowColor = "rgba(0,0,0,.7)";
      g.shadowBlur = 7;
      g.fill();
    }),
    transparent: true,
    depthWrite: false,
  });
  const glowGeo = new T.PlaneGeometry(3.2, 4);
  const starGeo = new T.PlaneGeometry(1.8, 1.8);
  // empreintes volontairement petites : il doit rester de la place pour beaucoup de monde
  const sizeFor = (eur) => Math.min(0.036, 0.0075 * (1 + Math.log2(Math.max(1, eur)) * 0.42));

  function footprint(t) {
    const m = new T.Mesh(t.legend ? starGeo : footGeo, t.legend ? STAR : GOLD);
    const n = vec(t.lat, t.lon);
    let east = new T.Vector3(0, 1, 0).cross(n);
    if (east.lengthSq() < 1e-6) east = new T.Vector3(1, 0, 0);
    east.normalize();
    m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(east, n.clone().cross(east), n));
    if (!t.legend) {
      m.rotateZ(((t.lon * 7 + t.lat * 13) % 40) * D2R - 20 * D2R);
      const light = new T.Mesh(glowGeo, glowMat);
      light.position.z = -0.01;
      light.renderOrder = 39;
      m.add(light);
    }
    m.renderOrder = 40;
    m.userData = { n, trace: t };
    return m;
  }
  const traces = new T.Group();
  globe.add(traces);
  // l'empreinte garde à peu près la même taille à l'écran quand on s'approche
  function fit(m) {
    const alt = camera.position.z - 1;
    const s = (m.userData.trace.legend ? 0.028 : sizeFor(m.userData.trace.amount)) * Math.min(1, Math.pow(alt / 2.6, 0.93));
    m.scale.set(s, s, s);
    m.position.copy(m.userData.n).multiplyScalar(1 + Math.max(2e-5, Math.min(0.0085, alt * 0.03)));
  }

  const read = (key, empty) => {
    try {
      return JSON.parse(localStorage.getItem(key)) || empty;
    } catch (e) {
      return empty;
    }
  };
  const write = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* stockage indisponible */
    }
  };
  const valid = (t) => t && Number.isFinite(t.lat) && Number.isFinite(t.lon);
  let trials = read("lookmiz_traces", []).filter(valid); // traces non payées (tant que le paiement est fermé)
  let bought = read("lookmiz_mine", []).filter(valid); // traces payées depuis cet appareil, avec leur code de suppression
  let pending = read("lookmiz_pending", null); // paiement parti, pas encore confirmé
  if (!valid(pending) || Date.now() - pending.at > 7 * 86400000) pending = null;
  let paid = [];
  let payLink = null;
  const arriving = () => (pending && pending.back ? pending : null);
  const isMine = (t) => t === pending || trials.includes(t) || bought.some((m) => m.ref === t.ref);
  const samePlace = (a, b) => a.planet === b.planet && Math.abs(a.lat - b.lat) < 0.002 && Math.abs(a.lon - b.lon) < 0.002;
  // mes traces pas encore payées (visibles de moi seul) ; cachées pendant que leur paiement est en cours
  const unpaid = () => trials.filter((t) => !(arriving() && samePlace(t, pending)));
  const myTraces = () => [...(arriving() ? [pending] : []), ...bought, ...unpaid()];
  const legends = window.LEGENDES || [];
  function tracesOf(id) {
    return [arriving(), ...unpaid(), ...paid, ...legends].filter((t) => t && t.planet === id);
  }

  /* ================= état, caméra ================= */
  let current = PLANETS[0];
  let pitch = 0;
  let yaw = 0;
  let zoom = 1;
  let spinX = 0;
  let spinY = 0;
  let lastTouch = 0;
  let mode = "browse"; // browse | pick | sheet
  let draft = null;
  let owned = null; // ma trace ouverte
  let moving = null; // ma trace en train d'être déplacée
  let intro = 0; // fin de l'arrivée en douceur
  let amount = 5;
  let width = 0;
  let height = 0;
  let baseDistance = 6;
  let top = 96;
  let bottom = 500;
  let glide = null;
  let night = 0;
  let nightWanted = 0;
  let cloudSpin = 0;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const panel = $(mode === "sheet" ? "sheet" : mode === "pick" ? "pick" : "dock");
    top = mode === "sheet" ? 24 : height < 700 ? 90 : 122;
    bottom = height - (panel.offsetHeight || 220);
    const tan = Math.tan((camera.fov / 2) * D2R);
    const free = Math.max(0.28, (bottom - top) / height);
    const r = current.ring ? 2.36 : 1.08;
    baseDistance = Math.max(r / (tan * camera.aspect * 0.96), r / (tan * free));
    camera.setViewOffset(width, height, 0, height / 2 - (top + bottom) / 2, width, height);
    camera.updateProjectionMatrix();
    setZoom(zoom);
    // boutons dans les coins libres sous la planète
    $("tools").style.top = `${bottom - 92}px`;
    $("night").style.top = `${bottom - 40}px`;
  }
  const maxZoom = () => Math.max(1, (baseDistance - 1) / current.minAlt);
  function setZoom(z) {
    zoom = Math.max(1, Math.min(maxZoom(), z));
  }

  const cache = new Map();
  const heights = new Map();
  async function textureFor(p, update) {
    if (cache.has(p.id)) return update(cache.get(p.id));
    const show = (src) => {
      const t = texture(src);
      cache.set(p.id, t);
      update(t);
    };
    if (p.earth) {
      const wide = maxSize >= 4096 ? 4096 : 2048;
      return show((await loadImage(`${EARTH}&WIDTH=${wide}&HEIGHT=${wide / 2}`)) || bands(p.fallback));
    }
    show((await p.first()) || bands(p.fallback));
    if (p.better && maxSize >= 4096) {
      const better = await p.better();
      if (better) {
        const old = cache.get(p.id);
        show(better);
        old.dispose();
      }
    }
  }
  function relief(p) {
    shared.hasHeight.value = 0;
    if (!p.height) return;
    const use = (t) => {
      if (current !== p || !t) return;
      shared.heightMap.value = t;
      shared.hasHeight.value = 1;
    };
    if (heights.has(p.id)) return use(heights.get(p.id));
    p.height().then((img) => {
      if (!img) return;
      heights.set(p.id, texture(img, { data: true }));
      use(heights.get(p.id));
    });
  }
  let earthExtras = false;
  function loadEarthExtras() {
    if (earthExtras) return;
    earthExtras = true;
    loadImage(`${WIKI}/e/ed/Solarsystemscope_texture_2k_earth_clouds.jpg`).then((img) => img && ((cloudMat.uniforms.map.value = texture(img)), (clouds.userData.ready = true)));
    loadImage(`${GLOBE_PKG}/earth-night.jpg`).then((img) => img && (shared.nightMap.value = texture(img, { data: true })));
    loadImage(`${GLOBE_PKG}/earth-water.png`).then((img) => img && (shared.waterMap.value = texture(img, { data: true })));
  }

  function choose(p) {
    current = p;
    cancel();
    pitch = p.view[0] * D2R;
    yaw = -Math.PI / 2 - p.view[1] * D2R;
    zoom = 1;
    spinX = spinY = 0;
    nightWanted = night = 0;
    $("planet-name").textContent = p.name;
    $("night").hidden = !p.earth;
    $("night").textContent = "Voir la nuit";
    ring.visible = !!p.ring;
    borders.visible = !!p.earth;
    clouds.visible = !!p.earth;
    shared.hasRing.value = p.ring ? 1 : 0;
    shared.gain.value = p.gain || 1;
    shared.bump.value = p.bump || 0;
    shared.atmo.value.set(...(p.atmo || [0, 0, 0, 0]));
    shared.tint.value.set(...(p.tint || [0, 0, 0, 0]));
    shared.tintMid.value = p.tintMid || 0.5;
    shared.glint.value = p.earth ? 1 : 0;
    surface.uniforms.map.value = cache.get(p.id) || blank;
    $("loading").hidden = cache.has(p.id);
    if (p.earth && cache.has(p.id)) shared.baseMap.value = cache.get(p.id);
    textureFor(p, (t) => {
      if (p.earth) shared.baseMap.value = t;
      if (current !== p) return;
      surface.uniforms.map.value = t;
      $("loading").hidden = true;
    });
    relief(p);
    if (p.earth) loadEarthExtras();
    for (const b of $("planets").children) b.setAttribute("aria-selected", String(b.dataset.id === p.id));
    buildTraces();
    buildLabels();
    resize();
    camera.position.z = baseDistance;
    // prêt à être touché ou photographié avant même la première image affichée
    globe.rotation.set(pitch, yaw, 0);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
  }

  function buildTraces() {
    traces.clear();
    for (const t of tracesOf(current.id)) traces.add(footprint(t));
    const n = paid.filter((t) => t.planet === current.id).length;
    $("invite").textContent = n ? `${n} trace${n > 1 ? "s" : ""} déjà posée${n > 1 ? "s" : ""} ${on(current.id)}` : `À toi la première trace ${on(current.id)}`;
  }

  /* ================= noms : pays, villes, lieux, traces ================= */
  let tags = [];
  const label = (text, lat, lon, kind, rank, cls) => ({ text, v: vec(lat, lon), kind, rank, cls: cls || "", el: null, wide: text.length * (kind === "city" ? 6 : kind === "legend" ? 6.1 : 6.6) + (kind === "trace" ? 24 : 6) });
  function addTags(list) {
    tags.push(...list);
  }
  function buildLabels() {
    $("labels").textContent = "";
    tags = [];
    const p = current;
    addTags(
      tracesOf(p.id)
        .sort((a, b) => isMine(b) - isMine(a) || (b.amount || 0) - (a.amount || 0))
        .map((t) => ({ ...(t.legend ? label(t.name, t.lat, t.lon, "legend", 998, "legend") : label(t === pending ? `${t.name} · en cours` : t.name, t.lat, t.lon, "trace", isMine(t) ? 999 : t.amount, "trace")), trace: t }))
    );
    addTags((p.places || []).map(([n, lat, lon]) => label(n, lat, lon, "place", 1, "")));
    if (p.earth) {
      p.cities = {};
      loadCountries().then((list) => {
        if (current !== p || !list) return;
        addTags([...list].sort((a, b) => a.rank - b.rank).map((c) => label(c.name, c.lat, c.lon, "country", c.rank, "")));
      });
    }
  }
  function moreCities(alt) {
    const p = current;
    if (!p.earth || !p.cities) return;
    for (const [which, from] of [[50, 1.2], [10, 0.13]]) {
      if (alt > from || p.cities[which]) continue;
      p.cities[which] = true;
      const known = p.cities;
      loadCities(which).then((list) => {
        if (current !== p || p.cities !== known) return;
        const have = new Set(tags.filter((t) => t.kind === "city").map((t) => t.text));
        addTags(list.filter((c) => !have.has(c.name)).sort((a, b) => a.rank - b.rank).map((c) => label(c.name, c.lat, c.lon, "city", c.rank, "city")));
      });
    }
  }
  const steps = (alt, table, last) => {
    for (const [above, value] of table) if (alt > above) return value;
    return last;
  };
  const local = new T.Vector3();
  const point = new T.Vector3();
  const order = { trace: 0, legend: 1, country: 2, place: 3, city: 4 };
  // places possibles d'un nom autour de son empreinte ou de son étoile : [côté, nombre de lignes au-dessus ou au-dessous]
  const SPOTS = [[0, -1], [0, 1], [1, 0], [-1, 0], [0, -2], [0, 2], [1, -1], [-1, -1], [1, 1], [-1, 1], [0, -3], [0, 3], [1, -2], [-1, -2], [1, 2], [-1, 2], [0, -4], [0, 4], [1, -3], [-1, -3], [1, 3], [-1, 3]];
  function placeLabels() {
    const alt = camera.position.z - 1;
    const maxCountry = steps(alt, [[3, 2], [1.6, 3], [0.8, 4], [0.3, 5], [0.04, 12]], -1);
    const maxCity = steps(alt, [[1.2, -1], [0.7, 1], [0.35, 2], [0.18, 4], [0.09, 5], [0.04, 7], [0.015, 8]], 20);
    local.copy(camera.position);
    globe.worldToLocal(local).normalize();
    const horizon = Math.acos(1 / (1 + alt));
    const limit = Math.cos(Math.min(horizon * 0.94, alt * 0.85 + 0.002));
    // cases déjà prises ; on n'écrit pas sous les boutons ronds ni sous « Voir la nuit »
    const taken = [];
    if (!$("tools").hidden) taken.push({ x: width - 33, y: bottom - 46, w: 46, h: 94 });
    if (!$("night").hidden) taken.push({ x: 64, y: bottom - 23, w: 106, h: 34 });
    const free = (x, y, w) => x - w / 2 > -4 && x + w / 2 < width + 4 && y > top - 20 && y < bottom - 6 && !taken.some((r) => Math.abs(r.y - y) < ((r.h || 15) + 15) / 2 && Math.abs(r.x - x) < (r.w + w) / 2);
    let shown = 0;
    let countries = 0;
    const draw = (t) => {
      let ok = mode !== "sheet" && shown < 70;
      if (ok) ok = t.kind === "country" ? t.rank <= maxCountry : t.kind === "city" ? t.rank <= maxCity : alt > 0.0001;
      if (ok) ok = t.v.dot(local) > limit;
      if (ok && t.kind === "country" && alt > 1.6) ok = countries < 4; // vue entière : quelques pays suffisent
      let x = 0;
      let y = 0;
      let sx = 0;
      let sy = 0;
      const named = t.kind === "trace" || t.kind === "legend";
      if (ok) {
        point.copy(t.v).applyMatrix4(globe.matrixWorld).project(camera);
        sx = ((point.x + 1) / 2) * width;
        sy = ((1 - point.y) / 2) * height;
        if (named) {
          ok = false;
          if (sx > 0 && sx < width && sy > top - 20 && sy < bottom)
            // la place de l'image précédente d'abord, pour que les noms ne sautillent pas
            for (let k = -1; k < SPOTS.length && !ok; k++) {
              const i = k < 0 ? t.spot || 0 : k;
              const [side, line] = SPOTS[i];
              x = sx + side * (t.wide / 2 + 8);
              y = sy + line * 15 + (line < 0 && t.kind === "trace" ? -4 : line < 0 ? 1 : 0);
              ok = free(x, y, t.wide);
              if (ok) t.spot = i;
            }
        } else {
          x = sx + (t.kind === "city" ? t.wide / 2 - 6 : 0); // le point de la ville est à sa place exacte
          y = sy;
          ok = free(x, y, t.wide);
        }
      }
      t.box = ok && named ? { x, y, w: t.wide } : null;
      if (ok) {
        if (named && Math.hypot(x - sx, y - sy) > 24) {
          // un fil discret relie un nom éloigné à son étoile
          fg.strokeStyle = "rgba(255,236,196,.42)";
          fg.lineWidth = 1;
          fg.beginPath();
          fg.moveTo(sx, sy);
          fg.lineTo(Math.max(x - t.wide / 2 + 4, Math.min(x + t.wide / 2 - 4, sx)), y + (y < sy ? 7 : -7));
          fg.stroke();
        }
        shown++;
        if (t.kind === "country") countries++;
        taken.push({ x, y, w: t.wide });
        if (!t.el) {
          t.el = document.createElement("span");
          t.el.textContent = t.text;
          t.el.className = t.kind === "city" ? "city" : t.cls;
          $("labels").appendChild(t.el);
        }
        t.el.style.display = "";
        t.el.style.transform = t.kind === "city" ? `translate(${x - t.wide / 2 + 3.5}px,${y}px) translate(0,-50%)` : `translate(${x}px,${y}px) translate(-50%,-50%)`;
      } else if (t.el) t.el.style.display = "none";
    };
    for (const kind of Object.keys(order)) for (const t of tags) if (t.kind === kind) draw(t);
  }

  /* ================= gestes ================= */
  const pointers = new Map();
  let moved = 0;
  let spread = 0;
  let downAt = 0;
  let from = { x: 0, y: 0 };
  const radPerPx = () => (2 * Math.tan((camera.fov / 2) * D2R) * (camera.position.z - 1)) / height;
  view.addEventListener("pointerdown", (e) => {
    try {
      view.setPointerCapture(e.pointerId);
    } catch (err) {
      /* pointeur déjà relâché */
    }
    if (e.isPrimary) pointers.clear(); // premier doigt posé : tout ancien doigt resté coincé est oublié
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      from = { x: e.clientX, y: e.clientY };
      moved = 0;
      downAt = performance.now();
    }
    spread = 0;
    spinX = spinY = 0;
    glide = null;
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
      if (spread) setZoom(zoom * Math.pow(d / spread, 1.9));
      spread = d;
      moved += 20;
      return;
    }
    const dx = now.x - old.x;
    const dy = now.y - old.y;
    moved += Math.abs(dx) + Math.abs(dy);
    spinY = (dx * Math.min(radPerPx(), 0.012)) / Math.max(0.25, Math.cos(pitch));
    spinX = dy * Math.min(radPerPx(), 0.012);
    yaw += spinY;
    pitch += spinX;
  });
  function release(e) {
    if (!pointers.delete(e.pointerId)) return;
    spread = 0;
    // un doigt tremble toujours un peu : on juge l'écart entre le début et la fin
    if (e.type === "pointerup" && pointers.size === 0 && moved < 60 && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 14 && performance.now() - downAt < 900) tap(e.clientX, e.clientY);
    if (performance.now() - lastTouch > 80) spinX = spinY = 0;
  }
  view.addEventListener("pointerup", release);
  view.addEventListener("pointercancel", release);
  view.addEventListener("lostpointercapture", release);
  window.addEventListener("blur", () => pointers.clear());
  view.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      lastTouch = performance.now();
      setZoom(zoom * Math.exp(-Math.max(-300, Math.min(300, e.deltaY)) * 0.004));
    },
    { passive: false }
  );
  view.addEventListener("dblclick", () => mode === "browse" && setZoom(zoom * 3));
  for (const [id, k] of [["zoom-in", 2.2], ["zoom-out", 1 / 2.2]]) $(id).addEventListener("click", () => { lastTouch = performance.now(); setZoom(zoom * k); });

  const money = (eur) => `${eur.toLocaleString("fr-FR")} €`;
  function tap(x, y) {
    ray.setFromCamera(new T.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    const spot = pickSphere(x, y);
    if (mode === "browse") {
      // sur un nom écrit (même à côté de la planète) ou sur l'empreinte elle-même
      const named = tags.find((g) => g.box && g.trace && Math.abs(x - g.box.x) <= g.box.w / 2 && Math.abs(y - g.box.y) <= 9);
      const t = named ? named.trace : spot && touched(x, y);
      if (t) return t.legend ? openStory(t) : isMine(t) ? openOwn(t) : toast(`${t.name} a laissé une trace de ${money(t.amount)}`, 2600);
      closePanels();
      if (spot && current.earth) toast(countryAt(spot.lat, spot.lon) || "L'océan", 1600);
      return;
    }
    if (!spot) return toast("Touche la planète elle-même.", 2000);
    if (moving) return moveTo(spot);
    if (draft) traces.remove(draft.mesh);
    draft = { ...spot, mesh: footprint({ ...spot, amount }) };
    traces.add(draft.mesh);
    const land = current.earth ? countryAt(spot.lat, spot.lon) : null;
    $("where").textContent = `Ta trace sur ${current.name.replace(/^La /, "la ")}${current.earth ? ` : ${land || "en pleine mer"}` : ""}`;
    setMode("sheet");
    flyTo(spot.lat, spot.lon);
  }
  function flyTo(lat, lon) {
    spinX = spinY = 0;
    const target = -Math.PI / 2 - lon * D2R;
    glide = { pitch: lat * D2R, yaw: yaw + Math.atan2(Math.sin(target - yaw), Math.cos(target - yaw)) };
  }

  /* ================= panneaux et paiement ================= */
  function closePanels() {
    for (const id of ["own", "story", "mine"]) $(id).hidden = true;
  }
  function setMode(m) {
    mode = m;
    closePanels();
    $("dock").hidden = m !== "browse";
    $("pick").hidden = m !== "pick";
    $("sheet").hidden = m !== "sheet";
    $("tip").classList.toggle("off", m !== "browse");
    $("tip").hidden = m === "sheet";
    document.querySelector("header").hidden = m === "sheet"; // la feuille a déjà son titre
    $("tools").hidden = m === "sheet";
    $("night").hidden = m === "sheet" || !current.earth;
    $("pick-text").textContent = moving ? "Touche le nouvel endroit de ta trace." : "Touche la planète à l'endroit où tu veux laisser ta trace.";
    $("pick-explain").textContent = moving ? "" : RADIO.explain;
    resize();
  }
  function cancel() {
    if (draft) traces.remove(draft.mesh);
    draft = null;
    glide = null;
    moving = null;
    setMode("browse");
  }
  // empreinte ou étoile sous le doigt (avec une marge, car elles sont petites)
  function touched(x, y) {
    let best = null;
    let reach = 24;
    const here = new T.Vector3();
    const side = camera.position.clone();
    globe.worldToLocal(side).normalize();
    for (const m of traces.children) {
      if (!m.userData.trace || m.userData.n.dot(side) < 0.25) continue;
      m.getWorldPosition(here).project(camera);
      const d = Math.hypot(((here.x + 1) / 2) * width - x, ((1 - here.y) / 2) * height - y);
      const near = Math.min(d, Math.hypot(((here.x + 1) / 2) * width - x, ((1 - here.y) / 2) * height - 17 - y)); // ou sur son nom
      if (near < reach) [reach, best] = [near - (isMine(m.userData.trace) ? 6 : 0), m.userData.trace];
    }
    return best;
  }
  function openStory(t) {
    closePanels();
    $("story-name").textContent = t.name;
    $("story-text").textContent = t.story;
    $("story").hidden = false;
  }
  $("story-close").addEventListener("click", closePanels);
  let timer = 0;
  function toast(text, ms) {
    $("toast").textContent = text;
    $("toast").hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => ($("toast").hidden = true), ms || 5000);
  }
  const MINIMUM = 3; // euros
  // téléphone du propriétaire : gratuit après avoir ouvert lookmiz.com/?moi (autorisé côté serveur)
  let freeKey = read("lookmiz_libre", "");
  function sendText() {
    $("send").textContent = freeKey ? `Gratuit pour toi · trace à ${money(amount)}` : payLink ? `Payer ${money(amount)}` : `Laisser ma trace · ${money(amount)}`;
    $("pay-note").hidden = !!(payLink || freeKey);
    $("terms").hidden = !payLink || !!freeKey;
  }
  function setAmount(eur) {
    amount = Math.max(MINIMUM, Math.min(999, Math.round(eur) || MINIMUM));
    sendText();
    if (draft) draft.mesh.userData.trace.amount = amount;
  }
  $("leave").addEventListener("click", () => setMode("pick"));
  $("pick-cancel").addEventListener("click", cancel);
  $("close").addEventListener("click", cancel);
  // pour moi, ou offerte à quelqu'un
  let gift = false;
  $("whom").addEventListener("click", (e) => {
    const b = e.target.closest("[data-whom]");
    if (!b) return;
    gift = b.dataset.whom === "cadeau";
    for (const x of $("whom").children) x.classList.toggle("on", x === b);
    $("gift").hidden = !gift;
    $("who-label").textContent = gift ? "Prénom de la personne" : "Ton nom";
    $("who").placeholder = gift ? "Prénom de la personne à qui tu l'offres" : "Ton prénom";
    resize();
  });
  $("radio-note").textContent = RADIO.note;
  $("radio-info").textContent = RADIO.info;
  const choice = (b) => {
    for (const x of $("amounts").children) x.classList.toggle("on", x === b);
    $("other").classList.toggle("on", !b);
  };
  $("amounts").addEventListener("click", (e) => {
    const b = e.target.closest("[data-eur]");
    if (!b) return;
    choice(b);
    $("other").value = "";
    setAmount(Number(b.dataset.eur));
  });
  $("other").addEventListener("input", (e) => {
    if (!e.target.value) return;
    choice(null);
    setAmount(Number(e.target.value));
  });
  $("other").addEventListener("change", (e) => e.target.value && (e.target.value = amount)); // jamais sous le minimum
  const encode = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  // code secret gardé sur cet appareil : lui seul permettra de modifier ou supprimer la trace
  async function secretCode() {
    const token = hex(crypto.getRandomValues(new Uint8Array(24)));
    const proof = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))).slice(0, 16);
    return { token, proof };
  }
  // départ vers la page de paiement Stripe
  async function pay(trace) {
    const { token, proof } = await secretCode();
    const eur = Math.max(MINIMUM, trace.amount);
    const ref = `t2_${trace.planet}_${Math.round(trace.lat * 1000)}_${Math.round(trace.lon * 1000)}_${proof}_${encode(trace.name)}`;
    write("lookmiz_pending", { ...trace, amount: eur, at: Date.now(), ref, token });
    toast("Ouverture du paiement…", 6000);
    pending = null;
    window.location.href = `${payLink.url}?client_reference_id=${ref}&__prefilled_amount=${eur * 100}`;
  }
  // téléphone gratuit : la trace est publiée tout de suite, sans passer par Stripe
  async function offer(trace) {
    try {
      const { token, proof } = await secretCode();
      const body = new URLSearchParams({ key: freeKey, proof, planet: trace.planet, lat: trace.lat, lon: trace.lon, name: trace.name, amount: trace.amount });
      const answer = await fetch(`${API}/api/free`, { method: "POST", body }).then((r) => r.json());
      if (!answer.done) {
        freeKey = "";
        write("lookmiz_libre", "");
        sendText();
        return toast("Le mode gratuit n'est plus actif sur ce téléphone.", 6000);
      }
      const mine = { ...answer.trace, gift: trace.gift, token };
      bought.push(mine);
      write("lookmiz_mine", bought);
      paid.push(answer.trace);
      trials = trials.filter((t) => !samePlace(t, mine));
      write("lookmiz_traces", trials);
      $("who").blur();
      cancel();
      buildTraces();
      buildLabels();
      updateMine();
      celebrate(mine, true);
      setTimeout(() => openCard(mine, true), 3900);
    } catch (e) {
      toast("La publication n'a pas marché. Réessaie dans un instant.", 5000);
    } finally {
      $("send").disabled = false;
      sendText();
    }
  }
  $("sheet").addEventListener("submit", async (e) => {
    e.preventDefault();
    soundOn();
    const name = $("who").value.trim().slice(0, 24);
    // dire clairement ce qui manque, au lieu de ne rien faire
    const missing = (id, words) => {
      toast(words, 4000);
      $(id).focus({ preventScroll: true });
      $("sheet").scrollTop = 0;
    };
    if (!draft) return;
    if (!name) return missing("who", gift ? "Écris le prénom de la personne." : "Écris d'abord ton nom.");
    const trace = { planet: current.id, lat: +draft.lat.toFixed(3), lon: +draft.lon.toFixed(3), name, amount, at: Date.now() };
    if (gift) {
      const from = $("from").value.trim().slice(0, 24);
      if (!from) return missing("from", "Écris ton prénom dans « De la part de ».");
      trace.gift = { from, word: $("word").value.trim().slice(0, 60) };
    }
    if (freeKey || payLink) {
      if (document.activeElement) document.activeElement.blur();
      settle();
      $("send").disabled = true;
      $("send").textContent = "Un instant…";
      return (freeKey ? offer(trace) : pay(trace)).catch(() => {
        $("send").disabled = false;
        toast("Le paiement ne s'ouvre pas. Ouvre le site dans Safari ou Chrome et réessaie.", 8000);
      });
    }
    trials.push(trace);
    write("lookmiz_traces", trials.slice(-30));
    $("who").blur();
    cancel();
    buildTraces();
    buildLabels();
    updateMine();
    celebrate(trace, true);
    setTimeout(() => openCard(trace, true), 3900);
  });
  // retour arrière depuis la page de paiement
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    $("send").disabled = false;
    pending = read("lookmiz_pending", null);
    if (!valid(pending)) pending = null;
    refreshServer();
  });

  /* clavier de l'iPhone : il fait glisser la page et les touchers tombent à côté des boutons */
  const typing_ = () => /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName);
  function fitKeyboard() {
    const vv = window.visualViewport;
    if (!vv) return;
    const open = typing_() && window.innerHeight - vv.height > 120;
    for (const id of ["sheet", "own"]) {
      // le panneau se pose juste au-dessus du clavier
      $(id).style.bottom = open ? `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px` : "";
      $(id).style.maxHeight = open ? `${vv.height - 8}px` : "";
    }
    if (!open && !typing_()) settle();
  }
  // clavier rangé : la page revient exactement à sa place
  function settle() {
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    document.documentElement.scrollTop = document.body.scrollTop = 0;
  }
  if (window.visualViewport) for (const name of ["resize", "scroll"]) window.visualViewport.addEventListener(name, fitKeyboard);
  document.addEventListener("focusout", () => setTimeout(() => {
    if (typing_()) return;
    settle();
    fitKeyboard();
  }, 60));
  // « OK » du clavier sur le montant : ranger le clavier, sans payer par surprise
  $("other").addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    e.target.blur();
  });

  /* ================= mes traces ================= */
  const planetOf = (id) => PLANETS.find((p) => p.id === id);
  const on = (id) => `sur ${planetOf(id).name.replace(/^La /, "la ")}`;
  async function placeName(t) {
    const p = planetOf(t.planet);
    const near = (list, max) => {
      let best = null;
      let d = max;
      for (const c of list) {
        const k = Math.hypot(c.lat - t.lat, (c.lon - t.lon) * Math.cos(t.lat * D2R));
        if (k < d) [d, best] = [k, c];
      }
      return best;
    };
    if (p.earth) {
      const [, cities] = await Promise.all([loadCountries(), loadCities(50)]);
      const land = countryAt(t.lat, t.lon);
      const city = near(cities, 1.6);
      return city ? `Près de ${city.name}${land ? `, ${land}` : ""}` : land || "En pleine mer";
    }
    const spot = near((p.places || []).map(([name, lat, lon]) => ({ name, lat, lon })), 14);
    return spot ? `Près de ${spot.name}` : p.name;
  }
  const degrees = (v, plus, minus) => `${Math.abs(v).toFixed(2).replace(".", ",")}° ${v >= 0 ? plus : minus}`;

  function updateMine() {
    $("mine-open").hidden = !myTraces().length;
    resize(); // le menu change de hauteur
  }
  const stateOf = (t) => (t === pending ? " · en cours" : trials.includes(t) ? " · non payée" : "");
  function describe(t, element, keep) {
    const planet = planetOf(t.planet).name;
    element.textContent = planet + stateOf(t);
    placeName(t).then((where) => (!keep || keep()) && (element.textContent = (where === planet ? planet : `${planet} · ${where}`) + stateOf(t)));
  }
  function openMine() {
    closePanels();
    const list = $("mine-list");
    list.textContent = "";
    for (const t of myTraces().slice().reverse()) {
      const li = document.createElement("li");
      const title = document.createElement("b");
      title.textContent = `${t.name} · ${money(t.amount)}`;
      const sub = document.createElement("span");
      describe(t, sub);
      const open = document.createElement("button");
      open.type = "button";
      open.className = "ghost line";
      open.textContent = "Ouvrir";
      open.addEventListener("click", () => {
        visit(t);
        openOwn(t);
      });
      li.append(title, sub, open);
      list.appendChild(li);
    }
    $("mine").hidden = false;
  }
  function visit(t) {
    if (current.id !== t.planet) choose(planetOf(t.planet));
    flyTo(t.lat, t.lon);
    setZoom((baseDistance - 1) / (planetOf(t.planet).earth ? 0.45 : 0.8));
  }

  /* ma trace : la modifier, la déplacer, la partager, la supprimer */
  function openOwn(trace) {
    const t = bought.find((m) => m.ref && m.ref === trace.ref) || trace;
    closePanels();
    owned = t;
    $("own-name").textContent = `${t.name} · ${money(t.amount)}`;
    describe(t, $("own-where"), () => owned === t);
    $("own-form").hidden = true;
    $("own-actions").hidden = false;
    for (const id of ["own-move", "own-delete"]) $(id).hidden = t === pending;
    $("own-edit").hidden = !trials.includes(t); // une fois publiée, le nom est définitif : un paiement = un nom
    $("own-pay").hidden = !((payLink || freeKey) && trials.includes(t));
    $("own-pay").textContent = `Publier pour tout le monde · ${freeKey ? "gratuit" : money(Math.max(MINIMUM, t.amount))}`;
    const del = $("own-delete");
    del.textContent = "Supprimer";
    del.className = "ghost";
    delete del.dataset.sure;
    $("own").hidden = false;
  }
  async function editTrace(t, changes) {
    if (trials.includes(t)) {
      Object.assign(t, changes);
      write("lookmiz_traces", trials);
    } else {
      try {
        const answer = await fetch(`${API}/api/update`, { method: "POST", body: new URLSearchParams({ token: t.token || "", ...changes }) }).then((r) => r.json());
        if (!answer.done) throw new Error("refus");
        Object.assign(t, answer.trace);
        write("lookmiz_mine", bought);
        for (const p of paid) if (p.ref === t.ref) Object.assign(p, answer.trace);
      } catch (e) {
        toast("La modification n'a pas marché. Réessaie dans un instant.", 5000);
        return false;
      }
    }
    buildTraces();
    buildLabels();
    return true;
  }
  async function moveTo(spot) {
    const t = moving;
    moving = null;
    setMode("browse");
    if (!(await editTrace(t, { lat: +spot.lat.toFixed(3), lon: +spot.lon.toFixed(3) }))) return;
    celebrate(t);
    openOwn(t);
  }
  async function removeTrace(t) {
    if (trials.includes(t)) {
      trials = trials.filter((x) => x !== t);
      write("lookmiz_traces", trials);
    } else {
      try {
        const answer = await fetch(`${API}/api/remove`, { method: "POST", body: new URLSearchParams({ token: t.token || "" }) }).then((r) => r.json());
        if (!answer.done) throw new Error("refus");
      } catch (e) {
        return toast("La suppression n'a pas marché. Réessaie dans un instant.", 5000);
      }
      bought = bought.filter((x) => x !== t);
      write("lookmiz_mine", bought);
      paid = paid.filter((x) => x.ref !== t.ref);
    }
    closePanels();
    buildTraces();
    buildLabels();
    updateMine();
    toast("Ta trace est supprimée.", 3500);
  }
  $("mine-open").addEventListener("click", openMine);
  $("mine-close").addEventListener("click", closePanels);
  $("own-close").addEventListener("click", closePanels);
  $("own-card").addEventListener("click", () => openCard(owned));
  $("own-pay").addEventListener("click", () => (freeKey ? offer : pay)({ planet: owned.planet, lat: owned.lat, lon: owned.lon, name: owned.name, amount: owned.amount, gift: owned.gift }));
  $("own-edit").addEventListener("click", () => {
    $("own-actions").hidden = true;
    $("own-form").hidden = false;
    $("own-input").value = owned.name;
    $("own-input").focus();
  });
  $("own-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("own-input").value.trim().slice(0, 24);
    if (!name) return;
    $("own-input").blur();
    const t = owned;
    if (await editTrace(t, { name })) {
      openOwn(t);
      toast("Ton nom est modifié.", 3000);
    }
  });
  $("own-move").addEventListener("click", () => {
    const t = owned;
    if (current.id !== t.planet) choose(planetOf(t.planet));
    moving = t;
    setMode("pick");
  });
  $("own-delete").addEventListener("click", (e) => {
    const b = e.currentTarget;
    if (b.dataset.sure) return removeTrace(owned);
    b.dataset.sure = "1";
    b.textContent = bought.includes(owned) ? "Confirmer, sans remboursement" : "Confirmer ?";
    b.className = "ghost danger";
  });

  /* ================= effets : étoiles filantes, éclats dorés, ondes ================= */
  const fx = $("fx");
  const fg = fx.getContext("2d");
  const flying = [];
  const waves = [];
  let nextStar = performance.now() + 3500;
  function sparks(x, y) {
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 40 + Math.random() * 210;
      flying.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, life: 0, span: 0.8 + Math.random(), r: 1 + Math.random() * 2.4 });
    }
  }
  /* le bruit de la radio : parasites, sifflement de recherche, crépitements électriques, bips, puis l'arrivée */
  const Audio3 = window.AudioContext || window.webkitAudioContext;
  let audio = null;
  // les navigateurs n'autorisent le son qu'après un geste : on le prépare au premier toucher
  function soundOn() {
    if (!Audio3) return null;
    if (!audio) audio = new Audio3();
    if (audio.state !== "running") audio.resume().catch(() => {});
    return audio;
  }
  window.addEventListener("pointerdown", soundOn, true);
  const audible = () => !!audio && audio.state === "running";
  // joue le bruit à partir de « start » ; l'onde arrive « travel » secondes plus tard
  function radioSound(out, start, travel) {
    const c = audio;
    const end = start + travel;
    const volume = (points) => {
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, points[0][0]);
      for (const [when, v] of points.slice(1)) g.gain.linearRampToValueAtTime(v, when);
      g.connect(out);
      return g;
    };
    const noise = (seconds, fill) => {
      const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
      fill(buffer.getChannelData(0));
      const source = c.createBufferSource();
      source.buffer = buffer;
      return source;
    };
    const length = travel + 1.4;
    const hiss = noise(length, (d) => {
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.7 + 0.3 * Math.sin(i / 900) * Math.sin(i / 3700));
    });
    const band = c.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = 1.4;
    band.frequency.setValueAtTime(500, start);
    band.frequency.exponentialRampToValueAtTime(3200, start + travel * 0.45);
    band.frequency.exponentialRampToValueAtTime(900, start + travel * 0.75);
    band.frequency.exponentialRampToValueAtTime(1800, end);
    hiss.connect(band).connect(volume([[start, 0], [start + 0.12, 0.22], [end - 0.5, 0.13], [end, 0.05], [start + length, 0.0001]]));
    hiss.start(start);
    let spark = 0;
    const crackle = noise(length, (d) => {
      for (let i = 0; i < d.length; i++) {
        if (Math.random() < 0.0004) spark = 0.5 + Math.random() * 0.5;
        d[i] = spark * (Math.random() * 2 - 1);
        spark *= 0.985;
      }
    });
    crackle.connect(volume([[start, 0.5], [end, 0.5], [start + length, 0.0001]]));
    crackle.start(start);
    const tone = (type, from, steps, points) => {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(from, points[0][0]);
      for (const [when, f] of steps) o.frequency.exponentialRampToValueAtTime(f, when);
      o.connect(volume(points));
      o.start(points[0][0]);
      o.stop(points[points.length - 1][0] + 0.05);
    };
    // le sifflement quand on cherche la station
    tone("sine", 2600, [[start + 0.45, 520], [start + 0.8, 1900], [start + 1.1, 760]], [[start, 0], [start + 0.1, 0.07], [start + 0.9, 0.05], [start + 1.15, 0]]);
    // les bips, comme un message en morse
    let at = start + travel * 0.5;
    for (const long of [0, 0, 1, 0, 1]) {
      const d = long ? 0.16 : 0.07;
      if (at + d > end) break;
      tone("sine", 840, [], [[at, 0], [at + 0.008, 0.16], [at + d, 0.16], [at + d + 0.012, 0]]);
      at += d + 0.075;
    }
    // l'arrivée : un choc grave et une note claire
    tone("sine", 150, [[end + 0.5, 42]], [[end, 0], [end + 0.02, 0.5], [end + 0.6, 0.0001]]);
    for (const [f, v] of [[880, 0.14], [1318.5, 0.09], [1760, 0.05]]) tone("sine", f, [], [[end, 0], [end + 0.02, v], [end + 1.8, 0.0001]]);
  }

  const RADIO_MS = 1900; // temps de trajet de l'onde à l'écran
  const signals = [];
  // l'onde radio : une antenne, puis des arcs qui filent en courbe jusqu'à l'endroit visé
  function beam(g, ox, oy, tx, ty, p, alpha, u) {
    const cx = ox + (tx - ox) * 0.12;
    const cy = ty - 90 * u;
    const at = (k) => [(1 - k) ** 2 * ox + 2 * (1 - k) * k * cx + k * k * tx, (1 - k) ** 2 * oy + 2 * (1 - k) * k * cy + k * k * ty];
    const heading = (k) => Math.atan2((1 - k) * (cy - oy) + k * (ty - cy), (1 - k) * (cx - ox) + k * (tx - cx));
    const ink = (a) => `rgba(255,230,165,${Math.max(0, a * alpha)})`;
    g.save();
    g.lineCap = "round";
    g.shadowColor = "rgba(255,196,90,.9)";
    g.shadowBlur = 8 * u;
    g.strokeStyle = ink(0.45);
    g.lineWidth = 1.3 * u;
    g.setLineDash([3 * u, 7 * u]);
    g.beginPath();
    g.moveTo(ox, oy);
    for (let i = 1; i <= 36; i++) g.lineTo(...at((Math.max(0, Math.min(1, p)) * i) / 36));
    g.stroke();
    g.setLineDash([]);
    for (let j = 0; j < 6; j++) {
      const k = p - j * 0.11;
      if (k <= 0 || k >= 1) continue;
      const [x, y] = at(k);
      const a = heading(k);
      g.strokeStyle = ink(1 - j * 0.13);
      g.lineWidth = (3.2 - j * 0.32) * u;
      g.beginPath();
      g.arc(x, y, (8 + 18 * k) * u, a - 0.75, a + 0.75);
      g.stroke();
    }
    // le pylône en treillis, et ses ondes de part et d'autre
    g.strokeStyle = ink(1);
    g.lineWidth = 1.7 * u;
    g.beginPath();
    g.moveTo(ox - 9 * u, oy + 28 * u);
    g.lineTo(ox, oy);
    g.lineTo(ox + 9 * u, oy + 28 * u);
    g.lineTo(ox - 6.4 * u, oy + 20 * u);
    g.lineTo(ox + 4.2 * u, oy + 13 * u);
    g.lineTo(ox - 2.3 * u, oy + 7 * u);
    g.stroke();
    g.fillStyle = ink(1);
    g.beginPath();
    g.arc(ox, oy, 3 * u, 0, 7);
    g.fill();
    for (let j = 0; j < 3; j++) {
      const k = (Math.abs(p) * 2.4 + j / 3) % 1;
      g.strokeStyle = ink(1 - k);
      for (const side of [0, Math.PI]) {
        g.beginPath();
        g.arc(ox, oy, (7 + 21 * k) * u, side - 0.75, side + 0.75);
        g.stroke();
      }
    }
    g.restore();
  }
  function celebrate(t, radio) {
    flyTo(t.lat, t.lon);
    const n = vec(t.lat, t.lon);
    const hit = radio ? RADIO_MS : 550;
    if (radio) signals.push({ n, planet: t.planet, start: performance.now() });
    if (radio && audible()) radioSound(audio.destination, audio.currentTime + 0.05, RADIO_MS / 1000);
    for (let i = 0; i < 3; i++) {
      const wave = new T.Mesh(new T.RingGeometry(0.86, 1, 64), new T.MeshBasicMaterial({ color: 0xffdc8a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
      wave.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), n);
      wave.position.copy(n).multiplyScalar(1.012);
      globe.add(wave);
      waves.push({ wave, start: performance.now() + hit - 50 + i * 330 });
    }
    setTimeout(() => sparks(width / 2, (top + bottom) / 2), hit);
  }
  function effects(now, dt) {
    if (fx.width !== width || fx.height !== height) [fx.width, fx.height] = [width, height];
    fg.clearRect(0, 0, width, height);
    if (now > nextStar) {
      nextStar = now + 3500 + Math.random() * 5000;
      if (mode === "browse" && zoom < 1.5) flying.push({ x: Math.random() * width * 0.8, y: 30 + Math.random() * height * 0.28, vx: 270 + Math.random() * 230, vy: 110 + Math.random() * 100, life: 0, span: 0.85, shooting: true });
    }
    for (let i = flying.length - 1; i >= 0; i--) {
      const p = flying[i];
      p.life += dt;
      if (p.life > p.span) {
        flying.splice(i, 1);
        continue;
      }
      const k = 1 - p.life / p.span;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.shooting) {
        const speed = Math.hypot(p.vx, p.vy);
        const tx = p.x - (p.vx / speed) * 100;
        const ty = p.y - (p.vy / speed) * 100;
        const tail = fg.createLinearGradient(p.x, p.y, tx, ty);
        tail.addColorStop(0, `rgba(255,246,220,${0.9 * Math.sin(k * Math.PI)})`);
        tail.addColorStop(1, "rgba(255,246,220,0)");
        fg.strokeStyle = tail;
        fg.lineWidth = 1.7;
        fg.beginPath();
        fg.moveTo(p.x, p.y);
        fg.lineTo(tx, ty);
        fg.stroke();
      } else {
        p.vy += 130 * dt;
        p.vx *= 0.98;
        fg.fillStyle = `rgba(255,${205 + Math.round(Math.random() * 45)},130,${k})`;
        fg.beginPath();
        fg.arc(p.x, p.y, p.r * k + 0.4, 0, 7);
        fg.fill();
      }
    }
    for (let i = signals.length - 1; i >= 0; i--) {
      const s = signals[i];
      const age = (now - s.start) / RADIO_MS;
      if (age > 1.6 || s.planet !== current.id) {
        signals.splice(i, 1);
        continue;
      }
      const v = s.n.clone().multiplyScalar(1.012).applyMatrix4(globe.matrixWorld).project(camera);
      beam(fg, 40, bottom - 84, ((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height, age, Math.min(1, age * 6, (1.6 - age) * 2.4), 1);
    }
    const alt = camera.position.z - 1;
    for (let i = waves.length - 1; i >= 0; i--) {
      const { wave, start } = waves[i];
      const k = (now - start) / 1200;
      if (k > 1) {
        globe.remove(wave);
        wave.geometry.dispose();
        wave.material.dispose();
        waves.splice(i, 1);
      } else if (k >= 0) {
        wave.scale.setScalar((0.015 + 0.16 * k) * Math.min(1, alt / 2.6));
        wave.material.opacity = (1 - k) * 0.95;
      }
    }
    glowMat.opacity = 0.72 + 0.28 * Math.sin(now / 430);
  }

  /* ================= carte souvenir ================= */
  // photo de la planète entière, tournée vers l'endroit de la trace
  function snapshot(t, bare) {
    const p = current;
    const S = 900;
    const keep = { ratio: renderer.getPixelRatio(), rx: globe.rotation.x, ry: globe.rotation.y, z: camera.position.z, near: camera.near, night: shared.night.value, cloud: cloudMat.uniforms.opacity.value, halo: halo.visible, lines: borders.material.opacity };
    const hidden = [...tiles.values()].filter((x) => x.mesh && x.mesh.visible).map((x) => x.mesh);
    hidden.forEach((m) => (m.visible = false));
    traces.visible = stars.visible = false;
    renderer.setPixelRatio(1);
    renderer.setSize(S, S, false);
    camera.aspect = 1;
    camera.clearViewOffset();
    camera.near = 0.1;
    camera.position.z = p.ring ? 8.3 : 3.9;
    camera.updateProjectionMatrix();
    camera.lookAt(0, 0, 0);
    globe.rotation.set(Math.max(-1.2, Math.min(1.2, t.lat * D2R * 0.75 + (p.ring ? 0.3 : 0))), -Math.PI / 2 - t.lon * D2R - 0.1, 0);
    shared.night.value = 0;
    cloudMat.uniforms.opacity.value = p.earth && clouds.userData.ready ? 0.4 : 0;
    borders.material.opacity = 0.28;
    halo.visible = !!p.atmo;
    const mark = footprint(t);
    mark.scale.setScalar(Math.max(0.045, sizeFor(t.amount) * 2.4));
    mark.position.copy(mark.userData.n).multiplyScalar(1.015);
    globe.add(mark);
    mark.visible = !bare; // pour la vidéo, l'empreinte arrive après l'onde
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    shared.sunLocal.value.copy(SUN).applyQuaternion(inverse.copy(globe.quaternion).invert());
    renderer.render(scene, camera);
    const image = canvas(S, S);
    image.getContext("2d").drawImage(renderer.domElement, 0, 0, S, S);
    const v = mark.position.clone().applyMatrix4(globe.matrixWorld).project(camera);
    globe.remove(mark);
    // tout remettre comme avant
    hidden.forEach((m) => (m.visible = true));
    traces.visible = stars.visible = true;
    shared.night.value = keep.night;
    cloudMat.uniforms.opacity.value = keep.cloud;
    borders.material.opacity = keep.lines;
    halo.visible = keep.halo;
    globe.rotation.set(keep.rx, keep.ry, 0);
    renderer.setPixelRatio(keep.ratio);
    camera.near = keep.near;
    resize();
    camera.position.z = keep.z;
    return { image, x: ((v.x + 1) / 2) * S, y: ((1 - v.y) / 2) * S };
  }
  // vue rapprochée de l'endroit, pour la loupe (les planètes sans sol n'en ont pas)
  async function closeUp(t) {
    const p = planetOf(t.planet);
    const out = canvas(480, 480);
    const g = out.getContext("2d");
    if (p.earth) {
      const d = 0.13;
      const w = d / Math.max(0.2, Math.cos(t.lat * D2R));
      const img = await loadImage(`${SENTINEL.replace("width=256&height=256", "width=480&height=480")}&bbox=${t.lon - w},${t.lat - d},${t.lon + w},${t.lat + d}`);
      if (!img) return null;
      g.drawImage(img, 0, 0, 480, 480);
      return out;
    }
    if (!p.tiles) return null;
    const level = Math.min(p.tiles.max, p.id === "lune" ? 7 : 6);
    const s = 180 / 2 ** level;
    const span = s * 1.5;
    const x0 = t.lon + 180 - span / 2;
    const y0 = 90 - t.lat - span / 2;
    const cols = 2 ** (level + 1);
    const jobs = [];
    for (let y = Math.floor(y0 / s); y <= Math.floor((y0 + span) / s); y++) {
      if (y < 0 || y >= 2 ** level) continue;
      for (let x = Math.floor(x0 / s); x <= Math.floor((x0 + span) / s); x++)
        jobs.push(loadImage(p.tiles.url(level, ((x % cols) + cols) % cols, y)).then((img) => img && g.drawImage(img, ((x * s - x0) / span) * 480, ((y * s - y0) / span) * 480, (s / span) * 480 + 1, (s / span) * 480 + 1)));
    }
    await Promise.all(jobs);
    return out;
  }
  function drawCard(t, shot, near, where, message) {
    const W = 1080;
    const H = 1350;
    const cv = canvas(W, H);
    const g = cv.getContext("2d");
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0d1536");
    bg.addColorStop(0.55, "#060a1d");
    bg.addColorStop(1, "#010207");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    const rnd = (i) => {
      const x = Math.sin(i * 91.7 + 5.3) * 43758.5453;
      return x - Math.floor(x);
    };
    g.fillStyle = "#fff";
    for (let i = 0; i < 280; i++) {
      g.globalAlpha = 0.2 + rnd(i * 3 + 2) * 0.65;
      g.beginPath();
      g.arc(rnd(i * 3) * W, rnd(i * 3 + 1) * H, rnd(i * 7) < 0.93 ? 1.1 : 2.3, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    const glow = g.createRadialGradient(540, 650, 120, 540, 650, 540);
    glow.addColorStop(0, "rgba(86,122,255,.34)");
    glow.addColorStop(1, "rgba(86,122,255,0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    const gold = g.createLinearGradient(200, 0, 880, 0);
    gold.addColorStop(0, "#d2a448");
    gold.addColorStop(0.5, "#fff0bd");
    gold.addColorStop(1, "#d2a448");
    g.strokeStyle = gold;
    g.lineWidth = 3;
    g.strokeRect(34, 34, W - 68, H - 68);
    g.globalAlpha = 0.45;
    g.lineWidth = 1.5;
    g.strokeRect(50, 50, W - 100, H - 100);
    g.globalAlpha = 1;
    g.fillStyle = gold;
    for (const [x, y] of [[34, 34], [W - 34, 34], [34, H - 34], [W - 34, H - 34]]) {
      g.save();
      g.translate(x, y);
      g.rotate(Math.PI / 4);
      g.fillRect(-9, -9, 18, 18);
      g.restore();
    }
    g.textAlign = "center";
    const write2 = (text, y, size, style, fill, max) => {
      let s = size;
      do {
        g.font = `${style} ${s}px Georgia, "Times New Roman", serif`;
        s -= 2;
      } while (g.measureText(text).width > (max || 900) && s > 16);
      g.fillStyle = fill;
      g.fillText(text, W / 2, y);
    };
    write2("L O O K M I Z", 122, 28, "bold", gold);
    write2(t.gift ? `Pour toi, une trace radio ${on(t.planet)}` : `Ma trace radio ${on(t.planet)}`, 184, 42, "italic", "#dce3ff");
    g.shadowColor = "rgba(0,0,0,.6)";
    g.shadowBlur = 18;
    write2(t.name, 280, 98, "bold", gold);
    g.shadowBlur = 0;
    const px = 150;
    const py = 285;
    const size = 780;
    g.drawImage(shot.image, px, py, size, size);
    const sx = px + (shot.x * size) / 900;
    const sy = py + (shot.y * size) / 900;
    if (near) {
      const cx = 826;
      const cy = 906;
      const r = 146;
      const a = Math.atan2(sy - cy, sx - cx);
      g.setLineDash([4, 9]);
      g.strokeStyle = "#f4d58d";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(sx + Math.cos(a + Math.PI) * 34, sy + Math.sin(a + Math.PI) * 34);
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      g.stroke();
      g.setLineDash([]);
      g.save();
      g.beginPath();
      g.arc(cx, cy, r, 0, 7);
      g.clip();
      g.fillStyle = "#101830";
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
      g.drawImage(near, cx - r, cy - r, r * 2, r * 2);
      g.shadowColor = "rgba(0,0,0,.7)";
      g.shadowBlur = 16;
      g.drawImage(footImage.image, cx - 28, cy - 56, 56, 112);
      g.restore();
      for (const [radius, wide, color] of [[r + 5, 8, "#060a1d"], [r, 5, "#f4d58d"], [r + 12, 1.5, "rgba(244,213,141,.6)"]]) {
        g.strokeStyle = color;
        g.lineWidth = wide;
        g.beginPath();
        g.arc(cx, cy, radius, 0, 7);
        g.stroke();
      }
    }
    for (const [radius, alpha] of [[32, 1], [46, 0.4]]) {
      g.globalAlpha = alpha;
      g.strokeStyle = "#fff2c4";
      g.lineWidth = 3;
      g.beginPath();
      g.arc(sx, sy, radius, 0, 7);
      g.stroke();
    }
    g.globalAlpha = 1;
    const date = new Date(t.at || Date.now()).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    const full = message && t.gift; // un mot et une signature : on resserre
    write2(where, full ? 1098 : 1112, 46, "normal", "#ffffff");
    write2(`${degrees(t.lat, "N", "S")}  ·  ${degrees(t.lon, "E", "O")}  ·  ${date}`, full ? 1140 : 1158, 25, "normal", "#a9b4de");
    if (message) write2(`« ${message} »`, full ? 1195 : 1220, 38, "italic", "#ffe9ad", 920);
    if (t.gift) write2(`De la part de ${t.gift.from}`, full ? 1237 : 1215, 30, "italic", "#dce3ff");
    write2("lookmiz.com", full ? 1285 : message || t.gift ? 1275 : 1250, 28, "bold", gold);
    return cv;
  }

  /* ================= l'animation vidéo ================= */
  const FILM_S = 8; // secondes
  const FILM_TYPE = window.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((x) => MediaRecorder.isTypeSupported(x)) : null;
  // dessine l'instant s de l'animation (720 × 960)
  function drawFilm(g, s, job) {
    const W = 720;
    const H = 960;
    const t = job.t;
    const step = (from, to) => {
      const k = Math.max(0, Math.min(1, (s - from) / (to - from)));
      return k * k * (3 - 2 * k);
    };
    const rnd = (i) => {
      const x = Math.sin(i * 91.7 + 5.3) * 43758.5453;
      return x - Math.floor(x);
    };
    const circle = (x, y, r) => {
      g.beginPath();
      g.arc(x, y, Math.max(0, r), 0, 7);
    };
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0d1536");
    bg.addColorStop(0.55, "#060a1d");
    bg.addColorStop(1, "#010207");
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#fff";
    for (let i = 0; i < 170; i++) {
      g.globalAlpha = (0.2 + rnd(i * 3 + 2) * 0.6) * (0.7 + 0.3 * Math.sin(s * 3 + i));
      circle(rnd(i * 3) * W, rnd(i * 3 + 1) * H, rnd(i * 7) < 0.93 ? 0.9 : 1.8);
      g.fill();
    }
    g.globalAlpha = 1;
    const sky = g.createRadialGradient(360, 470, 80, 360, 470, 370);
    sky.addColorStop(0, "rgba(86,122,255,.34)");
    sky.addColorStop(1, "rgba(86,122,255,0)");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);

    // la planète approche
    const arrive = step(0.1, 1.6);
    const size = 600 * (0.72 + 0.28 * arrive) * (1 + 0.035 * step(3.5, FILM_S));
    const px = 360 - size / 2;
    const py = 470 - size / 2;
    g.globalAlpha = arrive;
    g.drawImage(job.bare.image, px, py, size, size);
    g.globalAlpha = 1;
    const sx = px + (job.bare.x * size) / 900;
    const sy = py + (job.bare.y * size) / 900;

    // l'onde radio
    const radio = step(1.2, 1.6) * (1 - step(3.8, 4.5));
    if (radio > 0) beam(g, 74, 724, sx, sy, (s - 1.5) / 1.9, radio, 1.5);

    // l'impact, puis l'empreinte
    const since = s - 3.5;
    if (since > 0) {
      const flash = Math.max(0, 1 - since / 0.7);
      const glow = g.createRadialGradient(sx, sy, 2, sx, sy, 60 + 190 * Math.min(1, since));
      glow.addColorStop(0, `rgba(255,244,205,${0.55 * flash + 0.3 + 0.08 * Math.sin(s * 5)})`);
      glow.addColorStop(0.3, `rgba(255,200,100,${0.4 * flash + 0.08})`);
      glow.addColorStop(1, "rgba(255,180,80,0)");
      g.fillStyle = glow;
      circle(sx, sy, 60 + 190 * Math.min(1, since));
      g.fill();
      for (let i = 0; i < 3; i++) {
        const k = (since - i * 0.28) / 1.2;
        if (k <= 0 || k >= 1) continue;
        g.strokeStyle = `rgba(255,228,160,${1 - k})`;
        g.lineWidth = 5 * (1 - k) + 1;
        circle(sx, sy, 14 + 170 * k);
        g.stroke();
      }
      for (let i = 0; i < 70; i++) {
        const span = 0.7 + rnd(i + 400) * 1.1;
        if (since > span) continue;
        const a = rnd(i + 100) * Math.PI * 2;
        const v = 60 + rnd(i + 200) * 230;
        g.fillStyle = `rgba(255,${205 + Math.round(rnd(i + 300) * 45)},130,${1 - since / span})`;
        circle(sx + Math.cos(a) * v * since, sy + (Math.sin(a) * v - 80) * since + 90 * since * since, (1 + rnd(i + 500) * 3) * (1 - since / span) + 0.5);
        g.fill();
      }
      const drop = Math.min(1, since / 0.55);
      const big = 1 + 3.2 * (1 - drop) ** 3;
      g.save();
      g.translate(sx, sy);
      g.rotate(((((t.lon * 7 + t.lat * 13) % 40) - 20) * -Math.PI) / 180);
      g.globalAlpha = Math.min(1, since / 0.2);
      g.shadowColor = "rgba(255,214,120,.95)";
      g.shadowBlur = 22;
      g.drawImage(footImage.image, -19 * big, -38 * big, 38 * big, 76 * big);
      g.restore();
    }

    // la loupe sur l'endroit exact
    const lens = step(4.5, 5.3);
    if (job.near && lens > 0) {
      const cx = 566;
      const cy = 640;
      const r = 112 * (0.6 + 0.4 * lens);
      const a = Math.atan2(sy - cy, sx - cx);
      g.globalAlpha = lens;
      g.setLineDash([4, 8]);
      g.strokeStyle = "#f4d58d";
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(sx - Math.cos(a) * 36, sy - Math.sin(a) * 36);
      g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      g.stroke();
      g.setLineDash([]);
      g.save();
      circle(cx, cy, r);
      g.clip();
      g.fillStyle = "#101830";
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
      const z = 1 + 0.18 * step(4.5, FILM_S);
      g.drawImage(job.near, cx - r * z, cy - r * z, r * 2 * z, r * 2 * z);
      g.shadowColor = "rgba(0,0,0,.75)";
      g.shadowBlur = 14;
      g.drawImage(footImage.image, cx - 23, cy - 46, 46, 92);
      g.restore();
      g.strokeStyle = "#f4d58d";
      g.lineWidth = 4;
      circle(cx, cy, r);
      g.stroke();
      g.globalAlpha = 1;
    }

    // cadre et textes
    const gold = g.createLinearGradient(130, 0, 590, 0);
    gold.addColorStop(0, "#d2a448");
    gold.addColorStop(0.5, "#fff0bd");
    gold.addColorStop(1, "#d2a448");
    g.strokeStyle = gold;
    g.lineWidth = 2;
    g.strokeRect(18, 18, W - 36, H - 36);
    g.textAlign = "center";
    const text = (words, y, px2, style, fill, alpha) => {
      if (alpha <= 0 || !words) return;
      let k = px2;
      do {
        g.font = `${style} ${k}px Georgia, "Times New Roman", serif`;
        k -= 2;
      } while (g.measureText(words).width > 630 && k > 12);
      g.globalAlpha = alpha;
      g.fillStyle = fill;
      g.fillText(words, W / 2, y + (1 - alpha) * 14);
      g.globalAlpha = 1;
    };
    text("L O O K M I Z", 60, 19, "bold", gold, step(0, 0.7));
    text(t.gift ? "Une trace radio pour" : `Ma trace radio ${on(t.planet)}`, 102, 30, "italic", "#dce3ff", step(0.4, 1.1));
    text(t.name, 172, 68, "bold", gold, step(0.7, 1.5));
    text("Par les ondes radio…", 806, 28, "italic", "#ffe9ad", step(1.4, 1.9) * (1 - step(3.4, 3.9)));
    const world = planetOf(t.planet).name;
    text(t.gift && job.where !== world ? `${job.where} · ${world}` : job.where, 802, 30, "normal", "#ffffff", step(4.2, 5));
    text(job.words && `« ${job.words} »`, 850, 32, "italic", "#ffe9ad", step(5.4, 6.2));
    text(t.gift && `De la part de ${t.gift.from}`, job.words ? 888 : 852, 25, "italic", "#dce3ff", step(5.9, 6.7));
    text(RADIO.footer, 924, 18, "bold", gold, step(0.4, 1.1));
  }
  let card = null;
  function renderCard() {
    if (!card || !card.shot) return;
    const job = card;
    const cv = drawCard(job.t, job.shot, job.near, job.where, $("card-msg").value.trim());
    job.file = null;
    cv.toBlob((blob) => {
      if (card !== job) return;
      job.file = new File([blob], "ma-trace-lookmiz.png", { type: "image/png" });
      if (job.imageUrl) URL.revokeObjectURL(job.imageUrl);
      job.imageUrl = URL.createObjectURL(blob);
      $("card-img").src = job.imageUrl;
      $("card-wait").hidden = true;
    }, "image/png");
  }
  async function openCard(t, animate) {
    dropCard();
    const job = (card = { t });
    $("mine").hidden = true;
    $("card").hidden = false;
    $("card-img").removeAttribute("src");
    $("card-wait").hidden = false;
    $("card-msg").value = (t.gift && t.gift.word) || "";
    showView("card");
    $("card-film").hidden = !FILM_TYPE;
    $("card-film").disabled = true;
    if (current.id !== t.planet) choose(planetOf(t.planet));
    for (let i = 0; i < 60 && !cache.has(t.planet); i++) await new Promise((ok) => setTimeout(ok, 250));
    const [near, where] = await Promise.all([closeUp(t), placeName(t)]);
    if (card !== job) return;
    job.shot = snapshot(t);
    job.bare = snapshot(t, true);
    job.near = near;
    job.where = where;
    renderCard();
    $("card-film").disabled = false;
    if (!animate) return;
    // sans geste préalable (retour de paiement), le son est bloqué : un toucher lance la vidéo sonore
    if (!Audio3 || audible()) playFilm();
    else $("card-film").textContent = "Voir l'animation avec le son";
  }

  // ce qui est affiché : la carte, la vidéo en cours d'enregistrement, ou la vidéo prête
  function showView(view) {
    if (!card) return;
    card.view = view;
    const video = $("film-video");
    $("card-img").hidden = view !== "card";
    $("film").hidden = view !== "recording";
    video.hidden = view !== "film";
    if (view === "film") {
      if (video.getAttribute("src") !== card.filmUrl) video.src = card.filmUrl;
      video.muted = false;
      video.play().catch(() => {
        video.muted = true;
        video.play().catch(() => {});
      });
    } else video.pause();
    $("card-msg").hidden = view !== "card";
    $("film-status").hidden = view === "card";
    if (view === "film") $("film-status").textContent = "Ta vidéo est prête : envoie-la ou télécharge-la.";
    $("card-film").textContent = view === "card" ? "Voir l'animation vidéo" : "Revenir à la carte";
    $("card-share").textContent = view === "card" ? "Envoyer la carte" : "Envoyer la vidéo";
    $("card-share").disabled = $("card-save").disabled = view === "recording";
  }
  let take = null; // enregistrement en cours
  function stopTake() {
    if (!take) return;
    const run = take;
    take = null;
    cancelAnimationFrame(run.frame);
    if (run.sound) run.sound.disconnect();
    if (run.recorder.state !== "inactive") run.recorder.stop();
  }
  function dropCard() {
    stopTake();
    const video = $("film-video");
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (card && card.filmUrl) URL.revokeObjectURL(card.filmUrl);
    if (card && card.imageUrl) URL.revokeObjectURL(card.imageUrl);
    card = null;
  }
  // joue l'animation et l'enregistre en même temps
  function playFilm() {
    const job = card;
    if (!job || !job.bare || !FILM_TYPE) return;
    const words = $("card-msg").value.trim();
    stopTake();
    soundOn();
    if (job.film && job.words === words && (job.loud || !audible())) return showView("film");
    job.words = words;
    job.film = null;
    const film = $("film");
    const g = film.getContext("2d");
    drawFilm(g, 0, job);
    let recorder;
    let sound = null;
    try {
      const stream = film.captureStream(30);
      job.loud = audible();
      if (job.loud) {
        // le bruit s'entend pendant l'enregistrement et entre dans la vidéo
        const tape = audio.createMediaStreamDestination();
        sound = audio.createGain();
        sound.connect(tape);
        sound.connect(audio.destination);
        stream.addTrack(tape.stream.getAudioTracks()[0]);
      }
      recorder = new MediaRecorder(stream, { mimeType: FILM_TYPE, videoBitsPerSecond: 5000000 });
      recorder.start();
      if (sound) radioSound(sound, audio.currentTime + 1.2, 2.3);
    } catch (e) {
      $("card-film").hidden = true;
      return toast("La vidéo n'est pas possible sur cet appareil : la carte reste disponible.", 5000);
    }
    const run = (take = { recorder, sound });
    const parts = [];
    recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
    recorder.onstop = () => {
      if (take !== run || card !== job) return; // abandonnée
      take = null;
      if (sound) sound.disconnect();
      const type = FILM_TYPE.split(";")[0];
      job.film = new File(parts, `ma-trace-lookmiz.${type.endsWith("mp4") ? "mp4" : "webm"}`, { type });
      if (job.filmUrl) URL.revokeObjectURL(job.filmUrl);
      job.filmUrl = URL.createObjectURL(job.film);
      showView("film");
    };
    showView("recording");
    const start = performance.now();
    const next = (now) => {
      const s = Math.max(0, (now - start) / 1000);
      drawFilm(g, Math.min(s, FILM_S), job);
      $("film-status").textContent = `Ta vidéo s'enregistre… ${Math.max(1, Math.ceil(FILM_S - s))} s`;
      if (s < FILM_S + 0.2) run.frame = requestAnimationFrame(next);
      else recorder.stop();
    };
    run.frame = requestAnimationFrame(next);
  }
  $("card-film").addEventListener("click", () => {
    if (!card) return;
    if (card.view === "card") return playFilm();
    stopTake();
    showView("card");
  });

  const shown = () => card && (card.view === "film" ? card.film : card.file);
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  function saveShown() {
    const file = shown();
    if (!file) return toast("Un instant, je prépare le fichier…", 2500);
    // sur iPhone, c'est le menu de partage qui propose « Enregistrer »
    if (apple && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    toast("C'est enregistré dans tes téléchargements.", 4000);
  }
  $("card-share").addEventListener("click", () => {
    const file = shown();
    if (!file) return toast("Un instant, je prépare le fichier…", 2500);
    const t = card.t;
    const link = `https://lookmiz.com/?voir=${t.planet}_${Math.round(t.lat * 1000)}_${Math.round(t.lon * 1000)}`;
    const text = t.gift ? `${t.name}, une trace radio t'attend ${on(t.planet)} : ${link}` : `Ma trace radio ${on(t.planet)} : ${link}`;
    if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], text }).catch(() => {});
    else {
      saveShown();
      toast(`La ${card.view === "film" ? "vidéo" : "carte"} est enregistrée : tu peux l'envoyer à qui tu veux.`, 5000);
    }
  });
  $("card-save").addEventListener("click", saveShown);
  $("card-close").addEventListener("click", () => {
    $("card").hidden = true; // on ferme d'abord, on range ensuite
    $("toast").hidden = true;
    dropCard();
    setZoom(1); // retour à la planète entière
  });
  let typing = 0;
  $("card-msg").addEventListener("input", () => {
    clearTimeout(typing);
    typing = setTimeout(renderCard, 400);
  });
  $("night").addEventListener("click", () => {
    nightWanted = nightWanted ? 0 : 1;
    $("night").textContent = nightWanted ? "Voir le jour" : "Voir la nuit";
  });
  for (const id of ["about", "terms-link"]) $(id).addEventListener("click", () => ($("info").hidden = false));
  $("info-close").addEventListener("click", () => ($("info").hidden = true));

  async function refreshServer() {
    if (!API) return false;
    try {
      const state = await fetch(`${API}/api/state`, { cache: "no-store" }).then((r) => r.json());
      const changed = JSON.stringify(state.traces) !== JSON.stringify(paid) || JSON.stringify(state.pay) !== JSON.stringify(payLink);
      paid = (state.traces || []).filter(valid);
      payLink = state.pay || null;
      const found = pending && paid.find((t) => t.ref === pending.ref);
      if (found) {
        const returned = pending.back;
        trials = trials.filter((t) => !samePlace(t, pending)); // la version non payée n'a plus lieu d'être
        write("lookmiz_traces", trials);
        bought.push({ ...pending, back: false, name: found.name, amount: found.amount });
        pending = null;
        write("lookmiz_pending", null);
        if (returned) toast("C'est fait : ta trace est visible par tout le monde.", 7000);
      }
      bought = bought.filter((m) => paid.some((t) => t.ref === m.ref)); // retirées entre-temps
      write("lookmiz_mine", bought);
      if (changed || found) {
        sendText();
        updateMine();
        if (mode === "browse") {
          buildTraces();
          buildLabels();
        }
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  for (const p of PLANETS) {
    const b = document.createElement("button");
    b.type = "button";
    b.role = "tab";
    b.dataset.id = p.id;
    b.innerHTML = `<i style="--a:${p.dot[0]};--b:${p.dot[1]}"></i>${p.short}`;
    b.addEventListener("click", () => choose(p));
    $("planets").appendChild(b);
  }
  // petites planètes du menu, dessinées à partir de leurs vraies images
  const WIKI_SMALL = (file) => {
    const name = file.split("/").pop();
    return `${WIKI}/thumb/${file}/330px-${name}`;
  };
  const SMALL = {
    terre: () => loadImage(`${EARTH}&WIDTH=256&HEIGHT=128`),
    lune: () => mosaic("Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02", 0),
    mars: () => mosaic("Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m", 0),
    mercure: () => mosaic("Mercury/EQ/Mercury_MESSENGER_MDIS_Basemap_LOI_Mosaic_Global_166m", 0),
    venus: () => loadImage(WIKI_SMALL("6/63/Solarsystemscope_texture_2k_venus_atmosphere.jpg")),
    jupiter: () => loadImage(WIKI_SMALL("b/be/Solarsystemscope_texture_2k_jupiter.jpg")),
    saturne: () => loadImage(WIKI_SMALL("e/ea/Solarsystemscope_texture_2k_saturn.jpg")),
    uranus: () => loadImage(WIKI_SMALL("9/95/Solarsystemscope_texture_2k_uranus.jpg")),
    neptune: () => loadImage(WIKI_SMALL("1/1e/Solarsystemscope_texture_2k_neptune.jpg")),
  };
  function miniature(p, source) {
    const flatMap = canvas(256, 128);
    const f = flatMap.getContext("2d");
    f.drawImage(source, 0, 0, 256, 128);
    const data = f.getImageData(0, 0, 256, 128).data;
    const S = 92;
    const R = p.ring ? 26 : 40;
    const ball = canvas(S, S);
    const out = ball.getContext("2d").createImageData(S, S);
    const tilt = Math.max(-0.5, Math.min(0.5, p.view[0] * D2R * 0.7));
    for (let j = 0; j < S; j++)
      for (let i = 0; i < S; i++) {
        const x = (i + 0.5 - S / 2) / R;
        const y = -(j + 0.5 - S / 2) / R;
        const r = Math.hypot(x, y);
        if (r > 1.03) continue;
        const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
        const lat = Math.asin(Math.max(-1, Math.min(1, y * Math.cos(tilt) + z * Math.sin(tilt))));
        const lon = Math.atan2(x, z * Math.cos(tilt) - y * Math.sin(tilt)) / D2R + p.view[1];
        const u = Math.floor(((((lon + 180) / 360) % 1) + 1) % 1 * 255);
        const v = Math.max(0, Math.min(127, Math.floor((0.5 - lat / Math.PI) * 128)));
        const at = (v * 256 + u) * 4;
        let c = [data[at], data[at + 1], data[at + 2]];
        if (p.tint) {
          const lum = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255;
          c = c.map((k, n) => k * (1 - p.tint[3]) + p.tint[n] * 255 * (1 + (lum - p.tintMid) * 0.75) * p.tint[3]);
        }
        const light = (0.3 + 0.92 * Math.max(0, -0.52 * x + 0.4 * y + 0.75 * z)) * (p.gain || 1);
        const o = (j * S + i) * 4;
        out.data.set([c[0] * light, c[1] * light, c[2] * light, Math.max(0, Math.min(1, (1.0 - r) * R + 0.5)) * 255], o);
      }
    ball.getContext("2d").putImageData(out, 0, 0);
    if (!p.ring) return ball;
    const cv = canvas(S, S);
    const g = cv.getContext("2d");
    const rings = (from, to) => {
      for (const [rx, wide, color] of [[43, 5, "rgba(214,194,150,.9)"], [36, 5, "rgba(240,224,186,.95)"], [30, 2, "rgba(150,132,108,.7)"]]) {
        g.strokeStyle = color;
        g.lineWidth = wide;
        g.beginPath();
        g.ellipse(S / 2, S / 2, rx, rx * 0.32, -0.28, from, to);
        g.stroke();
      }
    };
    rings(Math.PI, Math.PI * 2);
    g.drawImage(ball, 0, 0);
    rings(0, Math.PI);
    return cv;
  }
  async function miniatures() {
    for (const p of PLANETS) {
      const source = await SMALL[p.id]();
      if (!source) continue;
      try {
        const holder = [...$("planets").children].find((b) => b.dataset.id === p.id).firstElementChild;
        holder.appendChild(miniature(p, source));
        holder.classList.add("ready");
      } catch (e) {
        /* image illisible : la pastille de couleur reste */
      }
    }
  }
  view.addEventListener("pointerdown", () => {
    intro = 0;
    $("intro").hidden = true;
  });

  /* ================= boucle d'affichage ================= */
  let before = performance.now();
  let lastTiles = 0;
  const inverse = new T.Quaternion();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!$("card").hidden || !$("info").hidden) {
      before = now;
      return;
    }
    const dt = Math.min(0.05, (now - before) / 1000);
    before = now;
    const alt = camera.position.z - 1;
    const arrival = now < intro; // au premier instant, on arrive de loin en douceur
    if (!pointers.size) {
      if (glide) {
        const k = 1 - Math.pow(arrival ? 0.24 : 0.002, dt);
        yaw += (glide.yaw - yaw) * k;
        pitch += (glide.pitch - pitch) * k;
        if (Math.abs(glide.yaw - yaw) + Math.abs(glide.pitch - pitch) < 0.0005 * Math.min(1, alt)) glide = null;
      } else {
        yaw += spinY;
        pitch += spinX;
        const slow = Math.pow(0.04, dt);
        spinX *= slow;
        spinY *= slow;
        if (mode === "browse" && zoom < 1.35 && now - lastTouch > 3500) yaw += dt * 0.075;
      }
    }
    pitch = Math.max(-1.5, Math.min(1.5, pitch));
    if (zoom > 1.6) $("tip").classList.add("off");
    globe.rotation.set(pitch, yaw, 0);
    // approche en douceur, de loin jusqu'au ras du sol
    const wanted = (baseDistance - 1) / zoom;
    const next = alt * Math.pow(Math.max(current.minAlt, wanted) / Math.max(alt, 1e-6), 1 - Math.pow(arrival ? 0.2 : 0.0005, dt));
    camera.position.z = 1 + next;
    camera.near = Math.max(0.0003, Math.min(0.1, next * 0.25));
    camera.updateProjectionMatrix();
    camera.lookAt(0, 0, 0);
    night += (nightWanted - night) * (1 - Math.pow(0.02, dt));
    shared.night.value = night;
    cloudSpin += dt * 0.0035;
    clouds.rotation.y = cloudSpin;
    cloudMat.uniforms.opacity.value = clouds.userData.ready ? 0.82 * Math.max(0, Math.min(1, (next - 0.25) / 1.6)) : 0;
    borders.material.opacity = Math.min(next < 1.5 ? 0.55 : 0.34, Math.max(0, (next - 0.04) * 2.2)); // les traits s'effacent au ras du sol
    halo.visible = !!current.atmo && next > 0.5;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    shared.sunLocal.value.copy(SUN).applyQuaternion(inverse.copy(globe.quaternion).invert());
    for (const m of traces.children) fit(m);
    if (now - lastTiles > 180) {
      lastTiles = now;
      selectTiles();
      moreCities(next);
    }
    renderer.render(scene, camera);
    effects(now, dt);
    placeLabels();
  }

  window.addEventListener("resize", resize);
  if (document.fonts) document.fonts.ready.then(resize);
  // retour de paiement (?merci) ou lien reçu en cadeau (?voir)
  const params = new URLSearchParams(location.search);
  const back = params.has("merci") && !!pending;
  const seen = /^([a-z]+)_(-?\d+)_(-?\d+)$/.exec(params.get("voir") || "");
  if (back) {
    pending.back = true;
    write("lookmiz_pending", pending);
  }
  if (params.has("merci") || params.has("voir") || params.has("moi")) history.replaceState(null, "", location.pathname);
  // lien du propriétaire : autorise ce téléphone à poser des traces gratuitement
  if (params.has("moi"))
    fetch(`${API}/api/enroll`, { method: "POST", body: new URLSearchParams() })
      .then((r) => r.json())
      .then((answer) => {
        if (answer.done) {
          freeKey = answer.key;
          write("lookmiz_libre", freeKey);
          sendText();
          toast("C'est activé : sur ce téléphone, tes traces sont gratuites.", 9000);
        } else toast(freeKey ? "Ce téléphone est déjà en mode gratuit." : "Ce lien gratuit n'est plus actif.", 8000);
      })
      .catch(() => toast("La connexion n'a pas marché. Rouvre le lien.", 8000));
  const target = back ? pending : seen && planetOf(seen[1]) ? { planet: seen[1], lat: Number(seen[2]) / 1000, lon: Number(seen[3]) / 1000 } : null;
  choose((target && planetOf(target.planet)) || PLANETS[0]);
  if (target) {
    $("intro").hidden = true;
    visit(target);
  } else {
    // arrivée : la Terre approche depuis le fond de l'espace
    intro = performance.now() + 3000;
    glide = { pitch, yaw };
    yaw -= 2.4;
    camera.position.z = 1 + (baseDistance - 1) * 3.4;
    setTimeout(() => ($("intro").hidden = true), 3300);
  }
  setTimeout(miniatures, 900);
  if (back) {
    const bought0 = pending;
    toast("Merci ! Ta trace apparaît dans quelques instants.", 7000);
    setTimeout(() => celebrate(bought0, true), 1200);
    setTimeout(() => openCard(bought0, true), 4800);
  } else if (target) setTimeout(() => celebrate(target, true), 1200); // lien reçu : l'onde mène à la trace
  sendText();
  updateMine();
  refreshServer();
  let polls = 0;
  const poll = setInterval(() => {
    if (!pending || ++polls > 20) return clearInterval(poll);
    refreshServer();
  }, 4000);
  setInterval(() => document.visibilityState === "visible" && refreshServer(), 60000);
  requestAnimationFrame(frame);

  window.Monde = {
    choose: (id) => choose(PLANETS.find((p) => p.id === id)),
    goto: (lat, lon, alt) => {
      flyTo(lat, lon);
      if (alt) setZoom((baseDistance - 1) / alt);
    },
    tap: (x, y) => tap(x, y),
    radio: (lat, lon) => celebrate({ planet: current.id, lat, lon }, true),
    state: () => ({ id: current.id, zoom, alt: camera.position.z - 1, mode, loaded: cache.has(current.id), relief: shared.hasHeight.value, tiles: [...tiles.values()].filter((t) => t.planet === current.id && t.state === "ok").length, failed: [...tiles.values()].filter((t) => t.state === "fail").length, labels: tags.length, traces: traces.children.length }),
  };
})();
