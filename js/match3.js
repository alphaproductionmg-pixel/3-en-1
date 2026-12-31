/* Match-3 — mini-jeu de 3-en-1 (règles de référence : GAMEPLAY.md).
   Plateau 8x8, 25 coups, objectif 2 500 points, 100 points par gemme
   multipliés par la cascade, victoire = 120 gemmes + 5 par coup restant. */
(function () {
  "use strict";

  var ROWS = 8, COLS = 8, TYPES = 6;
  var START_MOVES = 25, TARGET = 2500, POINTS_PER_TILE = 100;
  var NAMES = ["rubis rouge", "saphir bleu", "émeraude verte", "topaze jaune", "améthyste violette", "ambre orange"];

  var screen = document.getElementById("match3Screen");
  var board = document.getElementById("m3Board");
  var scoreEl = document.getElementById("m3Score");
  var movesEl = document.getElementById("m3Moves");
  var progressBar = document.getElementById("m3ProgressBar");
  var potentialEl = document.getElementById("m3PotentialGems");
  var comboEl = document.getElementById("m3Combo");
  var endEl = document.getElementById("m3End");
  var endTitle = document.getElementById("m3EndTitle");
  var endText = document.getElementById("m3EndText");
  var rewardEl = document.getElementById("m3Reward");
  if (!screen || !board) return;

  var grid = [];
  var selected = null;
  var locked = false;
  var ended = false;
  var collected = false;
  var rewardEarned = 0;
  var score = 0;
  var moves = START_MOVES;
  var tileSize = 44;
  var token = 0;
  var hintTimer = null;

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function formatGems(n) { return n.toLocaleString("fr-FR").replace(/,/g, " "); }

  function showToast(message) {
    var toastEl = document.getElementById("toast");
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }

  /* --- Petits sons synthétisés (aucun fichier, préférence du menu) --- */
  var audioCtx = null;
  function initAudio() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
    } catch (e) { /* pas de son, ce n'est pas grave */ }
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
  function playSwap() { tone(440, 0, 0.09); tone(640, 0.06, 0.1); }
  function playInvalid() { tone(160, 0, 0.16, "square", 0.035); }
  function playMatch(chain) {
    var base = 523 * Math.pow(1.12, chain - 1);
    [1, 1.26, 1.5].forEach(function (f, i) { tone(base * f, i * 0.06, 0.12); });
  }
  function playWin() { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.1, 0.2); }); }
  function playLose() { [392, 330, 262].forEach(function (f, i) { tone(f, i * 0.12, 0.18, "triangle", 0.05); }); }
  function vibrate(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* ignore */ } }

  /* --- HUD --- */
  function potentialGems() {
    /* Récompense officielle : 120 gemmes + 5 par coup restant, si l'objectif est atteint. */
    return score >= TARGET ? 120 + 5 * moves : 0;
  }
  function updateHUD() {
    scoreEl.textContent = score;
    movesEl.textContent = moves;
    movesEl.classList.toggle("low", moves <= 3 && moves > 0);
    progressBar.style.width = Math.min(100, (score / TARGET) * 100) + "%";
    potentialEl.textContent = potentialGems();
  }

  /* --- Génération de plateau (sans association dès le départ, avec un coup possible) --- */
  function hasMatchTypes(types) {
    var r, c;
    for (r = 0; r < ROWS; r++) {
      for (c = 0; c < COLS - 2; c++) {
        var t = types[r][c];
        if (t >= 0 && t === types[r][c + 1] && t === types[r][c + 2]) return true;
      }
    }
    for (c = 0; c < COLS; c++) {
      for (r = 0; r < ROWS - 2; r++) {
        var t2 = types[r][c];
        if (t2 >= 0 && t2 === types[r + 1][c] && t2 === types[r + 2][c]) return true;
      }
    }
    return false;
  }

  function possibleMoveOnTypes(types) {
    var dirs = [[0, 1], [1, 0]];
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        for (var d = 0; d < 2; d++) {
          var r2 = r + dirs[d][0], c2 = c + dirs[d][1];
          if (r2 >= ROWS || c2 >= COLS) continue;
          var tmp = types[r][c]; types[r][c] = types[r2][c2]; types[r2][c2] = tmp;
          var ok = hasMatchTypes(types);
          tmp = types[r][c]; types[r][c] = types[r2][c2]; types[r2][c2] = tmp;
          if (ok) return { r: r, c: c, r2: r2, c2: c2 };
        }
      }
    }
    return null;
  }

  function generateTypes() {
    var types, r, c, tries = 0;
    do {
      types = [];
      for (r = 0; r < ROWS; r++) {
        types.push([]);
        for (c = 0; c < COLS; c++) {
          var choice;
          do { choice = Math.floor(Math.random() * TYPES); }
          while ((c >= 2 && types[r][c - 1] === choice && types[r][c - 2] === choice) ||
                 (r >= 2 && types[r - 1][c] === choice && types[r - 2][c] === choice));
          types[r].push(choice);
        }
      }
      tries++;
    } while (!possibleMoveOnTypes(types) && tries < 60);
    return types;
  }

  function gridTypes() {
    return grid.map(function (row) { return row.map(function (t) { return t ? t.type : -1; }); });
  }
  function possibleMove() { return possibleMoveOnTypes(gridTypes()); }

  /* --- Tuiles --- */
  function makeTile(type, r, c) {
    var tile = { type: type, r: r, c: c, el: null };
    var el = document.createElement("button");
    el.type = "button";
    el.className = "m3-tile t" + type;
    el.setAttribute("aria-label", "Tuile " + NAMES[type]);
    var shape = document.createElement("span");
    shape.className = "shape";
    el.appendChild(shape);
    tile.el = el;
    return tile;
  }
  function refreshTileClass(tile) {
    tile.el.className = "m3-tile t" + tile.type;
    tile.el.setAttribute("aria-label", "Tuile " + NAMES[tile.type]);
  }
  function positionTile(tile, duration, delay) {
    if (duration) {
      tile.el.style.transitionDuration = duration + "ms";
      tile.el.style.transitionDelay = (delay || 0) + "ms";
      var el = tile.el;
      setTimeout(function () { el.style.transitionDuration = ""; el.style.transitionDelay = ""; }, duration + (delay || 0) + 40);
    }
    tile.el.style.transform = "translate(" + tile.c * tileSize + "px," + tile.r * tileSize + "px)";
  }
  function measure() {
    var w = board.clientWidth;
    if (w > 0) {
      tileSize = w / COLS;
      board.style.setProperty("--tile", tileSize + "px");
    }
  }
  function relayout() {
    measure();
    var all = [];
    grid.forEach(function (row) { row.forEach(function (t) { if (t) all.push(t); }); });
    all.forEach(function (t) { t.el.style.transition = "none"; });
    all.forEach(function (t) { positionTile(t); });
    void board.offsetHeight;
    all.forEach(function (t) { t.el.style.transition = ""; });
  }

  function findMatches() {
    var found = new Set();
    var r, c;
    for (r = 0; r < ROWS; r++) {
      var runType = -1, runStart = 0;
      for (c = 0; c <= COLS; c++) {
        var t = (c < COLS && grid[r][c]) ? grid[r][c].type : -1;
        if (t === runType && t >= 0) continue;
        if (runType >= 0 && c - runStart >= 3) for (var k = runStart; k < c; k++) found.add(grid[r][k]);
        runType = t; runStart = c;
      }
    }
    for (c = 0; c < COLS; c++) {
      var runType2 = -1, runStart2 = 0;
      for (r = 0; r <= ROWS; r++) {
        var t2 = (r < ROWS && grid[r][c]) ? grid[r][c].type : -1;
        if (t2 === runType2 && t2 >= 0) continue;
        if (runType2 >= 0 && r - runStart2 >= 3) for (var k2 = runStart2; k2 < r; k2++) found.add(grid[k2][c]);
        runType2 = t2; runStart2 = r;
      }
    }
    return Array.from(found);
  }

  /* --- Effets --- */
  function spawnGain(text, x, y) {
    var el = document.createElement("span");
    el.className = "m3_gain";
    el.textContent = text;
    el.style.left = x + "px";
    el.style.top = y + "px";
    board.appendChild(el);
    setTimeout(function () { el.remove(); }, 850);
  }
  function showCombo(text) {
    comboEl.textContent = text;
    comboEl.classList.remove("show");
    void comboEl.offsetWidth;
    comboEl.classList.add("show");
  }

  function clearHint() {
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
    grid.forEach(function (row) { row.forEach(function (t) { if (t) t.el.classList.remove("hint"); }); });
  }
  function showHint() {
    clearHint();
    var move = possibleMove();
    if (!move) return;
    var a = grid[move.r][move.c], b = grid[move.r2][move.c2];
    if (a) a.el.classList.add("hint");
    if (b) b.el.classList.add("hint");
    tone(880, 0, 0.08, "sine", 0.04);
  }
  function scheduleHint(tk) {
    clearHint();
    hintTimer = setTimeout(function () {
      if (tk === token && !locked && !ended) showHint();
    }, 6000);
  }

  function select(tile) {
    selected = tile;
    if (tile) tile.el.classList.add("selected");
  }
  function deselect() {
    if (selected) selected.el.classList.remove("selected");
    selected = null;
  }

  /* --- Moteur de partie --- */
  async function buildBoard(tk) {
    measure();
    var types = generateTypes();
    board.innerHTML = "";
    grid = [];
    var tiles = [];
    for (var r = 0; r < ROWS; r++) {
      grid.push([]);
      for (var c = 0; c < COLS; c++) {
        var tile = makeTile(types[r][c], r, c);
        grid[r].push(tile);
        tiles.push(tile);
        tile.el.style.transition = "none";
        tile.el.style.transform = "translate(" + c * tileSize + "px," + (r - ROWS) * tileSize + "px)";
        board.appendChild(tile.el);
      }
    }
    void board.offsetHeight;
    tiles.forEach(function (t) {
      t.el.style.transition = "";
      positionTile(t, 380 + (ROWS - t.r) * 35, t.c * 12);
    });
    await wait(720);
    if (tk !== token) return false;
    return true;
  }

  async function newGame() {
    token++;
    var tk = token;
    locked = true;
    ended = false;
    collected = false;
    rewardEarned = 0;
    score = 0;
    moves = START_MOVES;
    deselect();
    endEl.hidden = true;
    comboEl.classList.remove("show");
    updateHUD();
    var ok = await buildBoard(tk);
    if (!ok || tk !== token) return;
    locked = false;
    scheduleHint(tk);
  }

  function swapInGrid(a, b) {
    grid[a.r][a.c] = b;
    grid[b.r][b.c] = a;
    var ar = a.r, ac = a.c;
    a.r = b.r; a.c = b.c;
    b.r = ar; b.c = ac;
  }

  async function swapTiles(a, b) {
    swapInGrid(a, b);
    positionTile(a, 230);
    positionTile(b, 230);
    await wait(245);
  }

  async function resolveMatches(matched, chain, tk) {
    var points = matched.length * POINTS_PER_TILE * chain;
    score += points;
    updateHUD();

    var sumX = 0, sumY = 0;
    matched.forEach(function (t) { sumX += (t.c + 0.5) * tileSize; sumY += (t.r + 0.5) * tileSize; });
    spawnGain("+" + points, sumX / matched.length, sumY / matched.length);
    if (chain > 1) showCombo("Combo x" + chain + " !");
    playMatch(chain);
    vibrate(Math.min(35, 12 * chain));

    matched.forEach(function (t) {
      t.el.classList.add("matched");
      grid[t.r][t.c] = null;
    });
    await wait(240);
    if (tk !== token) return;
    matched.forEach(function (t) { t.el.remove(); });
  }

  async function applyGravity(tk) {
    var maxTime = 0;
    var newTiles = [];
    for (var c = 0; c < COLS; c++) {
      var write = ROWS - 1;
      for (var r = ROWS - 1; r >= 0; r--) {
        var tile = grid[r][c];
        if (!tile) continue;
        if (write !== r) {
          grid[write][c] = tile;
          grid[r][c] = null;
          var dist = write - r;
          tile.r = write;
          positionTile(tile, 170 + dist * 55, c * 10);
          maxTime = Math.max(maxTime, 170 + dist * 55 + c * 10);
        }
        write--;
      }
      var empty = write + 1;
      for (var nr = write; nr >= 0; nr--) {
        var nt = makeTile(Math.floor(Math.random() * TYPES), nr, c);
        grid[nr][c] = nt;
        nt.el.style.transition = "none";
        nt.el.style.transform = "translate(" + c * tileSize + "px," + (nr - empty) * tileSize + "px)";
        board.appendChild(nt.el);
        newTiles.push({ tile: nt, empty: empty, col: c });
      }
    }
    void board.offsetHeight;
    newTiles.forEach(function (n) {
      n.tile.el.style.transition = "";
      var dur = 200 + n.empty * 55;
      var delay = n.col * 12 + (n.empty - 1 - n.tile.r) * 25;
      positionTile(n.tile, dur, delay);
      maxTime = Math.max(maxTime, dur + delay);
    });
    await wait(maxTime + 60);
    if (tk !== token) return;
  }

  async function shuffleBoard(tk) {
    var tiles = [];
    grid.forEach(function (row) { row.forEach(function (t) { if (t) tiles.push(t); }); });
    var types = tiles.map(function (t) { return t.type; });
    var applied = false;
    for (var attempt = 0; attempt < 120 && !applied; attempt++) {
      var shuffled = types.slice();
      for (var i = shuffled.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp;
      }
      var typeGrid = [];
      var idx = 0;
      for (var r = 0; r < ROWS; r++) {
        typeGrid.push([]);
        for (var c = 0; c < COLS; c++) typeGrid[r].push(shuffled[idx++]);
      }
      if (!hasMatchTypes(typeGrid) && possibleMoveOnTypes(typeGrid)) {
        tiles.forEach(function (t, k) { t.type = shuffled[k]; refreshTileClass(t); t.el.classList.add("shake"); });
        applied = true;
      }
    }
    if (!applied) {
      var fresh = generateTypes();
      tiles.forEach(function (t) { t.type = fresh[t.r][t.c]; refreshTileClass(t); });
    }
    await wait(320);
    if (tk !== token) return;
    tiles.forEach(function (t) { t.el.classList.remove("shake"); });
  }

  async function trySwap(a, b) {
    if (locked || ended || !a || !b) return;
    if (Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return;
    var tk = token;
    locked = true;
    clearHint();
    deselect();
    playSwap();
    await swapTiles(a, b);
    if (tk !== token) return;

    var matches = findMatches();
    if (!matches.length) {
      a.el.classList.add("shake"); b.el.classList.add("shake");
      playInvalid();
      vibrate(25);
      await wait(210);
      if (tk !== token) return;
      a.el.classList.remove("shake"); b.el.classList.remove("shake");
      await swapTiles(a, b);
      if (tk !== token) return;
      locked = false;
      scheduleHint(tk);
      return;
    }

    moves--;
    updateHUD();
    var chain = 1;
    while (matches.length) {
      await resolveMatches(matches, chain, tk);
      if (tk !== token) return;
      await applyGravity(tk);
      if (tk !== token) return;
      matches = findMatches();
      chain++;
    }

    if (!possibleMove()) {
      showCombo("Mélange !");
      await shuffleBoard(tk);
      if (tk !== token) return;
    }

    locked = false;
    if (score >= TARGET) finish(true);
    else if (moves <= 0) finish(false);
    else scheduleHint(tk);
  }

  /* --- Fin de partie et gemmes --- */
  function finish(won) {
    ended = true;
    locked = true;
    clearHint();
    rewardEarned = potentialGems();
    endTitle.textContent = won ? "Objectif atteint !" : "Partie terminée";
    endText.textContent = won
      ? "Bravo ! Tu as atteint " + TARGET + " points avec " + moves + " coup" + (moves > 1 ? "s" : "") + " restant" + (moves > 1 ? "s" : "") + "."
      : "Tu as marqué " + score + " points sur " + TARGET + ". L'objectif n'est pas atteint : aucune gemme cette fois, réessaie !";
    rewardEl.textContent = "+" + rewardEarned + " gemme" + (rewardEarned > 1 ? "s" : "");
    endEl.hidden = false;
    if (won) { playWin(); vibrate([30, 60, 30, 60, 60]); }
    else { playLose(); vibrate(40); }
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

  /* --- Interactions : toucher, glisser, clavier --- */
  function handleTap(tile) {
    if (locked || ended || !tile) return;
    clearHint();
    if (!selected) { select(tile); return; }
    if (selected === tile) { deselect(); return; }
    if (Math.abs(selected.r - tile.r) + Math.abs(selected.c - tile.c) === 1) {
      var a = selected;
      deselect();
      trySwap(a, tile);
    } else {
      deselect();
      select(tile);
    }
  }

  function tileFromEvent(e) {
    var el = e.target && e.target.closest ? e.target.closest(".m3-tile") : null;
    if (!el) return null;
    var found = null;
    grid.forEach(function (row) { row.forEach(function (t) { if (t && t.el === el) found = t; }); });
    return found;
  }

  var record = null;
  board.addEventListener("pointerdown", function (e) {
    initAudio();
    if (locked || ended) return;
    var tile = tileFromEvent(e);
    if (!tile) return;
    e.preventDefault();
    record = { tile: tile, x: e.clientX, y: e.clientY, swiped: false, id: e.pointerId };
    try { board.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  board.addEventListener("pointermove", function (e) {
    if (!record || record.swiped) return;
    var dx = e.clientX - record.x, dy = e.clientY - record.y;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
    var dr = 0, dc = 0;
    if (Math.abs(dx) > Math.abs(dy)) dc = dx > 0 ? 1 : -1;
    else dr = dy > 0 ? 1 : -1;
    var tr = record.tile.r + dr, tc = record.tile.c + dc;
    if (tr < 0 || tr >= ROWS || tc < 0 || tc >= COLS) return;
    record.swiped = true;
    var target = grid[tr][tc];
    var source = record.tile;
    record = null;
    deselect();
    trySwap(source, target);
  });
  board.addEventListener("pointerup", function () {
    if (record && !record.swiped) handleTap(record.tile);
    record = null;
  });
  board.addEventListener("pointercancel", function () { record = null; });
  board.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var tile = tileFromEvent(e);
    if (tile) { e.preventDefault(); initAudio(); handleTap(tile); }
  });

  /* --- Ouverture / fermeture --- */
  function openScreen() {
    initAudio();
    screen.classList.add("open");
    screen.setAttribute("aria-hidden", "false");
    if (window.location.hash !== "#match3") {
      try { window.history.replaceState(null, "", "#match3"); } catch (e) { /* ignore */ }
    }
    requestAnimationFrame(function () { newGame(); });
  }
  function closeScreen() {
    screen.classList.remove("open");
    screen.setAttribute("aria-hidden", "true");
    if (window.location.hash === "#match3") {
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) { /* ignore */ }
    }
    token++;
    clearHint();
    locked = false;
  }

  var card = document.getElementById("match3Card");
  if (card) card.addEventListener("click", openScreen);
  window.openMatch3 = openScreen;
  if (window.location.hash === "#match3") {
    setTimeout(openScreen, 350);
  }
  window.addEventListener("hashchange", function () {
    if (window.location.hash === "#match3" && !screen.classList.contains("open")) openScreen();
  });
  document.getElementById("m3Back").addEventListener("click", collectAndClose);
  document.getElementById("m3Collect").addEventListener("click", collectAndClose);
  document.getElementById("m3Replay").addEventListener("click", function () {
    endEl.hidden = true;
    newGame();
  });
  document.getElementById("m3Restart").addEventListener("click", function () {
    if (locked && !ended) { /* laisse finir l'animation... ou recommence quand même */ }
    endEl.hidden = true;
    newGame();
    showToast("Nouvelle partie !");
  });
  document.getElementById("m3Hint").addEventListener("click", function () {
    if (locked || ended) return;
    showHint();
  });
  document.getElementById("m3Shuffle").addEventListener("click", function () {
    if (locked || ended) return;
    var tk = token;
    locked = true;
    clearHint();
    deselect();
    showCombo("Mélange !");
    playSwap();
    shuffleBoard(tk).then(function () {
      if (tk !== token) return;
      locked = false;
      showToast("Grille mélangée !");
      scheduleHint(tk);
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && screen.classList.contains("open")) collectAndClose();
  });
  window.addEventListener("resize", function () {
    if (screen.classList.contains("open")) relayout();
  });

  updateHUD();
})();
