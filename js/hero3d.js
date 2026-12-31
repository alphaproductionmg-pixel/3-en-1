/* Arène 3D du menu principal — Three.js embarqué (fonctionne hors ligne).
   Mobs low-poly face à face, caméra qui suit légèrement le doigt/souris. */
(function () {
  "use strict";

  var container = document.getElementById("hero3d");
  var loading = document.getElementById("heroLoading");
  if (!container || typeof THREE === "undefined") {
    if (loading) loading.textContent = "Arène 3D indisponible sur cet appareil";
    return;
  }

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: document.getElementById("webglCanvas"), antialias: true, alpha: true });
  } catch (e) {
    if (loading) loading.textContent = "Arène 3D indisponible sur cet appareil";
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(42, 2, 0.1, 100);
  camera.position.set(0, 3.3, 8.1);

  /* --- Lumières --- */
  scene.add(new THREE.HemisphereLight(0xbfeaff, 0x3d7a2e, 0.85));
  var sun = new THREE.DirectionalLight(0xffffff, 1.15);
  sun.position.set(4, 7, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -6; sun.shadow.camera.right = 6;
  sun.shadow.camera.top = 6; sun.shadow.camera.bottom = -6;
  sun.shadow.camera.far = 20;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  var fill = new THREE.DirectionalLight(0xaad4ff, 0.35);
  fill.position.set(-4, 3, -2);
  scene.add(fill);

  /* --- Helpers --- */
  function mat(color, opts) {
    var o = { color: color, roughness: 0.65, metalness: 0 };
    if (opts) for (var k in opts) o[k] = opts[k];
    return new THREE.MeshStandardMaterial(o);
  }
  function add(parent, geo, material, x, y, z) {
    var m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  /* --- Île et arène --- */
  var island = new THREE.Group();
  scene.add(island);

  var top = add(island, new THREE.CylinderGeometry(4.7, 4.45, 0.5, 24), mat(0x57b84a, { flatShading: true }), 0, -0.25, 0);
  top.castShadow = false;
  var under = add(island, new THREE.ConeGeometry(4.4, 1.9, 24), mat(0x9a6a3f, { flatShading: true }), 0, -1.4, 0);
  under.rotation.z = Math.PI;
  under.castShadow = false;

  var sand = add(island, new THREE.CircleGeometry(3.15, 36), mat(0xf2c14e, { roughness: 0.9 }), 0, 0.02, 0.15);
  sand.rotation.x = -Math.PI / 2;
  sand.scale.set(1.18, 0.78, 1);
  sand.castShadow = false;

  var lane = add(island, new THREE.PlaneGeometry(6.9, 1.15), mat(0xffe29a, { transparent: true, opacity: 0.55, roughness: 0.9 }), 0, 0.015, 0.15);
  lane.rotation.x = -Math.PI / 2;
  lane.castShadow = false;

  var baseL = add(island, new THREE.CircleGeometry(1.08, 28), mat(0x4f83ff, { transparent: true, opacity: 0.45 }), -2.3, 0.035, 0.15);
  baseL.rotation.x = -Math.PI / 2; baseL.castShadow = false;
  var baseR = add(island, new THREE.CircleGeometry(1.08, 28), mat(0xff5252, { transparent: true, opacity: 0.45 }), 2.3, 0.035, 0.15);
  baseR.rotation.x = -Math.PI / 2; baseR.castShadow = false;

  var centerDisc = add(island, new THREE.CircleGeometry(1.02, 32), mat(0xffffff, { transparent: true, opacity: 0.2 }), 0, 0.03, 0.15);
  centerDisc.rotation.x = -Math.PI / 2; centerDisc.castShadow = false;

  var ringMat = mat(0xff8a3d, { emissive: 0xcc5e00, emissiveIntensity: 0.35, transparent: true, opacity: 0.95 });
  var ring = add(island, new THREE.RingGeometry(1.02, 1.24, 40), ringMat, 0, 0.045, 0.15);
  ring.rotation.x = -Math.PI / 2;
  ring.castShadow = false;

  /* --- Décor : arbres, rochers, fleurs --- */
  function makeTree(x, z, s) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    add(g, new THREE.CylinderGeometry(0.09, 0.14, 0.62, 8), mat(0x8a5a33, { flatShading: true }), 0, 0.31, 0);
    add(g, new THREE.SphereGeometry(0.44, 8, 6), mat(0x2e8b3e, { flatShading: true }), 0, 0.88, 0);
    add(g, new THREE.SphereGeometry(0.32, 8, 6), mat(0x3fae4d, { flatShading: true }), 0.3, 0.68, 0.08);
    add(g, new THREE.SphereGeometry(0.3, 8, 6), mat(0x2e8b3e, { flatShading: true }), -0.28, 0.72, -0.05);
    island.add(g);
  }
  makeTree(-3.4, -1.9, 1.15);
  makeTree(-1.5, -2.6, 0.9);
  makeTree(1.3, -2.7, 1.25);
  makeTree(3.5, -1.8, 1.0);
  makeTree(-3.9, 0.7, 0.75);
  makeTree(3.9, 0.9, 0.8);

  var rockMat = mat(0x9aa3ad, { flatShading: true, roughness: 0.9 });
  [[-3.5, 1.8, 0.3], [3.5, 2.0, 0.36], [-2.2, -2.3, 0.22], [2.4, -2.2, 0.25]].forEach(function (r) {
    var rock = add(island, new THREE.DodecahedronGeometry(r[2]), rockMat, r[0], r[2] * 0.55, r[1]);
    rock.scale.y = 0.65;
    rock.rotation.y = r[0];
  });

  var flowerCols = [0xff7ac8, 0xffe95e, 0xffffff, 0xff8a3d];
  var seed = 42;
  function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
  for (var i = 0; i < 16; i++) {
    var fx = -4 + rnd() * 8, fz = -2.4 + rnd() * 4.8;
    if (Math.abs(fx) < 3.4 && Math.abs(fz - 0.15) < 1.9) continue;
    var f = add(island, new THREE.SphereGeometry(0.07, 8, 6), mat(flowerCols[i % 4]), fx, 0.1, fz);
    f.castShadow = false;
  }

  /* --- Mobs --- */
  var bodyGeo = new THREE.CapsuleGeometry(0.42, 0.45, 6, 14);
  var bellyGeo = new THREE.SphereGeometry(0.3, 14, 12);
  var vestGeo = new THREE.CylinderGeometry(0.465, 0.5, 0.36, 18);
  var pantsGeo = new THREE.CylinderGeometry(0.45, 0.47, 0.3, 18);
  var beltGeo = new THREE.TorusGeometry(0.46, 0.05, 8, 22);
  var armGeo = new THREE.CapsuleGeometry(0.11, 0.28, 4, 10);
  var footGeo = new THREE.SphereGeometry(0.16, 10, 8);
  var eyeGeo = new THREE.SphereGeometry(0.115, 12, 10);
  var pupilGeo = new THREE.SphereGeometry(0.055, 10, 8);
  var cheekGeo = new THREE.SphereGeometry(0.065, 8, 6);
  var hornGeo = new THREE.ConeGeometry(0.1, 0.3, 10);
  var mouthGeo = new THREE.TorusGeometry(0.13, 0.025, 8, 16, Math.PI);
  var darkMat = mat(0x17203f, { roughness: 0.5 });
  var whiteMat = mat(0xffffff, { roughness: 0.35 });

  function makeMob(cfg) {
    var g = new THREE.Group();
    var bodyMat = mat(cfg.body);
    var accentMat = mat(cfg.accent);
    var lowerMat = mat(cfg.lower);

    [-0.22, 0.22].forEach(function (fx) {
      var foot = add(g, footGeo, lowerMat, fx, 0.1, 0.06);
      foot.scale.set(1, 0.6, 1.35);
    });

    add(g, bodyGeo, bodyMat, 0, 0.78, 0);

    if (cfg.vest) add(g, vestGeo, accentMat, 0, 0.84, 0);
    if (cfg.pants) add(g, pantsGeo, lowerMat, 0, 0.42, 0);
    var belt = add(g, beltGeo, darkMat, 0, 0.6, 0);
    belt.rotation.x = Math.PI / 2;

    var belly = add(g, bellyGeo, mat(0xffffff, { transparent: true, opacity: 0.9, roughness: 0.4 }), 0, 0.68, 0.26);
    belly.scale.set(0.95, 1.1, 0.55);
    belly.castShadow = false;

    var armL = new THREE.Group(); armL.position.set(-0.46, 0.98, 0); g.add(armL);
    add(armL, armGeo, bodyMat, 0, -0.22, 0);
    armL.rotation.z = 0.35;
    var armR = new THREE.Group(); armR.position.set(0.46, 0.98, 0); g.add(armR);
    add(armR, armGeo, bodyMat, 0, -0.22, 0);
    armR.rotation.z = -0.35;

    [-0.16, 0.16].forEach(function (ex) {
      add(g, eyeGeo, whiteMat, ex, 1.03, 0.33).castShadow = false;
      add(g, pupilGeo, darkMat, ex, 1.03, 0.42).castShadow = false;
    });
    var mouth = add(g, mouthGeo, darkMat, 0, 0.9, 0.4);
    mouth.rotation.z = Math.PI;
    mouth.castShadow = false;

    [-0.28, 0.28].forEach(function (cx) {
      var cheek = add(g, cheekGeo, mat(0xff9db1), cx, 0.9, 0.3);
      cheek.scale.set(1, 0.7, 0.4);
      cheek.castShadow = false;
    });

    var hornMat = mat(cfg.horn || 0xffe95e);
    var hl = add(g, hornGeo, hornMat, -0.24, 1.4, 0); hl.rotation.z = 0.28;
    var hr = add(g, hornGeo, hornMat, 0.24, 1.4, 0); hr.rotation.z = -0.28;

    return { group: g, armL: armL, armR: armR };
  }

  var mobs = [];
  var lineL = [
    { body: 0x4f83ff, accent: 0xff5252, lower: 0x274bdb, vest: true },
    { body: 0x35c46a, accent: 0xffb020, lower: 0xffb020, pants: true },
    { body: 0x9b6bff, accent: 0x2dd4bf, lower: 0x5a38e8, vest: true }
  ];
  var lineR = [
    { body: 0xff5252, accent: 0x17203f, lower: 0xb71c1c, vest: true },
    { body: 0xff8a3d, accent: 0xff5252, lower: 0xc65a08, pants: true },
    { body: 0xff7ac8, accent: 0x7b5cff, lower: 0xd13b8f, vest: true }
  ];
  var spots = [[-2.25, -0.95, 0.95], [-2.5, 0.22, 1.1], [-2.1, 1.35, 0.88]];

  function placeTeam(cfgs, side) {
    cfgs.forEach(function (cfg, idx) {
      var spot = spots[idx];
      var mob = makeMob(cfg);
      mob.group.position.set(side * Math.abs(spot[0]), 0, spot[1] + 0.15);
      mob.group.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      mob.group.scale.setScalar(spot[2]);
      scene.add(mob.group);
      mobs.push({ g: mob.group, armL: mob.armL, armR: mob.armR, phase: idx * 1.3 + (side > 0 ? 2.1 : 0), speed: 1.9 + idx * 0.25 });
    });
  }
  placeTeam(lineL, -1);
  placeTeam(lineR, 1);

  /* --- Gemme centrale flottante --- */
  var gemGroup = new THREE.Group();
  gemGroup.position.set(0, 2.05, 0.15);
  var gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.34),
    mat(0x22d3ee, { flatShading: true, emissive: 0x0e7490, emissiveIntensity: 0.45, roughness: 0.15, metalness: 0.1 })
  );
  gem.castShadow = true;
  gemGroup.add(gem);
  var orbit = new THREE.Group();
  for (var j = 0; j < 3; j++) {
    var mini = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), mat(0x7deffb, { flatShading: true, emissive: 0x0e7490, emissiveIntensity: 0.4 }));
    var a = (j / 3) * Math.PI * 2;
    mini.position.set(Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68);
    orbit.add(mini);
  }
  gemGroup.add(orbit);
  var gemLight = new THREE.PointLight(0x38e1ff, 0.7, 6);
  gemGroup.add(gemLight);
  scene.add(gemGroup);

  /* --- Nuages 3D --- */
  var clouds = [];
  function makeCloud(x, y, z, s) {
    var g = new THREE.Group();
    var cm = mat(0xffffff, { roughness: 1 });
    [[0, 0, 0, 0.42], [0.42, -0.05, 0.05, 0.32], [-0.4, -0.04, -0.04, 0.34], [0.1, 0.14, -0.08, 0.3]].forEach(function (p) {
      var b = add(g, new THREE.SphereGeometry(p[3], 10, 8), cm, p[0], p[1], p[2]);
      b.scale.y = 0.6;
      b.castShadow = false; b.receiveShadow = false;
    });
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    scene.add(g);
    clouds.push(g);
  }
  makeCloud(-3.2, 3.1, -2.8, 1.1);
  makeCloud(1.8, 3.5, -3.1, 0.85);
  makeCloud(3.6, 2.8, -2.4, 0.7);

  /* --- Étincelles --- */
  var sparkGeo = new THREE.BufferGeometry();
  var sparkPos = [];
  for (var k = 0; k < 70; k++) sparkPos.push(-4 + Math.random() * 8, 0.3 + Math.random() * 2.8, -2.5 + Math.random() * 5);
  sparkGeo.setAttribute("position", new THREE.Float32BufferAttribute(sparkPos, 3));
  var sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xfff3a6, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false }));
  scene.add(sparks);

  /* --- Redimensionnement --- */
  function resize() {
    var w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(resize).observe(container);

  /* --- Caméra : parallaxe au doigt / à la souris --- */
  var pointer = { x: 0, y: 0 };
  window.addEventListener("pointermove", function (e) {
    pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });

  var inView = true;
  if (typeof IntersectionObserver !== "undefined") {
    new IntersectionObserver(function (en) { inView = en[0].isIntersecting; }).observe(container);
  }

  function renderFrame(t) {
    var time = t * 0.001;

    mobs.forEach(function (m) {
      m.g.position.y = Math.abs(Math.sin(time * m.speed + m.phase)) * 0.09;
      m.armL.rotation.x = Math.sin(time * m.speed * 1.4 + m.phase) * 0.35;
      m.armR.rotation.x = -Math.sin(time * m.speed * 1.4 + m.phase) * 0.35;
    });

    gem.rotation.y = time * 1.4;
    gem.rotation.x = Math.sin(time * 0.8) * 0.25;
    gemGroup.position.y = 2.05 + Math.sin(time * 1.6) * 0.1;
    orbit.rotation.y = -time * 2.2;

    var s = 1 + Math.sin(time * 2.4) * 0.05;
    ring.scale.set(s, s, 1);
    ringMat.opacity = 0.8 + Math.sin(time * 2.4) * 0.2;

    clouds.forEach(function (c, idx) {
      c.position.x += 0.0016 + idx * 0.0004;
      if (c.position.x > 5.2) c.position.x = -5.2;
    });
    sparks.rotation.y = time * 0.05;
    sparks.position.y = Math.sin(time * 0.7) * 0.08;

    var desiredX = pointer.x * 1.05 + Math.sin(time * 0.4) * 0.18;
    var desiredY = 3.3 - pointer.y * 0.45 + Math.sin(time * 0.6) * 0.06;
    camera.position.x += (desiredX - camera.position.x) * 0.05;
    camera.position.y += (desiredY - camera.position.y) * 0.05;
    camera.position.z = 8.1 - Math.abs(pointer.x) * 0.25;
    camera.lookAt(0, 0.95, 0);

    renderer.render(scene, camera);
  }

  if (reduced) {
    renderFrame(0);
    loading.classList.add("done");
    return;
  }

  var firstFrame = true;
  function loop(t) {
    requestAnimationFrame(loop);
    if (document.hidden || !inView) return;
    renderFrame(t);
    if (firstFrame) { firstFrame = false; loading.classList.add("done"); }
  }
  requestAnimationFrame(loop);
})();
