(() => {
  'use strict';
  const T = window.THREE;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const range = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

  function open(host, options) {
    if (!T || !host.getBoundingClientRect().width) return null;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true }) ||
      canvas.getContext('webgl', { alpha: true, antialias: true });
    if (!context) return null;
    const resource = new Set();
    const materials = new Map();
    const geometries = new Map();
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(36, 1, .1, 60);
    const root = new T.Group();
    scene.add(root);
    const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    renderer.setClearColor(0, 0);
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 760 ? 1.35 : 1.6));
    const ambient = new T.HemisphereLight(0xffe8d2, 0x7681ac, 1.4);
    const sun = new T.DirectionalLight(0xffe1bd, 1.75);
    sun.position.set(-4, 7, 3);
    const rim = new T.DirectionalLight(0xc1dcff, .55);
    rim.position.set(5, 2, -5);
    scene.add(ambient, sun, rim);
    canvas.setAttribute('aria-label', options.label);
    host.append(canvas);
    const targets = [];
    const pointers = new Map();
    let first, dragged, pitch = options.pitch ?? .37, yaw = options.yaw ?? .42, zoom = 1;
    let disposed = false, frame = 0, last = -1, dirty = true, animation = null;
    const ray = new T.Raycaster();
    const target = new T.Vector3(0, options.look ?? .85, 0);

    function group(parent, x = 0, y = 0, z = 0) {
      const object = new T.Group();
      object.position.set(x, y, z);
      parent.add(object);
      return object;
    }

    function mesh(parent, key, create, color, x, y, z, sx, sy, sz, surface = {}) {
      const materialKey = JSON.stringify([color, surface]);
      if (!geometries.has(key)) {
        const geometry = create();
        geometries.set(key, geometry);
        resource.add(geometry);
      }
      if (!materials.has(materialKey)) {
        const material = new T.MeshStandardMaterial({ color, roughness: .81, ...surface });
        materials.set(materialKey, material);
        resource.add(material);
      }
      const object = new T.Mesh(geometries.get(key), materials.get(materialKey));
      object.position.set(x, y, z);
      object.scale.set(sx, sy, sz);
      parent.add(object);
      return object;
    }
    const box = (p, c, x, y, z, w, h, d, m) =>
      mesh(p, 'box', () => new T.BoxGeometry(1, 1, 1), c, x, y, z, w, h, d, m);
    const oval = (p, c, x, y, z, w, h, d, m) =>
      mesh(p, 'oval', () => new T.SphereGeometry(1, 24, 14), c, x, y, z, w, h, d, m);
    const poly = (p, c, x, y, z, w, h, d) =>
      mesh(p, 'rock', () => new T.IcosahedronGeometry(1, 0), c, x, y, z, w, h, d, { flatShading: true });
    const column = (p, c, x, y, z, r, h, tip = 1, n = 24, m) =>
      mesh(p, 'column' + tip + '/' + n, () => new T.CylinderGeometry(tip, 1, 1, n), c, x, y, z, r, h, r, m);
    function beam(p, color, from, to, radius) {
      const a = new T.Vector3(...from), b = new T.Vector3(...to), middle = a.clone().lerp(b, .5);
      const bar = column(p, color, ...middle.toArray(), radius, a.distanceTo(b), 1, 7);
      bar.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize());
      return bar;
    }
    function ring(p, color, x, y, z, r, width, opacity = 1) {
      const object = mesh(p, 'ring/' + width, () => new T.TorusGeometry(1, width, 6, 52), color,
        x, y, z, r, r, r, { transparent: opacity < 1, opacity, emissive: color, emissiveIntensity: .22 });
      object.rotation.x = Math.PI / 2;
      return object;
    }

    function updateCamera() {
      const ratio = Math.min(1, camera.aspect / (options.minimumAspect || 1.15));
      const r = (options.distance || 9) / zoom / ratio;
      camera.position.set(Math.sin(yaw) * Math.cos(pitch) * r, Math.sin(pitch) * r + target.y,
        Math.cos(yaw) * Math.cos(pitch) * r);
      camera.lookAt(target);
      dirty = true;
    }

    const resize = new ResizeObserver(() => {
      const w = host.clientWidth, h = host.clientHeight;
      if (!w || !h || disposed) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      updateCamera();
    });
    resize.observe(host);

    function controls(kind) {
      if (kind === 'reset') {
        yaw = options.yaw ?? .42;
        pitch = options.pitch ?? .37;
        zoom = 1;
      }
      if (kind === 'left' || kind === 'right') yaw += kind === 'left' ? -.28 : .28;
      if (kind === 'in' || kind === 'out') zoom = range(zoom * (kind === 'in' ? 1.2 : .84), .68, 2.45);
      updateCamera();
    }

    function down(event) {
      if (event.button > 0) return;
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, [event.clientX, event.clientY]);
      if (pointers.size === 1) {
        first = pointers.get(event.pointerId);
        dragged = false;
      } else dragged = true;
    }

    function move(event) {
      const old = pointers.get(event.pointerId);
      if (!old) return;
      const current = [event.clientX, event.clientY];
      if (pointers.size > 1) {
        const other = [...pointers].find(([key]) => key !== event.pointerId)[1];
        const previous = Math.hypot(old[0] - other[0], old[1] - other[1]);
        if (previous > 5) zoom = range(zoom * Math.hypot(current[0] - other[0], current[1] - other[1]) / previous, .68, 2.45);
      } else {
        if (Math.hypot(current[0] - first[0], current[1] - first[1]) > 5) dragged = true;
        if (dragged) {
          yaw = range(yaw - (current[0] - old[0]) * .012, options.minYaw ?? -Infinity, options.maxYaw ?? Infinity);
          pitch = range(pitch + (current[1] - old[1]) * .008, .09, 1.18);
        }
      }
      pointers.set(event.pointerId, current);
      updateCamera();
    }

    function up(event) {
      if (!pointers.delete(event.pointerId) || dragged || event.type !== 'pointerup') return;
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera({ x: (event.clientX - rect.left) / rect.width * 2 - 1,
        y: 1 - (event.clientY - rect.top) / rect.height * 2 }, camera);
      const hit = ray.intersectObjects(targets, true)[0]?.object;
      for (let object = hit; object; object = object.parent) {
        if (object.userData.pick) {
          options.onPick?.(object.userData.pick);
          break;
        }
      }
    }

    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', event => {
      event.preventDefault();
      zoom = range(zoom * Math.exp(-event.deltaY * .001), .68, 2.45);
      updateCamera();
    }, { passive: false });

    function loop(ms) {
      if (disposed) return;
      frame = requestAnimationFrame(loop);
      if (document.hidden || !host.offsetWidth || ms - last < 33) return;
      const animated = !motion.matches && !document.documentElement.classList.contains('sys-reduce-motion');
      if (!animated && !dirty) return;
      last = ms;
      animation?.(ms / 1000, animated);
      renderer.render(scene, camera);
      const point = options.marker?.object?.getWorldPosition(new T.Vector3()).project(camera);
      if (point) {
        options.marker.button.style.left = ((point.x + 1) * 50).toFixed(2) + '%';
        options.marker.button.style.top = ((1 - point.y) * 50).toFixed(2) + '%';
      }
      dirty = false;
    }
    function light(night, colors = {}) {
      ambient.color.set(night ? 0xaabdff : colors.sky || 0xffecd6);
      ambient.groundColor.set(night ? 0x7762a5 : 0x9097ae);
      ambient.intensity = night ? 1.12 : 1.45;
      sun.color.set(night ? 0x9db5fc : colors.sun || 0xffe1bd);
      sun.intensity = night ? .65 : 1.68;
      rim.intensity = night ? .8 : .55;
      dirty = true;
    }

    function dispose(lost = false) {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      canvas.removeEventListener('webglcontextlost', loseContext);
      for (const item of resource) item.dispose();
      renderer.dispose();
      if (!lost) renderer.forceContextLoss();
      canvas.remove();
    }
    function loseContext(event) {
      event.preventDefault();
      dispose(true);
      options.onFallback?.();
    }
    canvas.addEventListener('webglcontextlost', loseContext);
    frame = requestAnimationFrame(loop);
    return { root, group, box, oval, poly, column, beam, ring, mesh, light, controls, dispose,
      redraw: () => { dirty = true; }, animate: callback => { animation = callback; dirty = true; },
      pick: (object, id) => { object.userData.pick = id; targets.push(object); } };
  }
  window.StarlightStage = { open, T };
})();
