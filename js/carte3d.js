/* Carte principale 3D — interface 3D de 3-en-1 (règles : GAMEPLAY.md, section 2).
   Three.js embarqué, vue fixe sans rotation : un doigt déplace la carte dans
   le sens du geste, deux doigts pincent pour zoomer. Boutons jour/nuit et
   herbe. Terrain vallonné avec route verticale, étang, Nid central et
   escouades bleues/rouges. Optimisé Android : antialias désactivé,
   pixel ratio 1, ombres 1024, terrain 80x80 segments. */
(function () {
  "use strict";

  var screen = document.getElementById("carte3dScreen");
  var wrap = document.getElementById("carte3dWrap");
  var canvas = document.getElementById("carte3dCanvas");
  var fallbackEl = document.getElementById("carte3dFallback");
  var dayNightBtn = document.getElementById("carteDayNight");
  var grassBtn = document.getElementById("carteGrass");
  if (!screen || !wrap || !canvas) return;

  var POND = { x: -27, z: 26 };
  var WATER_Y = -1.1;
  var BOUNDS = { x: 48, z: 68 };
  var MIN_DIST = 24, MAX_DIST = 85;

  /* --- État de la caméra --- */
  var target = { x: 0, z: 6 };
  var zoomDist = 52;
  var night = false, grassOn = true;
  var inited = false, webglOK = false, rafId = null, lastT = 0;

  /* --- Références Three.js --- */
  var renderer = null, scene = null, camera = null;
  var sun = null, hemi = null, stars = null;
  var grassMesh = null, waterMesh = null, crystal = null, crystalLight = null;
  var mobs = [], clouds = [];
  var uTime = { value: 0 };

  /* --- Utilitaires --- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rand = mulberry32(20261229);

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function smoothstep(a, b, x) {
    var t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function gauss(x, z, cx, cz, r) {
    var dx = x - cx, dz = z - cz;
    return Math.exp(-(dx * dx + dz * dz) / (2 * r * r));
  }

  /* --- Relief du terrain ---
     Collines localisées + ceinture de montagnes, étang creusé, route verticale
     aplanie, plateau autour du Nid, chute vers le socle de diorama. */
  function heightAt(x, z) {
    var h = 2.0 * Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.04)
      + 1.3 * Math.sin(x * 0.105) * Math.sin(z * 0.085 + 2.0)
      + 0.6 * Math.sin(x * 0.21 + z * 0.16);
    h += gauss(x, z, -32, -42, 17) * 6.0
      + gauss(x, z, 34, 28, 15) * 5.0
      + gauss(x, z, 28, -54, 19) * 7.0
      + gauss(x, z, -38, 44, 16) * 4.5;
    var edge = Math.max(Math.abs(x) - 44, Math.abs(z) - 62);
    if (edge > 0) h += (edge * edge * 0.055 + edge * 0.35) * (1 + 0.35 * Math.sin(x * 0.11 + z * 0.07));
    var dp = Math.hypot(x - POND.x, z - POND.z);
    h = mix(-1.9, h, smoothstep(4.5, 11, dp));
    var roadH = 0.55 * Math.sin(z * 0.045) + 0.15;
    h = mix(roadH, h, smoothstep(3.4, 8.5, Math.abs(x)));
    h = mix(0.55, h, smoothstep(6, 14, Math.hypot(x, z)));
    var drop = Math.max(smoothstep(57, 65, Math.abs(x)), smoothstep(81, 89, Math.abs(z)));
    h = mix(h, -2.6, drop);
    return clamp(h, -2.3, 30);
  }
  function slopeAt(x, z) {
    var e = 1.4;
    return Math.abs(heightAt(x + e, z) - heightAt(x - e, z))
      + Math.abs(heightAt(x, z + e) - heightAt(x, z - e));
  }
  function spotOK(x, z, forGrass) {
    if (Math.abs(x) > 56 || Math.abs(z) > 80) return false;
    if (Math.abs(x) < (forGrass ? 4.4 : 6)) return false;                 /* route */
    if (Math.hypot(x, z) < (forGrass ? 5.5 : 13)) return false;           /* nid */
    if (Math.hypot(x - POND.x, z - POND.z) < (forGrass ? 8.6 : 11)) return false; /* étang */
    return true;
  }
  function mat4(x, y, z, ry, s, sy) {
    var m = new THREE.Matrix4();
    var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0));
    m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, sy || s, s));
    return m;
  }

  /* --- Fusion de géométries colorées (arbres en une seule instanced mesh) --- */
  function mergeParts(parts) {
    var pos = [], nor = [], col = [];
    var v = new THREE.Vector3(), n = new THREE.Vector3();
    parts.forEach(function (p) {
      var g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
      var pa = g.attributes.position, na = g.attributes.normal;
      var nm = new THREE.Matrix3().getNormalMatrix(p.mat);
      for (var i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(p.mat);
        n.fromBufferAttribute(na, i).applyMatrix3(nm).normalize();
        pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
        col.push(p.color.r, p.color.g, p.color.b);
      }
    });
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return geo;
  }
  function partAt(geo, x, y, z, ry, color) {
    var m = new THREE.Matrix4()
      .makeRotationY(ry || 0)
      .setPosition(x, y, z);
    return { geo: geo, mat: m, color: new THREE.Color(color) };
  }
  function instancedMesh(geo, mat, mats, castShadow) {
    var mesh = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach(function (m, i) { mesh.setMatrixAt(i, m); });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = !!castShadow;
    mesh.frustumCulled = false;
    return mesh;
  }

  /* --- Textures procédurales (aucun fichier externe) --- */
  function makeNoiseTexture() {
    var c = document.createElement("canvas");
    c.width = c.height = 128;
    var g = c.getContext("2d");
    var img = g.createImageData(128, 128);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = 105 + Math.floor(rand() * 95);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(26, 26);
    return tex;
  }
  function makeGrassTexture() {
    var c = document.createElement("canvas");
    c.width = c.height = 64;
    var g = c.getContext("2d");
    g.clearRect(0, 0, 64, 64);
    var shades = ["#3f9e4d", "#57b45e", "#2e7d3f", "#6cc46a", "#4aa854"];
    for (var i = 0; i < 11; i++) {
      var x0 = 5 + i * 5.5 + rand() * 3;
      var lean = (rand() - 0.5) * 22;
      var top = 6 + rand() * 20;
      g.fillStyle = shades[i % shades.length];
      g.beginPath();
      g.moveTo(x0 - 2.2, 64);
      g.lineTo(x0 + lean, top);
      g.lineTo(x0 + 2.2, 64);
      g.closePath();
      g.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    return tex;
  }

  /* --- Disque d'eau animable (anneaux pour les ondulations) --- */
  function discGeometry(r, rings, segs) {
    var pos = [0, 0, 0], idx = [];
    for (var ri = 1; ri <= rings; ri++) {
      var rr = (r * ri) / rings;
      for (var si = 0; si < segs; si++) {
        var a = (si / segs) * Math.PI * 2;
        pos.push(Math.cos(a) * rr, 0, Math.sin(a) * rr);
      }
    }
    var s2, s3, sN;
    for (s2 = 0; s2 < segs; s2++) idx.push(0, 1 + s2, 1 + ((s2 + 1) % segs));
    for (var r2 = 1; r2 < rings; r2++) {
      var inner = 1 + (r2 - 1) * segs, outer = 1 + r2 * segs;
      for (s3 = 0; s3 < segs; s3++) {
        sN = (s3 + 1) % segs;
        idx.push(inner + s3, outer + s3, outer + sN);
        idx.push(inner + s3, outer + sN, inner + sN);
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  /* --- Mobs des escouades (style de l'arène du menu) --- */
  var mobGeos = null;
  function makeMob(bodyMat, darkMat, accentMat) {
    if (!mobGeos) {
      mobGeos = {
        body: new THREE.SphereGeometry(0.52, 10, 8),
        head: new THREE.SphereGeometry(0.36, 10, 8),
        eye: new THREE.SphereGeometry(0.06, 6, 5),
        foot: new THREE.BoxGeometry(0.2, 0.13, 0.34),
        arm: new THREE.BoxGeometry(0.15, 0.52, 0.15),
        crest: new THREE.ConeGeometry(0.3, 0.38, 6),
        darkMat: new THREE.MeshStandardMaterial({ color: 0x22242a, roughness: 0.9, flatShading: true })
      };
    }
    var g = new THREE.Group();
    function add(geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) {
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
      if (sx) mesh.scale.set(sx, sy || 1, sz || 1);
      mesh.castShadow = true;
      g.add(mesh);
      return mesh;
    }
    add(mobGeos.body, bodyMat, 0, 0.78, 0, 0, 0, 0, 1, 1.18, 0.9);
    add(mobGeos.head, bodyMat, 0, 1.62, 0.02);
    add(mobGeos.eye, mobGeos.darkMat, -0.14, 1.68, 0.34);
    add(mobGeos.eye, mobGeos.darkMat, 0.14, 1.68, 0.34);
    add(mobGeos.foot, mobGeos.darkMat, -0.21, 0.07, 0.06);
    add(mobGeos.foot, mobGeos.darkMat, 0.21, 0.07, 0.06);
    add(mobGeos.arm, darkMat, -0.58, 0.95, 0, 0, 0, 0.18);
    add(mobGeos.arm, darkMat, 0.58, 0.95, 0, 0, 0, -0.18);
    add(mobGeos.crest, accentMat, 0, 2.0, 0);
    g.scale.setScalar(1.3);
    return g;
  }

  /* --- Construction de la scène (premier affichage seulement) --- */
  function init3D() {
    if (typeof THREE === "undefined") { showFallback(); return; }
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false });
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x9fd8f5);
      scene.fog = new THREE.Fog(0x9fd8f5, 130, 260);
      camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);

      hemi = new THREE.HemisphereLight(0xbfe3ff, 0x6fae5a, 0.75);
      scene.add(hemi);
      sun = new THREE.DirectionalLight(0xfff1d6, 1.25);
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.left = -85; sun.shadow.camera.right = 85;
      sun.shadow.camera.top = 105; sun.shadow.camera.bottom = -105;
      sun.shadow.camera.near = 10; sun.shadow.camera.far = 240;
      sun.shadow.bias = -0.0006;
      sun.position.set(42, 62, 26);
      scene.add(sun); scene.add(sun.target);

      /* Terrain : 80x80 segments, vertex colors (herbe, terre de la route,
         mousse humide près de l'eau, roche sur les pentes). */
      var terrainGeo = new THREE.PlaneGeometry(130, 180, 80, 80);
      terrainGeo.rotateX(-Math.PI / 2);
      var tPos = terrainGeo.attributes.position;
      var colors = [];
      var cGrassA = new THREE.Color(0x5db45c), cGrassB = new THREE.Color(0x3f9550);
      var cDry = new THREE.Color(0xa8bd63), cRock = new THREE.Color(0x8d8478);
      var cDirt = new THREE.Color(0xb0824f), cMoss = new THREE.Color(0x48763a);
      var cSand = new THREE.Color(0xdbc98f);
      var col = new THREE.Color();
      for (var i = 0; i < tPos.count; i++) {
        var x = tPos.getX(i), z = tPos.getZ(i);
        var h = heightAt(x, z);
        tPos.setY(i, h);
        var n = 0.5 + 0.5 * Math.sin(x * 0.32 + z * 0.19) * Math.sin(x * 0.07 - z * 0.23 + 1.7);
        col.copy(cGrassA).lerp(cGrassB, n);
        if (n > 0.78) col.lerp(cDry, (n - 0.78) * 2.2);
        col.lerp(cRock, smoothstep(2.4, 4.2, slopeAt(x, z)) * 0.85);
        col.lerp(cRock, smoothstep(9, 16, h) * 0.7);
        var dp = Math.hypot(x - POND.x, z - POND.z);
        col.lerp(cMoss, smoothstep(12, 7.5, dp) * 0.7);
        if (h < WATER_Y + 0.3) col.lerp(cSand, smoothstep(9, 5, dp) * 0.9);
        col.lerp(cDirt, smoothstep(4.8, 3.1, Math.abs(x)) * 0.95);
        colors.push(col.r, col.g, col.b);
      }
      terrainGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      terrainGeo.computeVertexNormals();
      var terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({
        vertexColors: true, flatShading: true, roughness: 1, metalness: 0,
        bumpMap: makeNoiseTexture(), bumpScale: 0.12
      }));
      terrain.receiveShadow = true;
      scene.add(terrain);

      /* Socle de diorama (pas d'horizon coupé). */
      var base = new THREE.Mesh(
        new THREE.BoxGeometry(136, 10, 186),
        new THREE.MeshStandardMaterial({ color: 0x6d5942, roughness: 1, flatShading: true })
      );
      base.position.y = -7.8;
      base.receiveShadow = true;
      scene.add(base);

      /* Étang : eau animée. */
      var waterGeo = discGeometry(7.6, 5, 24);
      waterMesh = new THREE.Mesh(waterGeo, new THREE.MeshPhongMaterial({
        color: 0x2f9be8, transparent: true, opacity: 0.82,
        shininess: 90, specular: 0xbfe6ff, side: THREE.DoubleSide
      }));
      waterMesh.position.set(POND.x, WATER_Y, POND.z);
      waterMesh.userData.base = waterGeo.attributes.position.array.slice();
      scene.add(waterMesh);

      /* Arbres variés (pin et rond), en instancing. */
      var treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
      var pineGeo = mergeParts([
        partAt(new THREE.CylinderGeometry(0.16, 0.24, 1.4, 5), 0, 0.7, 0, 0, 0x7a5230),
        partAt(new THREE.ConeGeometry(1.15, 2.2, 6), 0, 2.0, 0, 0, 0x2e7d3f),
        partAt(new THREE.ConeGeometry(0.85, 1.8, 6), 0, 3.1, 0, 0.4, 0x359348),
        partAt(new THREE.ConeGeometry(0.5, 1.3, 6), 0, 4.05, 0, 0.8, 0x3fa355)
      ]);
      var roundGeo = mergeParts([
        partAt(new THREE.CylinderGeometry(0.2, 0.3, 1.8, 5), 0, 0.9, 0, 0, 0x7a5230),
        partAt(new THREE.IcosahedronGeometry(1.25, 0), 0, 2.6, 0, 0.3, 0x57a64b),
        partAt(new THREE.IcosahedronGeometry(0.8, 0), 0.7, 3.1, 0.2, 1.1, 0x68b957),
        partAt(new THREE.IcosahedronGeometry(0.65, 0), -0.75, 2.9, -0.3, 2.0, 0x4c9a44)
      ]);
      var pineMats = [], roundMats = [], guard = 0;
      while (pineMats.length + roundMats.length < 46 && guard++ < 4000) {
        var tx = (rand() * 2 - 1) * 55, tz = (rand() * 2 - 1) * 79;
        if (!spotOK(tx, tz, false)) continue;
        if (slopeAt(tx, tz) > 3.2) continue;
        var ts = 0.85 + rand() * 0.8;
        var m = mat4(tx, heightAt(tx, tz) - 0.08, tz, rand() * Math.PI * 2, ts);
        if (rand() < 0.5) pineMats.push(m); else roundMats.push(m);
      }
      if (pineMats.length) scene.add(instancedMesh(pineGeo, treeMat, pineMats, true));
      if (roundMats.length) scene.add(instancedMesh(roundGeo, treeMat, roundMats, true));

      /* Rochers. */
      var rockMats = [];
      guard = 0;
      while (rockMats.length < 24 && guard++ < 2000) {
        var rx2 = (rand() * 2 - 1) * 56, rz2 = (rand() * 2 - 1) * 80;
        if (!spotOK(rx2, rz2, false)) continue;
        var rs = 0.5 + rand() * 1.3;
        rockMats.push(mat4(rx2, heightAt(rx2, rz2) + rs * 0.15, rz2, rand() * Math.PI * 2, rs, rs * 0.7));
      }
      if (rockMats.length) {
        scene.add(instancedMesh(
          new THREE.DodecahedronGeometry(1, 0),
          new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 1, flatShading: true }),
          rockMats, true
        ));
      }

      /* Herbe 3D : plans croisés à texture alpha, ondulation au vent.
         Cible ~1600 touffes, masquable par le bouton Herbe. */
      var planeA = new THREE.PlaneGeometry(1, 0.75);
      planeA.translate(0, 0.375, 0);
      var planeB = planeA.clone();
      planeB.rotateY(Math.PI / 2);
      function mergeUV(ga, gb) {
        var a = ga.index ? ga.toNonIndexed() : ga;
        var b = gb.index ? gb.toNonIndexed() : gb;
        function cat(attr) {
          var aa = a.attributes[attr].array, bb = b.attributes[attr].array;
          var out = new Float32Array(aa.length + bb.length);
          out.set(aa, 0);
          out.set(bb, aa.length);
          return out;
        }
        var geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(cat("position"), 3));
        geo.setAttribute("normal", new THREE.BufferAttribute(cat("normal"), 3));
        geo.setAttribute("uv", new THREE.BufferAttribute(cat("uv"), 2));
        return geo;
      }
      var grassMat = new THREE.MeshLambertMaterial({
        map: makeGrassTexture(), alphaTest: 0.45, side: THREE.DoubleSide
      });
      try {
        grassMat.onBeforeCompile = function (sh) {
          sh.uniforms.uTime = uTime;
          sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n#ifdef USE_INSTANCING\n" +
            "float ph = instanceMatrix[3][0] * 0.35 + instanceMatrix[3][2] * 0.45;\n" +
            "float swy = clamp(position.y / 0.75, 0.0, 1.0);\n" +
            "transformed.x += sin(uTime * 1.7 + ph) * 0.10 * swy;\n" +
            "transformed.z += cos(uTime * 1.3 + ph * 1.3) * 0.06 * swy;\n#endif\n"
          );
        };
      } catch (e) { /* herbe statique si le shader échoue */ }
      var grassMats = [];
      guard = 0;
      while (grassMats.length < 1600 && guard++ < 40000) {
        var gx = (rand() * 2 - 1) * 58, gz = (rand() * 2 - 1) * 82;
        if (!spotOK(gx, gz, true)) continue;
        if (slopeAt(gx, gz) > 2.6) continue;
        grassMats.push(mat4(gx, heightAt(gx, gz) - 0.03, gz, rand() * Math.PI, 0.75 + rand() * 0.7));
      }
      grassMesh = instancedMesh(mergeUV(planeA, planeB), grassMat, grassMats, false);
      grassMesh.visible = grassOn;
      scene.add(grassMesh);

      /* Le Nid : monticule, anneau doré, cristal flottant lumineux. */
      var nestY = heightAt(0, 0);
      var nest = new THREE.Group();
      nest.position.set(0, nestY, 0);
      var mound = new THREE.Mesh(
        new THREE.CylinderGeometry(3.4, 5, 1.6, 8),
        new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: 1, flatShading: true })
      );
      mound.position.y = 0.8;
      mound.castShadow = true; mound.receiveShadow = true;
      nest.add(mound);
      var ring = new THREE.Mesh(
        new THREE.TorusGeometry(5.2, 0.14, 6, 40),
        new THREE.MeshStandardMaterial({ color: 0xf2b63d, metalness: 0.35, roughness: 0.4, flatShading: true })
      );
      ring.geometry.rotateX(Math.PI / 2);
      ring.position.y = 0.12;
      nest.add(ring);
      crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.5, 0),
        new THREE.MeshStandardMaterial({
          color: 0x6fd8ff, emissive: 0x1b7fb8, emissiveIntensity: 0.7,
          roughness: 0.25, flatShading: true
        })
      );
      crystal.scale.set(1, 1.5, 1);
      crystal.position.y = 3.4;
      crystal.castShadow = true;
      nest.add(crystal);
      crystalLight = new THREE.PointLight(0x66ccff, 0.7, 24);
      crystalLight.position.y = 3.4;
      nest.add(crystalLight);
      var miniCrystalMat = crystal.material;
      for (var ci = 0; ci < 4; ci++) {
        var ca = (ci / 4) * Math.PI * 2 + 0.4;
        var mini = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), miniCrystalMat);
        mini.scale.set(1, 1.5, 1);
        mini.position.set(Math.cos(ca) * 3.4, 1.5, Math.sin(ca) * 3.4);
        mini.rotation.set(0.3 * Math.sin(ca), 0, 0.3 * Math.cos(ca));
        mini.castShadow = true;
        nest.add(mini);
      }
      scene.add(nest);

      /* Escouades bleues et rouges, de part et d'autre du Nid
         (le long de la route verticale, pas sur les côtés). */
      var blueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.85, flatShading: true });
      var blueDark = new THREE.MeshStandardMaterial({ color: 0x2b5fc4, roughness: 0.85, flatShading: true });
      var redMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.85, flatShading: true });
      var redDark = new THREE.MeshStandardMaterial({ color: 0xc43232, roughness: 0.85, flatShading: true });
      var steelMat = new THREE.MeshStandardMaterial({ color: 0xcfd6dd, metalness: 0.4, roughness: 0.5, flatShading: true });
      function squad(matBody, matDark, zBase, faceDir) {
        var offsets = [[-2.6, 0], [0, 0], [2.6, 0], [-2.6, -2.6], [0, -2.6], [2.6, -2.6]];
        offsets.forEach(function (o) {
          var mob = makeMob(matBody, matDark, steelMat);
          var mx = o[0] + (rand() - 0.5) * 0.5;
          var mz = zBase + o[1] * (zBase > 0 ? 1 : -1);
          mob.position.set(mx, heightAt(mx, mz), mz);
          mob.rotation.y = faceDir > 0 ? 0 : Math.PI;
          scene.add(mob);
          mobs.push({ g: mob, x: mx, z: mz, phase: rand() * Math.PI * 2, dir: faceDir });
        });
      }
      squad(blueMat, blueDark, -15, 1);   /* bleus au nord du Nid, face au sud */
      squad(redMat, redDark, 15, -1);     /* rouges au sud du Nid, face au nord */

      /* Nuages qui dérivent. */
      var cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, transparent: true, opacity: 0.92 });
      for (var cli = 0; cli < 4; cli++) {
        var cloud = new THREE.Group();
        var puffs = 3 + Math.floor(rand() * 2);
        for (var pi = 0; pi < puffs; pi++) {
          var puff = new THREE.Mesh(new THREE.SphereGeometry(1.6 + rand() * 1.4, 7, 6), cloudMat);
          puff.position.set(pi * 2.1 - puffs, rand() * 0.7, (rand() - 0.5) * 1.6);
          puff.scale.y = 0.55;
          puff.castShadow = true;
          cloud.add(puff);
        }
        cloud.position.set((rand() * 2 - 1) * 80, 36 + rand() * 10, (rand() * 2 - 1) * 70);
        scene.add(cloud);
        clouds.push({ g: cloud, speed: 0.5 + rand() * 0.7 });
      }

      /* Étoiles (visibles la nuit). */
      var starPos = [];
      for (var si2 = 0; si2 < 320; si2++) {
        var th = rand() * Math.PI * 2;
        var yy = 0.25 + rand() * 0.75;
        var rr2 = Math.sqrt(Math.max(0, 1 - yy * yy)) * 260;
        starPos.push(Math.cos(th) * rr2, yy * 260, Math.sin(th) * rr2);
      }
      var starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
      stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
        color: 0xffffff, size: 1.5, sizeAttenuation: false,
        transparent: true, opacity: 0.9, fog: false, depthWrite: false
      }));
      stars.visible = false;
      scene.add(stars);

      applyEnvironment();
      applyCamera();
      webglOK = true;
      fallbackEl.hidden = true;
    } catch (err) {
      webglOK = false;
      if (window.console && console.error) console.error("Carte 3D :", err);
      showFallback(err);
    }
  }
  function showFallback(err) {
    fallbackEl.hidden = false;
    var detail = fallbackEl.querySelector(".carte3d_fallback_detail");
    if (detail && err && err.message) detail.textContent = err.message;
  }

  /* --- Jour / nuit --- */
  function applyEnvironment() {
    if (!scene) return;
    if (night) {
      scene.background.set(0x0d1730);
      if (scene.fog) { scene.fog.color.set(0x0d1730); scene.fog.near = 90; scene.fog.far = 220; }
      sun.color.set(0xa9c2ff); sun.intensity = 0.32; sun.position.set(-35, 55, -20);
      hemi.intensity = 0.28; hemi.color.set(0x35508f); hemi.groundColor.set(0x101a26);
      if (stars) stars.visible = true;
      if (crystalLight) crystalLight.intensity = 1.6;
    } else {
      scene.background.set(0x9fd8f5);
      if (scene.fog) { scene.fog.color.set(0x9fd8f5); scene.fog.near = 130; scene.fog.far = 260; }
      sun.color.set(0xfff1d6); sun.intensity = 1.25; sun.position.set(42, 62, 26);
      hemi.intensity = 0.75; hemi.color.set(0xbfe3ff); hemi.groundColor.set(0x6fae5a);
      if (stars) stars.visible = false;
      if (crystalLight) crystalLight.intensity = 0.7;
    }
  }

  /* --- Caméra à vue fixe : direction constante, on translate et on zoome --- */
  function applyCamera() {
    if (!camera) return;
    var ty = heightAt(target.x, target.z);
    camera.position.set(target.x, ty + zoomDist * 0.8, target.z + zoomDist * 0.6);
    camera.lookAt(target.x, ty, target.z);
  }
  function panScale() {
    var h = wrap.clientHeight || 480;
    return (zoomDist * 1.15) / h;
  }

  /* --- Boucle d'animation (uniquement quand l'écran est ouvert) --- */
  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (document.hidden || !screen.classList.contains("open")) return;
    var t = ts / 1000;
    var dt = Math.min(0.05, lastT ? t - lastT : 0.016);
    lastT = t;
    uTime.value = t;
    if (waterMesh) {
      var attr = waterMesh.geometry.attributes.position;
      var bp = waterMesh.userData.base;
      for (var i = 0; i < attr.count; i++) {
        var bx = bp[i * 3], bz = bp[i * 3 + 2];
        attr.setY(i, 0.05 * Math.sin(t * 1.8 + bx * 0.9 + bz * 0.7) + 0.03 * Math.sin(t * 2.6 - bz * 1.3));
      }
      attr.needsUpdate = true;
      waterMesh.geometry.computeVertexNormals();
    }
    if (crystal) {
      crystal.rotation.y = t * 0.6;
      crystal.position.y = 3.4 + Math.sin(t * 1.2) * 0.25;
      if (crystalLight) crystalLight.position.y = crystal.position.y;
    }
    mobs.forEach(function (m) {
      var bob = Math.abs(Math.sin(t * 2.2 + m.phase)) * 0.07;
      var sway = Math.sin(t * 0.4 + m.phase) * 0.7 * m.dir;
      m.g.position.set(m.x, heightAt(m.x, m.z) + bob, m.z + sway);
    });
    clouds.forEach(function (c) {
      c.g.position.x += c.speed * dt;
      if (c.g.position.x > 105) c.g.position.x = -105;
    });
    applyCamera();
    renderer.render(scene, camera);
  }
  function startLoop() {
    if (rafId == null) { lastT = 0; rafId = requestAnimationFrame(loop); }
  }
  function stopLoop() {
    if (rafId != null) { cancelAnimationFrame(rafId); rafId = null; }
  }

  function resize() {
    if (!renderer || !camera) return;
    var w = wrap.clientWidth || 360, h = wrap.clientHeight || 480;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", function () {
    if (screen.classList.contains("open")) resize();
  });

  /* --- Tactile : 1 doigt déplace la carte dans le sens du geste,
     2 doigts pincent pour zoomer. Aucune rotation, aucune souris. --- */
  var pointers = new Map();
  var lastPan = null, lastPinch = 0;
  function ptrOf(e) { return { x: e.clientX, y: e.clientY }; }
  wrap.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse") return;
    if (!screen.classList.contains("open")) return;
    try {
      if (wrap.setPointerCapture && e.pointerId != null) wrap.setPointerCapture(e.pointerId);
    } catch (err) { /* ignore */ }
    pointers.set(e.pointerId, ptrOf(e));
    if (pointers.size === 1) lastPan = ptrOf(e);
    if (pointers.size === 2) {
      var arr = Array.from(pointers.values());
      lastPinch = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      lastPan = null;
    }
    e.preventDefault();
  });
  wrap.addEventListener("pointermove", function (e) {
    if (e.pointerType === "mouse") return;
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, ptrOf(e));
    if (pointers.size === 1 && lastPan) {
      var p = ptrOf(e);
      var dx = p.x - lastPan.x, dy = p.y - lastPan.y;
      lastPan = p;
      var k = panScale();
      target.x = clamp(target.x - dx * k, -BOUNDS.x, BOUNDS.x);
      target.z = clamp(target.z - dy * k, -BOUNDS.z, BOUNDS.z);
      applyCamera();
    } else if (pointers.size === 2) {
      var arr2 = Array.from(pointers.values());
      var d = Math.hypot(arr2[0].x - arr2[1].x, arr2[0].y - arr2[1].y);
      if (lastPinch > 0 && d > 0) zoomDist = clamp(zoomDist * (lastPinch / d), MIN_DIST, MAX_DIST);
      lastPinch = d;
      applyCamera();
    }
    e.preventDefault();
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinch = 0;
    if (pointers.size === 1) lastPan = Array.from(pointers.values())[0];
    if (pointers.size === 0) lastPan = null;
  }
  wrap.addEventListener("pointerup", endPointer);
  wrap.addEventListener("pointercancel", endPointer);

  /* --- Boutons jour/nuit et herbe --- */
  dayNightBtn.addEventListener("click", function () {
    night = !night;
    dayNightBtn.textContent = night ? "Jour" : "Nuit";
    dayNightBtn.setAttribute("aria-pressed", night ? "true" : "false");
    applyEnvironment();
  });
  grassBtn.addEventListener("click", function () {
    grassOn = !grassOn;
    grassBtn.setAttribute("aria-pressed", grassOn ? "true" : "false");
    if (grassMesh) grassMesh.visible = grassOn;
  });

  /* --- Ouverture / fermeture --- */
  function closeSheetsLocal() {
    Array.prototype.forEach.call(document.querySelectorAll(".sheet"), function (s) {
      s.classList.remove("open");
      s.setAttribute("aria-hidden", "true");
    });
    var bd = document.getElementById("backdrop");
    if (bd) bd.classList.remove("show");
  }
  function openScreen() {
    screen.classList.add("open");
    screen.setAttribute("aria-hidden", "false");
    if (window.location.hash !== "#carte3d") {
      try { window.history.replaceState(null, "", "#carte3d"); } catch (e) { /* ignore */ }
    }
    closeSheetsLocal();
    if (!inited) { inited = true; init3D(); }
    resize();
    setTimeout(resize, 60);
    if (webglOK) startLoop();
  }
  function closeScreen() {
    screen.classList.remove("open");
    screen.setAttribute("aria-hidden", "true");
    pointers.clear();
    lastPan = null; lastPinch = 0;
    stopLoop();
    try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
  }

  var startBtn = document.getElementById("startBattleBtn");
  if (startBtn) startBtn.addEventListener("click", openScreen);
  document.getElementById("carteBack").addEventListener("click", closeScreen);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && screen.classList.contains("open")) closeScreen();
  });

  window.openCarte3d = openScreen;
  window.__carte3d = {
    open: openScreen,
    close: closeScreen,
    heightAt: heightAt,
    state: function () {
      return {
        tx: target.x, tz: target.z, dist: zoomDist,
        night: night, grass: grassOn, webgl: webglOK,
        open: screen.classList.contains("open")
      };
    }
  };

  if (window.location.hash === "#carte3d") setTimeout(openScreen, 350);
})();
