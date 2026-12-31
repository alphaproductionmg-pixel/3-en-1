(function () {
  "use strict";

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  var toastEl = $("#toast");
  var toastTimer = null;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }

  /* --- Gemmes (sauvées sur l'appareil) --- */
  var gemEl = $("#gemCount");
  var gems = parseInt(localStorage.getItem("aa-gems") || "1250", 10);
  function showGems() { gemEl.textContent = gems.toLocaleString("fr-FR").replace(/,/g, " "); }
  showGems();
  $("#gemPlusBtn").addEventListener("click", function () {
    toast("Gagne des gemmes dans le Match-3 et le Mahjong — bientôt jouables.");
  });

  /* --- Son (préférence sauvegardée) --- */
  var soundBtn = $("#soundBtn");
  var soundOn = localStorage.getItem("aa-sound") !== "off";
  soundBtn.classList.toggle("off", !soundOn);
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    localStorage.setItem("aa-sound", soundOn ? "on" : "off");
    soundBtn.classList.toggle("off", !soundOn);
    toast(soundOn ? "Son activé" : "Son coupé");
  });

  $("#settingsBtn").addEventListener("click", function () {
    toast("Paramètres — disponibles dans une prochaine étape.");
  });

  /* --- Feuilles coulissantes --- */
  var backdrop = $("#backdrop");
  var openSheet = null;
  function closeSheets() {
    $$(".sheet").forEach(function (s) { s.classList.remove("open"); s.setAttribute("aria-hidden", "true"); });
    backdrop.classList.remove("show");
    openSheet = null;
  }
  function open(id, tab) {
    closeSheets();
    var sheet = document.getElementById(id);
    if (!sheet) return;
    sheet.classList.add("open");
    sheet.setAttribute("aria-hidden", "false");
    backdrop.classList.add("show");
    openSheet = sheet;
    if (tab) selectTab(tab);
  }
  backdrop.addEventListener("click", closeSheets);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheets(); });

  $$("[data-open]").forEach(function (btn) {
    btn.addEventListener("click", function () { open(btn.dataset.open, btn.dataset.tab); });
  });
  $("#playBtn").addEventListener("click", function () { open("modeSheet", "solo"); });

  /* --- Onglets Solo / Wi-Fi --- */
  function selectTab(name) {
    $$(".tab").forEach(function (t) { t.classList.toggle("active", t.dataset.tabBtn === name); });
    $$(".tab_panel").forEach(function (p) { p.classList.toggle("active", p.dataset.panel === name); });
  }
  $$(".tab").forEach(function (t) {
    t.addEventListener("click", function () { selectTab(t.dataset.tabBtn); });
  });

  /* --- Wi-Fi Direct : aperçu du menu (connexion réelle = Étape 5) --- */
  var wifiStatus = $("#wifiStatus");
  $("#createWifiBtn").addEventListener("click", function () {
    var code = String(Math.floor(1000 + Math.random() * 9000));
    wifiStatus.textContent = "Partie créée — code " + code + ". En attente d'un adversaire sur le même Wi-Fi…";
  });
  $("#joinWifiBtn").addEventListener("click", function () {
    var code = $("#joinCode").value.trim();
    wifiStatus.textContent = code.length === 4
      ? "Code " + code + " reçu. Connexion à l'adversaire : Étape 5."
      : "Entre un code à 4 chiffres pour rejoindre une partie.";
  });

  /* --- Éléments pas encore jouables --- */
  $$("[data-soon]").forEach(function (el) {
    el.addEventListener("click", function () { toast(el.dataset.soon); });
  });
})();
