/* Mahjong solitaire — mini-jeu de 3-en-1 (règles de référence : GAMEPLAY.md).
   Pyramide de 24 tuiles, 6 symboles (4 tuiles par symbole), 12 paires à retirer.
   Une tuile est libre si rien n'est au-dessus d'elle et si au moins un de ses
   grands côtés est dégagé. Chaque paire rapporte 5 gemmes. Plateau solvable. */
(function () {
  "use strict";

  var MAX_COLS = 4, MAX_ROWS = 3;
  var GEMS_PER_PAIR = 5, CLEAR_BONUS = 0, START_SHUFFLES = 3;
  /* Les 6 symboles officiels : chacun apparaît 4 fois (2 paires). */
  var REFERENCE_SYMBOLS = ["dragon-red", "dragon-green", "wind-est", "circles-1", "bamboo-1", "chars-1"];
  var CHINESE_NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];

  var screen = document.getElementById("mahjongScreen");
  var board = document.getElementById("mjBoard");
  var pairsEl = document.getElementById("mjPairs");
  var tilesLeftEl = document.getElementById("mjTilesLeft");
  var progressBar = document.getElementById("mjProgressBar");
  var timeEl = document.getElementById("mjTime");
  var potentialEl = document.getElementById("mjPotentialGems");
  var shuffleCountEl = document.getElementById("mjShuffleCount");
  var shuffleBtn = document.getElementById("mjShuffle");
  var endEl = document.getElementById("mjEnd");
  var endTitle = document.getElementById("mjEndTitle");
  var endText = document.getElementById("mjEndText");
  var rewardEl = document.getElementById("mjReward");
  if (!screen || !board) return;

  /* --- Les 34 faces de Mahjong --- */
  var ALL_FACES = [];
  var FACE_BY_ID = {};
  function addFace(face) { ALL_FACES.push(face); FACE_BY_ID[face.id] = face; }
  ["circles", "bamboo", "chars"].forEach(function (kind) {
    var suitName = kind === "circles" ? "cercles" : kind === "bamboo" ? "bambous" : "caractères";
    for (var n = 1; n <= 9; n++) {
      addFace({ id: kind + "-" + n, kind: kind, num: n, label: n + " de " + suitName });
    }
  });
  addFace({ id: "dragon-red", kind: "dragon", char: "中", cls: "mj_dragon_red", label: "dragon rouge" });
  addFace({ id: "dragon-green", kind: "dragon", char: "發", cls: "mj_dragon_green", label: "dragon vert" });
  addFace({ id: "dragon-blue", kind: "dragon", char: "白", cls: "mj_dragon_blue", label: "dragon blanc" });
  [["est", "東"], ["sud", "南"], ["ouest", "西"], ["nord", "北"]].forEach(function (w) {
    addFace({ id: "wind-" + w[0], kind: "wind", char: w[1], cls: "mj_wind", label: "vent " + w[0] });
  });

  var DOT_PATTERNS = {
    1: [[50, 50]],
    2: [[50, 27], [50, 73]],
    3: [[30, 26], [50, 50], [70, 74]],
    4: [[28, 28], [72, 28], [28, 72], [72, 72]],
    5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
    6: [[30, 24], [70, 24], [30, 50], [70, 50], [30, 76], [70, 76]],
    7: [[28, 20], [50, 20], [72, 20], [28, 50], [72, 50], [28, 80], [72, 80]],
    8: [[30, 19], [70, 19], [30, 39], [70, 39], [30, 61], [70, 61], [30, 81], [70, 81]],
    9: [[28, 22], [50, 22], [72, 22], [28, 50], [50, 50], [72, 50], [28, 78], [50, 78], [72, 78]]
  };

  function buildFaceEl(face) {
    var wrap = document.createElement("span");
    wrap.setAttribute("aria-hidden", "true");
    if (face.kind === "circles" || face.kind === "bamboo") {
      var isDots = face.kind === "circles";
      wrap.className = isDots ? "mj_dots" : "mj_sticks";
      wrap.style.position = "absolute";
      wrap.style.inset = "7%";
      DOT_PATTERNS[face.num].forEach(function (p, idx) {
        var s = document.createElement("span");
        s.className = isDots ? "mj_dot" : "mj_stick";
        if (isDots) {
          if (face.num === 1) { s.classList.add("green"); s.style.width = "58%"; s.style.height = "58%"; }
          else if (idx === 2 || idx === 4) s.classList.add("alt");
        } else {
          if (idx % 4 === 3) s.classList.add("red");
          else if (idx % 4 === 1) s.classList.add("blue");
          if (face.num === 1) { s.style.width = "16%"; s.style.height = "52%"; }
        }
        s.style.left = p[0] + "%";
        s.style.top = p[1] + "%";
        wrap.appendChild(s);
      });
      return wrap;
    }
    if (face.kind === "chars") {
      wrap.className = "mj_char";
      var top = document.createElement("span");
      top.className = "mj_char_num";
      top.textContent = CHINESE_NUM[face.num];
      var bottom = document.createElement("span");
      bottom.className = "mj_char_wan";
      bottom.textContent = "萬";
      wrap.appendChild(top); wrap.appendChild(bottom);
      return wrap;
    }
    wrap.className = "mj_bigchar " + face.cls;
    wrap.textContent = face.char;
    return wrap;
  }

  /* --- Petit son (préférence du menu) --- */
  var audioCtx = null;
  function initAudio() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
    } catch (e) { /* ignore */ }
  }
  function tone(freq, delay, dur, type, vol) {
    if (!audioCtx || localStorage.getItem("aa-sound") === "off") return;
    try {
      var t = audioCtx.currentTime + (delay || 0);
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(vol || 0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t); osc.stop(t + dur + 0.02);
    } catch (e) { /* ignore */ }
  }
  function vibrate(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignore */ } }

  function showToast(message) {
    var toastEl = document.getElementById("toast");
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }
  function formatGems(n) { return n.toLocaleString("fr-FR").replace(/,/g, " "); }

  /* --- État de la partie --- */
  var tiles = [];
  var selected = null;
  var pairsFound = 0;
  var totalPairs = 0;
  var shufflesLeft = START_SHUFFLES;
  var history = [];
  var ended = false;
  var collected = false;
  var busy = false;
  var gameId = 0;
  var rewardEarned = 0;
  var hintTimeout = null;

  var tileW = 54, tileH = 72, stepX = 55, stepY = 58, originX = 10, originY = 12;

  var startedAt = null, elapsedStored = 0, timerInterval = null;

  function keyOf(t) { return t.x + "," + t.y + "," + t.z; }
  function isFreeIn(tile, keySet) {
    var z;
    for (z = tile.z + 1; z <= 3; z++) if (keySet.has(tile.x + "," + tile.y + "," + z)) return false;
    var leftBlocked = keySet.has((tile.x - 1) + "," + tile.y + "," + tile.z);
    var rightBlocked = keySet.has((tile.x + 1) + "," + tile.y + "," + tile.z);
    return !(leftBlocked && rightBlocked);
  }
  function remainingKeySet(list) {
    var s = new Set();
    list.forEach(function (t) { if (!t.removed) s.add(keyOf(t)); });
    return s;
  }

  /* --- Génération solvable : on simule le retrait pour attribuer les paires --- */
  function shuffleArray(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }
  function assignFaces(positions, pairTypeIds) {
    for (var attempt = 0; attempt < 90; attempt++) {
      var remaining = positions.slice();
      var keySet = new Set(remaining.map(keyOf));
      var pairs = [];
      var ok = true;
      while (remaining.length) {
        var free = remaining.filter(function (t) { return isFreeIn(t, keySet); });
        if (free.length < 2) { ok = false; break; }
        var maxZ = Math.max.apply(null, free.map(function (t) { return t.z; }));
        var top = free.filter(function (t) { return t.z === maxZ; });
        var a = top[Math.floor(Math.random() * top.length)];
        var others = free.filter(function (t) { return t !== a; });
        var b = others[Math.floor(Math.random() * others.length)];
        pairs.push([a, b]);
        [a, b].forEach(function (t) {
          keySet.delete(keyOf(t));
          remaining.splice(remaining.indexOf(t), 1);
        });
      }
      if (!ok) continue;
      var shuffledTypes = shuffleArray(pairTypeIds.slice());
      pairs.forEach(function (pair, i) {
        pair[0].face = shuffledTypes[i];
        pair[1].face = shuffledTypes[i];
      });
      return true;
    }
    return false;
  }

  function buildPositions() {
    var list = [];
    var id = 0;
    function layer(z, x0, x1, y0, y1) {
      for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) {
        list.push({ id: id++, x: x, y: y, z: z, face: null, el: null, removed: false, free: false });
      }
    }
    layer(0, 0, 3, 0, 2); // 12
    layer(1, 1, 2, 0, 2); // 6
    layer(2, 1, 2, 1, 2); // 4
    layer(3, 1, 2, 1, 1); // 2
    return list; // 24 tuiles
  }

  function initialPairTypes() {
    /* 6 symboles × 2 paires = 12 paires (4 tuiles par symbole).
       Défense : tout symbole inconnu est remplacé par un symbole valide. */
    var types = [];
    REFERENCE_SYMBOLS.forEach(function (fid) {
      if (!FACE_BY_ID[fid]) fid = ALL_FACES[Math.floor(Math.random() * ALL_FACES.length)].id;
      types.push(fid); types.push(fid);
    });
    return types;
  }

  /* --- Mise en page --- */
  function measureLayout() {
    var w = board.clientWidth || 358;
    tileW = w * 0.20;
    tileH = tileW * 1.32;
    stepX = tileW * 1.01;
    stepY = tileH * 0.8;
    var totalW = (MAX_COLS - 1) * stepX + tileW + 15;
    originX = Math.max(2, (w - totalW) / 2);
    originY = 16;
    var totalH = originY + (MAX_ROWS - 1) * stepY + tileH + 14;
    board.style.height = totalH + "px";
    board.style.setProperty("--mjw", tileW + "px");
    board.style.setProperty("--mjh", tileH + "px");
  }
  function baseZ(t) { return 10 + t.z * 40 + t.y * 2; }
  function positionTile(t) {
    t.el.style.left = (originX + t.x * stepX + t.z * 5) + "px";
    t.el.style.top = (originY + t.y * stepY - t.z * 6) + "px";
    t.el.style.zIndex = baseZ(t);
  }
  function relayout() {
    measureLayout();
    tiles.forEach(function (t) { if (!t.removed && t.el) positionTile(t); });
  }

  function createTileEl(t) {
    var el = document.createElement("button");
    el.type = "button";
    el.className = "mj-tile blocked";
    el.dataset.face = t.face;
    el.dataset.x = t.x; el.dataset.y = t.y; el.dataset.z = t.z;
    var faceWrap = document.createElement("span");
    faceWrap.className = "mj-face";
    faceWrap.appendChild(buildFaceEl(FACE_BY_ID[t.face]));
    el.appendChild(faceWrap);
    el.setAttribute("aria-label", "Tuile " + FACE_BY_ID[t.face].label);
    t.el = el;
    return el;
  }

  /* --- État libre/bloqué --- */
  function refreshFree() {
    var keySet = remainingKeySet(tiles);
    tiles.forEach(function (t) {
      if (t.removed) return;
      t.free = isFreeIn(t, keySet);
      t.el.classList.toggle("free", t.free);
      t.el.classList.toggle("blocked", !t.free);
      t.el.setAttribute("aria-label", "Tuile " + FACE_BY_ID[t.face].label + (t.free ? ", libre" : ", bloquée"));
    });
  }
  function possiblePair() {
    var byFace = {};
    for (var i = 0; i < tiles.length; i++) {
      var t = tiles[i];
      if (t.removed || !t.free) continue;
      if (byFace[t.face]) return [byFace[t.face], t];
      byFace[t.face] = t;
    }
    return null;
  }
  function remainingCount() {
    return tiles.filter(function (t) { return !t.removed; }).length;
  }

  /* --- HUD et chrono --- */
  function rewardNow() {
    return pairsFound * GEMS_PER_PAIR + (remainingCount() === 0 ? CLEAR_BONUS : 0);
  }
  function updateHUD() {
    pairsEl.textContent = pairsFound + "/" + totalPairs;
    var left = remainingCount();
    tilesLeftEl.textContent = left + " tuile" + (left > 1 ? "s" : "") + " restante" + (left > 1 ? "s" : "");
    progressBar.style.width = (totalPairs ? (pairsFound / totalPairs) * 100 : 0) + "%";
    potentialEl.textContent = rewardNow();
    shuffleCountEl.textContent = shufflesLeft;
  }
  function formatTime(ms) {
    var totalSec = Math.floor(ms / 1000);
    var m = Math.floor(totalSec / 60);
    var s = totalSec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }
  function elapsedNow() {
    return elapsedStored + (startedAt ? Date.now() - startedAt : 0);
  }
  function updateTimeDisplay() { timeEl.textContent = formatTime(elapsedNow()); }
  function ensureTimerRunning() {
    if (startedAt || ended) return;
    startedAt = Date.now();
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(updateTimeDisplay, 250);
    updateTimeDisplay();
  }
  function pauseTimer() {
    if (startedAt) { elapsedStored += Date.now() - startedAt; startedAt = null; }
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    updateTimeDisplay();
  }
  function resetTimer() {
    pauseTimer();
    elapsedStored = 0;
    updateTimeDisplay();
  }

  /* --- Sélection --- */
  function clearHint() {
    if (hintTimeout) { clearTimeout(hintTimeout); hintTimeout = null; }
    tiles.forEach(function (t) { if (!t.removed && t.el) t.el.classList.remove("hint"); });
    shuffleBtn.classList.remove("is_ready");
  }
  function deselect() {
    if (selected && selected.el) {
      selected.el.classList.remove("selected");
      selected.el.style.zIndex = baseZ(selected);
    }
    selected = null;
  }
  function selectTile(t) {
    deselect();
    selected = t;
    t.el.classList.add("selected");
    t.el.style.zIndex = 500;
  }

  function shakeTile(t) {
    t.el.classList.add("shake");
    setTimeout(function () { t.el.classList.remove("shake"); }, 200);
  }

  function handleTileTap(t) {
    if (busy || ended || !t || t.removed) return;
    initAudio();
    ensureTimerRunning();
    if (!t.free) {
      shakeTile(t);
      tone(180, 0, 0.12, "square", 0.03);
      vibrate(20);
      return;
    }
    clearHint();
    if (!selected) { selectTile(t); tone(700, 0, 0.07); return; }
    if (selected === t) { deselect(); return; }
    if (selected.face === t.face) {
      var a = selected, b = t;
      deselect();
      removePair(a, b);
    } else {
      selectTile(t);
      tone(520, 0, 0.07);
    }
  }

  function removePair(a, b) {
    busy = true;
    var gid = gameId;
    history.push({ a: a, b: b });
    a.el.classList.add("matched");
    b.el.classList.add("matched");
    tone(660, 0, 0.1);
    tone(990, 0.07, 0.14);
    vibrate(15);
    setTimeout(function () {
      if (gid !== gameId) return;
      [a, b].forEach(function (t) { t.removed = true; if (t.el) t.el.remove(); });
      pairsFound++;
      busy = false;
      refreshFree();
      updateHUD();
      checkEndOrMoves();
    }, 320);
  }

  function checkEndOrMoves() {
    if (remainingCount() === 0) { finish(true); return; }
    if (!possiblePair()) {
      if (shufflesLeft > 0) {
        shuffleBtn.classList.add("is_ready");
        showToast("Plus de coup possible — utilise Mélanger !");
        tone(330, 0, 0.15, "triangle", 0.05);
      } else {
        showToast("Plus de coup possible…");
        finish(false);
      }
    }
  }

  function shuffleRemaining() {
    if (busy || ended) return;
    var remaining = tiles.filter(function (t) { return !t.removed; });
    if (!remaining.length) return;
    if (shufflesLeft <= 0) {
      showToast("Plus de mélanges disponibles");
      if (!possiblePair()) finish(false);
      return;
    }
    var counts = {};
    remaining.forEach(function (t) { counts[t.face] = (counts[t.face] || 0) + 1; });
    var pairTypes = [];
    Object.keys(counts).forEach(function (fid) {
      for (var i = 0; i < counts[fid] / 2; i++) pairTypes.push(fid);
    });
    if (!assignFaces(remaining, pairTypes)) {
      showToast("Mélange impossible cette fois, réessaie");
      return;
    }
    shufflesLeft--;
    history = [];
    deselect();
    clearHint();
    remaining.forEach(function (t) {
      var faceWrap = t.el.querySelector(".mj-face");
      faceWrap.innerHTML = "";
      faceWrap.appendChild(buildFaceEl(FACE_BY_ID[t.face]));
      t.el.dataset.face = t.face;
    });
    refreshFree();
    updateHUD();
    tone(500, 0, 0.09); tone(700, 0.07, 0.09); tone(900, 0.14, 0.12);
    vibrate(25);
    showToast("Tuiles mélangées — à toi de jouer !");
    checkEndOrMoves();
  }

  function undoPair() {
    if (busy || ended) return;
    if (!history.length) { showToast("Rien à annuler"); return; }
    var pair = history.pop();
    deselect();
    clearHint();
    [pair.a, pair.b].forEach(function (t) {
      t.removed = false;
      t.el.classList.remove("matched");
      if (!t.el.isConnected) board.appendChild(t.el);
      positionTile(t);
    });
    pairsFound = Math.max(0, pairsFound - 1);
    refreshFree();
    updateHUD();
    tone(600, 0, 0.09); tone(450, 0.07, 0.11);
    checkEndOrMoves();
  }

  function showHint() {
    if (busy || ended) return;
    clearHint();
    var pair = possiblePair();
    if (!pair) {
      if (shufflesLeft > 0) showToast("Aucune paire libre — mélange les tuiles !");
      return;
    }
    pair.forEach(function (t) { t.el.classList.add("hint"); });
    tone(880, 0, 0.09);
    hintTimeout = setTimeout(clearHint, 2000);
  }

  /* --- Fin de partie --- */
  function finish(won) {
    ended = true;
    deselect();
    clearHint();
    pauseTimer();
    rewardEarned = rewardNow();
    var left = remainingCount();
    endTitle.textContent = won ? "Plateau libéré !" : "Partie terminée";
    endText.textContent = won
      ? "Bravo ! Tu as libéré toutes les paires en " + formatTime(elapsedNow()) + "."
      : "Il reste " + left + " tuile" + (left > 1 ? "s" : "") + " sur le plateau. Tu as libéré " + pairsFound + " paire" + (pairsFound > 1 ? "s" : "") + " en " + formatTime(elapsedNow()) + " — tes gemmes sont quand même pour toi !";
    rewardEl.textContent = "+" + rewardEarned + " gemme" + (rewardEarned > 1 ? "s" : "");
    endEl.hidden = false;
    if (won) {
      [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.1, 0.2); });
      vibrate([30, 60, 30, 60, 60]);
    } else {
      tone(392, 0, 0.18, "triangle", 0.05);
      tone(330, 0.14, 0.22, "triangle", 0.05);
    }
  }

  function collectAndClose() {
    if (ended && !collected && rewardEarned > 0) {
      collected = true;
      var current = parseInt(localStorage.getItem("aa-gems") || "1250", 10) || 0;
      var total = current + rewardEarned;
      localStorage.setItem("aa-gems", String(total));
      var gc = document.getElementById("gemCount");
      if (gc) gc.textContent = formatGems(total);
      tone(880, 0, 0.1); tone(1175, 0.08, 0.14);
      showToast("+" + rewardEarned + " gemmes ajoutées à ton compteur !");
    }
    closeScreen();
  }

  /* --- Nouvelle partie --- */
  function newGame() {
    gameId++;
    tiles = buildPositions();
    var ok = false;
    var attempts = 0;
    while (!ok && attempts < 12) {
      ok = assignFaces(tiles, initialPairTypes());
      attempts++;
    }
    if (!ok) { showToast("Le plateau n'a pas pu être généré, réessaie"); return; }
    totalPairs = tiles.length / 2;
    pairsFound = 0;
    shufflesLeft = START_SHUFFLES;
    history = [];
    selected = null;
    ended = false;
    collected = false;
    busy = false;
    endEl.hidden = true;
    resetTimer();

    measureLayout();
    board.innerHTML = "";
    tiles.forEach(function (t, idx) {
      var el = createTileEl(t);
      board.appendChild(el);
      positionTile(t);
      if (el.animate) {
        try {
          el.animate([
            { transform: "translateY(-22px) scale(.85)", opacity: 0 },
            { transform: "translateY(0) scale(1)", opacity: 1 }
          ], { duration: 320, delay: idx * 11, easing: "ease-out", fill: "backwards" });
        } catch (e) { /* ignore */ }
      }
    });
    refreshFree();
    updateHUD();
    ensureTimerRunning();
  }

  /* --- Interactions plateau --- */
  function tileFromEvent(e) {
    var el = e.target && e.target.closest ? e.target.closest(".mj-tile") : null;
    if (!el) return null;
    var found = null;
    tiles.forEach(function (t) { if (t.el === el) found = t; });
    return found;
  }
  board.addEventListener("pointerdown", function (e) {
    initAudio();
    var tile = tileFromEvent(e);
    if (tile) handleTileTap(tile);
  });
  board.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var tile = tileFromEvent(e);
    if (tile) { e.preventDefault(); handleTileTap(tile); }
  });

  /* --- Ouverture / fermeture --- */
  function openScreen() {
    initAudio();
    screen.classList.add("open");
    screen.setAttribute("aria-hidden", "false");
    if (window.location.hash !== "#mahjong") {
      try { window.history.replaceState(null, "", "#mahjong"); } catch (e) { /* ignore */ }
    }
    requestAnimationFrame(function () {
      relayout();
      if (!tiles.length || ended) newGame();
      else { refreshFree(); updateHUD(); ensureTimerRunning(); }
    });
  }
  function closeScreen() {
    pauseTimer();
    screen.classList.remove("open");
    screen.setAttribute("aria-hidden", "true");
    if (window.location.hash === "#mahjong") {
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
    }
  }

  var card = document.getElementById("mahjongCard");
  if (card) card.addEventListener("click", openScreen);
  window.openMahjong = openScreen;
  if (window.location.hash === "#mahjong") setTimeout(openScreen, 350);
  window.addEventListener("hashchange", function () {
    if (window.location.hash === "#mahjong" && !screen.classList.contains("open")) openScreen();
  });
  document.getElementById("mjBack").addEventListener("click", collectAndClose);
  document.getElementById("mjCollect").addEventListener("click", collectAndClose);
  document.getElementById("mjReplay").addEventListener("click", function () { newGame(); });
  document.getElementById("mjRestart").addEventListener("click", function () {
    newGame();
    showToast("Nouvelle partie !");
  });
  document.getElementById("mjHint").addEventListener("click", showHint);
  document.getElementById("mjUndo").addEventListener("click", undoPair);
  document.getElementById("mjShuffle").addEventListener("click", shuffleRemaining);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && screen.classList.contains("open")) collectAndClose();
  });
  window.addEventListener("resize", function () {
    if (screen.classList.contains("open")) relayout();
  });

  updateHUD();
})();
