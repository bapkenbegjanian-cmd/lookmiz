// Globe en 3D d'un astre : photos de la sonde (tuiles NASA) éclairées exactement comme à l'instant présent.
(function () {
  "use strict";
  const C = window.Ciel;
  const TREK = "https://trek.nasa.gov/tiles";
  C.LAYERS = {
    Moon: { url: `${TREK}/Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02/1.0.0/default/default028mm`, max: 8, lambert: 0, gain: 1.25 },
    Mars: { url: `${TREK}/Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m/1.0.0/default/default028mm`, max: 7, lambert: 1, gain: 1.15 },
    Mercury: { url: `${TREK}/Mercury/EQ/Mercury_MESSENGER_MDIS_Basemap_LOI_Mosaic_Global_166m/1.0.0/default/default028mm`, max: 7, lambert: 0, gain: 1.2 },
  };

  const loadImage = (src) =>
    new Promise((ok) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => ok(img);
      img.onerror = () => ok(null);
      img.src = src;
    });

  // Assemble une image de l'astre entier à partir des tuiles d'un niveau (niveau 2 : 2048 px de large, niveau 3 : 4096 px)
  async function mosaic(body, level) {
    const cols = 2 ** (level + 1);
    const rows = 2 ** level;
    const cv = document.createElement("canvas");
    cv.width = cols * 256;
    cv.height = rows * 256;
    const g = cv.getContext("2d");
    const queue = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) queue.push([x, y]);
    let got = 0;
    const worker = async () => {
      while (queue.length) {
        const [x, y] = queue.shift();
        const img = await loadImage(`${C.LAYERS[body].url}/${level}/${y}/${x}.jpg`);
        if (img) {
          g.drawImage(img, x * 256, y * 256, 256, 256);
          got++;
        }
      }
    };
    await Promise.all(Array.from({ length: 8 }, worker));
    return got ? cv : null;
  }

  const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const FS = `precision highp float;
uniform sampler2D tex;uniform vec3 uR,uU,uV,uL;uniform vec2 uC;uniform float uRad,uLambert,uGain,uNight;
void main(){
  vec2 p=(gl_FragCoord.xy-uC)/uRad;float r=length(p);
  if(r>1.0){discard;}
  float z=sqrt(1.0-r*r);
  vec3 n=p.x*uR+p.y*uU+z*uV;
  float lat=asin(clamp(n.z,-1.0,1.0)),lon=atan(n.y,n.x);
  vec3 col=texture2D(tex,vec2(lon/6.28318530718+0.5,0.5-lat/3.14159265359)).rgb;
  float mu0=dot(n,uL);
  float ls=mu0>0.0?2.0*mu0/(mu0+z+0.02):0.0;
  float lb=pow(max(mu0,0.0),0.75)*1.15;
  float light=mix(ls,lb,uLambert)*smoothstep(-0.015,0.07,mu0);
  vec3 c=pow(col*(uGain*light),vec3(0.86))+col*vec3(0.8,0.95,1.35)*uNight;
  float a=smoothstep(1.0,1.0-1.6/uRad,r);
  gl_FragColor=vec4(c*a,a);
}`;

  // canvas : zone de dessin ; options : { body, interactive, onChange }
  C.Globe = function (canvas, { body, interactive = true, onChange = () => {} }) {
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true });
    if (!gl) return null;
    const shader = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(["uR", "uU", "uV", "uL", "uC", "uRad", "uLambert", "uGain", "uNight"].map((n) => [n, gl.getUniformLocation(prog, n)]));
    const texture = gl.createTexture();
    let ready = false;
    let level = 0;

    function upload(image) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      ready = true;
    }

    const state = { zoom: 1, x: 0, y: 0, aspect: null, up: "upSky" };
    let basis = null;

    function render() {
      if (!state.aspect) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const V = state.aspect.view;
      let up = state.aspect[state.up];
      up = C.norm(C.sub(up, C.mul(V, C.dot(up, V))));
      const R = C.norm(C.cross(up, V));
      const base = Math.min(w, h) * 0.46;
      const radius = base * state.zoom;
      const limit = state.zoom < 1.05 ? 0 : radius - base * 0.35; // sans zoom, l'astre reste au centre
      state.x = Math.max(-limit, Math.min(limit, state.x));
      state.y = Math.max(-limit, Math.min(limit, state.y));
      basis = { R, U: up, V, cx: w / 2 + state.x, cy: h / 2 + state.y, radius, w, h };
      if (ready) {
        gl.uniform3fv(u.uR, R);
        gl.uniform3fv(u.uU, up);
        gl.uniform3fv(u.uV, V);
        gl.uniform3fv(u.uL, state.aspect.light);
        gl.uniform2f(u.uC, basis.cx * dpr, (h - basis.cy) * dpr);
        gl.uniform1f(u.uRad, radius * dpr);
        gl.uniform1f(u.uLambert, C.LAYERS[body].lambert);
        gl.uniform1f(u.uGain, C.LAYERS[body].gain);
        // lumière cendrée : le côté nuit de la Lune est éclairé par la Terre, surtout quand la Lune est en fin croissant
        gl.uniform1f(u.uNight, body === "Moon" ? 0.025 + 0.07 * (1 - C.dot(V, state.aspect.light)) / 2 : 0.012);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      onChange(api);
    }

    async function load() {
      const first = await mosaic(body, 2);
      if (!first) return false;
      upload(first);
      level = 2;
      render();
      if (gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096) {
        mosaic(body, 3).then((better) => {
          if (better) {
            upload(better);
            level = 3;
            render();
          }
        });
      }
      return true;
    }

    // position à l'écran d'un lieu (latitude, longitude) ; null s'il est sur la face cachée
    function project(lat, lon) {
      if (!basis) return null;
      const a = lat * C.D2R;
      const o = lon * C.D2R;
      const n = [Math.cos(a) * Math.cos(o), Math.cos(a) * Math.sin(o), Math.sin(a)];
      if (C.dot(n, basis.V) < 0.22) return null;
      const x = basis.cx + C.dot(n, basis.R) * basis.radius;
      const y = basis.cy - C.dot(n, basis.U) * basis.radius;
      return x < 0 || y < 0 || x > basis.w || y > basis.h ? null : { x, y, lit: C.dot(n, state.aspect.light) > 0 };
    }
    // lieu situé au centre de l'écran
    function center() {
      if (!basis) return { lat: 0, lon: 0 };
      let x = (basis.w / 2 - basis.cx) / basis.radius;
      let y = (basis.cy - basis.h / 2) / basis.radius;
      const r = Math.hypot(x, y);
      if (r > 0.98) {
        x *= 0.98 / r;
        y *= 0.98 / r;
      }
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      const n = C.add(C.add(C.mul(basis.R, x), C.mul(basis.U, y)), C.mul(basis.V, z));
      return { lat: Math.asin(Math.max(-1, Math.min(1, n[2]))) * C.R2D, lon: Math.atan2(n[1], n[0]) * C.R2D };
    }

    function zoomAt(factor, px, py) {
      const z = Math.max(1, Math.min(7, state.zoom * factor));
      const k = z / state.zoom;
      const dx = px - canvas.clientWidth / 2;
      const dy = py - canvas.clientHeight / 2;
      state.x = dx - (dx - state.x) * k;
      state.y = dy - (dy - state.y) * k;
      state.zoom = z;
      render();
    }

    if (interactive) {
      const points = new Map();
      let spread = 0;
      const local = (e) => {
        const r = canvas.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      };
      canvas.addEventListener("pointerdown", (e) => {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (err) {
          /* pointeur déjà relâché */
        }
        points.set(e.pointerId, local(e));
        spread = 0;
      });
      canvas.addEventListener("pointermove", (e) => {
        const old = points.get(e.pointerId);
        if (!old) return;
        const now = local(e);
        points.set(e.pointerId, now);
        const list = [...points.values()];
        if (list.length === 2) {
          const d = Math.hypot(list[0].x - list[1].x, list[0].y - list[1].y);
          if (spread) zoomAt(d / spread, (list[0].x + list[1].x) / 2, (list[0].y + list[1].y) / 2);
          spread = d;
        } else {
          state.x += now.x - old.x;
          state.y += now.y - old.y;
          render();
        }
      });
      const release = (e) => {
        points.delete(e.pointerId);
        spread = 0;
      };
      canvas.addEventListener("pointerup", release);
      canvas.addEventListener("pointercancel", release);
      canvas.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          const p = local(e);
          const delta = Math.max(-600, Math.min(600, e.deltaY * (e.deltaMode === 1 ? 33 : 1)));
          zoomAt(Math.exp(-delta * 0.0018), p.x, p.y);
        },
        { passive: false }
      );
      canvas.addEventListener("dblclick", (e) => {
        const p = local(e);
        if (state.zoom > 1.5) {
          state.zoom = 1;
          render();
        } else zoomAt(3, p.x, p.y);
      });
    }

    const api = {
      state,
      load,
      render,
      project,
      center,
      get level() {
        return level;
      },
      set(aspect) {
        state.aspect = aspect;
        render();
      },
    };
    return api;
  };
})();
