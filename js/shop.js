/* Boutique fonctionnelle de 3-en-1.
   Les gemmes (aa-gems) sont gagnées au Match-3 et au Mahjong.
   Ici on les dépense pour acheter des équipements, puis on les équipe
   aux mobs dans « Mes Mobs ». Inventaire et équipements sont sauvegardés
   sur l'appareil (aa-shop-v1). */
(function () {
  "use strict";

  var SHOP_KEY = "aa-shop-v1";
  var GEMS_KEY = "aa-gems";

  var ITEMS = [
    { id: "vest", name: "Veste", icon: "V", iconClass: "vest", price: 200, effect: "+18 Puissance au mob équipé", equippedLabel: "Veste équipée" },
    { id: "pants", name: "Pantalon", icon: "P", iconClass: "pants", price: 200, effect: "+16 Vitesse au mob équipé", equippedLabel: "Pantalon équipé" },
    { id: "armor", name: "Gilet", icon: "G", iconClass: "armor", price: 250, effect: "+25 PV au mob équipé", equippedLabel: "Gilet équipé" },
    { id: "potion", name: "Potion d'évolution", icon: "✦", iconClass: "potion", price: 500, effect: "Mob adulte : +20 Endurance, +12 PV" }
  ];
  var ITEM_BY_ID = {};
  ITEMS.forEach(function (it) { ITEM_BY_ID[it.id] = it; });

  var MOBS = [
    { id: "bibo", name: "Bibo", color: "blue", role: "Spécialité : Puissance", base: { power: 52, speed: 38, hp: 55, endurance: 40 } },
    { id: "tiko", name: "Tiko", color: "green", role: "Spécialité : Vitesse", base: { power: 38, speed: 58, hp: 48, endurance: 42 } },
    { id: "momo", name: "Momo", color: "orange", role: "Spécialité : Endurance", base: { power: 42, speed: 44, hp: 50, endurance: 58 } }
  ];
  var BONUSES = { vest: { power: 18 }, pants: { speed: 16 }, armor: { hp: 25 } };
  var ADULT_BONUS = { endurance: 20, hp: 12 };
  var STAT_LABELS = [["power", "Puissance"], ["speed", "Vitesse"], ["hp", "PV"], ["endurance", "Endurance"]];

  var equipListEl = document.getElementById("equipList");
  var teamListEl = document.getElementById("teamList");
  var shopGemsEl = document.getElementById("shopGems");
  var menuGemsEl = document.getElementById("gemCount");
  if (!equipListEl || !teamListEl) return;

  function defaultState() {
    var gear = {};
    MOBS.forEach(function (m) { gear[m.id] = { vest: false, pants: false, armor: false, adult: false }; });
    return { owned: { vest: 0, pants: 0, armor: 0, potion: 0 }, gear: gear };
  }
  function loadState() {
    try {
      var raw = localStorage.getItem(SHOP_KEY);
      if (!raw) return defaultState();
      var parsed = JSON.parse(raw);
      var state = defaultState();
      if (parsed && parsed.owned) {
        ITEMS.forEach(function (it) {
          var v = parseInt(parsed.owned[it.id], 10);
          if (!isNaN(v) && v > 0) state.owned[it.id] = v;
        });
      }
      if (parsed && parsed.gear) {
        MOBS.forEach(function (m) {
          var g = parsed.gear[m.id];
          if (!g) return;
          ["vest", "pants", "armor", "adult"].forEach(function (k) { state.gear[m.id][k] = !!g[k]; });
        });
      }
      return state;
    } catch (e) {
      return defaultState();
    }
  }
  var state = loadState();
  function saveState() {
    try { localStorage.setItem(SHOP_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  function getGems() {
    var v = parseInt(localStorage.getItem(GEMS_KEY) || "1250", 10);
    return isNaN(v) ? 1250 : v;
  }
  function setGems(v) {
    try { localStorage.setItem(GEMS_KEY, String(v)); } catch (e) { /* ignore */ }
    var text = v.toLocaleString("fr-FR").replace(/,/g, " ");
    if (menuGemsEl) menuGemsEl.textContent = text;
    if (shopGemsEl) shopGemsEl.textContent = text;
  }

  function showToast(message) {
    var toastEl = document.getElementById("toast");
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    setTimeout(function () { toastEl.classList.remove("show"); }, 2600);
  }

  function computeStats(mob) {
    var stats = { power: mob.base.power, speed: mob.base.speed, hp: mob.base.hp, endurance: mob.base.endurance };
    var gear = state.gear[mob.id];
    Object.keys(BONUSES).forEach(function (itemId) {
      if (!gear[itemId]) return;
      Object.keys(BONUSES[itemId]).forEach(function (stat) { stats[stat] += BONUSES[itemId][stat]; });
    });
    if (gear.adult) {
      Object.keys(ADULT_BONUS).forEach(function (stat) { stats[stat] += ADULT_BONUS[stat]; });
    }
    return stats;
  }

  function renderShop() {
    var gems = getGems();
    if (shopGemsEl) shopGemsEl.textContent = gems.toLocaleString("fr-FR").replace(/,/g, " ");
    equipListEl.innerHTML = ITEMS.map(function (it) {
      var owned = state.owned[it.id] || 0;
      var canAfford = gems >= it.price;
      var ownedBadge = owned > 0 ? '<span class="owned_badge">Possédé(s) : ' + owned + "</span>" : "";
      return '<article class="equip">' +
        '<span class="equip_icon ' + it.iconClass + '">' + it.icon + "</span>" +
        "<div><strong>" + it.name + "</strong><small>" + it.effect + "</small>" + ownedBadge + "</div>" +
        '<span class="price">' + it.price + "</span>" +
        '<button type="button" class="buy_btn" data-buy="' + it.id + '"' + (canAfford ? "" : " disabled") + ">" +
        (canAfford ? "Acheter" : "Pas assez") + "</button></article>";
    }).join("");
  }

  function equipButton(mob, itemId) {
    var gear = state.gear[mob.id];
    var item = ITEM_BY_ID[itemId];
    if (gear[itemId]) {
      return '<button type="button" class="equip_btn on" data-equip="' + itemId + '" data-mob="' + mob.id + '" aria-label="Retirer ' + item.name.toLowerCase() + '">' + item.equippedLabel + " ✕</button>";
    }
    if (state.owned[itemId] > 0) {
      return '<button type="button" class="equip_btn can" data-equip="' + itemId + '" data-mob="' + mob.id + '">Équiper la/le ' + item.name.toLowerCase() + "</button>";
    }
    return '<button type="button" class="equip_btn" disabled>Aucune ' + item.name.toLowerCase() + "</button>";
  }
  function potionButton(mob) {
    var gear = state.gear[mob.id];
    if (gear.adult) {
      return '<button type="button" class="equip_btn on" disabled>Mob adulte</button>';
    }
    if (state.owned.potion > 0) {
      return '<button type="button" class="equip_btn potion_can" data-potion="1" data-mob="' + mob.id + '">Faire évoluer (potion)</button>';
    }
    return '<button type="button" class="equip_btn" disabled>Pas de potion</button>';
  }

  function renderTeam() {
    teamListEl.innerHTML = MOBS.map(function (mob) {
      var stats = computeStats(mob);
      var gear = state.gear[mob.id];
      var statRows = STAT_LABELS.map(function (pair) {
        var value = stats[pair[0]];
        var pct = Math.min(100, value);
        return '<div class="stat_row"><small>' + pair[1] + '</small><div class="stat"><i style="width:' + pct + '%"></i></div><b>' + value + "</b></div>";
      }).join("");
      var adultBadge = gear.adult ? '<span class="adult_badge">Adulte</span>' : "";
      return '<article class="team_mob2">' +
        '<div class="mob_head"><span class="dot ' + mob.color + '"></span><div><strong>' + mob.name + "</strong><small>" + mob.role + "</small></div>" + adultBadge + "</div>" +
        '<div class="stat_grid">' + statRows + "</div>" +
        '<div class="equip_actions">' +
        equipButton(mob, "vest") + equipButton(mob, "pants") + equipButton(mob, "armor") + potionButton(mob) +
        "</div></article>";
    }).join("");
  }

  function renderAll() { renderShop(); renderTeam(); }

  function buyItem(itemId) {
    var item = ITEM_BY_ID[itemId];
    if (!item) return;
    var gems = getGems();
    if (gems < item.price) {
      showToast("Pas assez de gemmes — gagne-en au Match-3 et au Mahjong !");
      return;
    }
    setGems(gems - item.price);
    state.owned[itemId] = (state.owned[itemId] || 0) + 1;
    saveState();
    renderAll();
    showToast(item.name + " achetée ! Équipe-la dans « Mes Mobs ».");
  }

  function toggleEquip(mobId, itemId) {
    var gear = state.gear[mobId];
    if (!gear) return;
    if (gear[itemId]) {
      gear[itemId] = false;
      state.owned[itemId] = (state.owned[itemId] || 0) + 1;
      saveState(); renderAll();
      showToast(ITEM_BY_ID[itemId].name + " retirée de " + mobName(mobId) + ".");
      return;
    }
    if ((state.owned[itemId] || 0) <= 0) return;
    state.owned[itemId]--;
    gear[itemId] = true;
    saveState(); renderAll();
    showToast(ITEM_BY_ID[itemId].name + " équipée sur " + mobName(mobId) + " !");
  }

  function usePotion(mobId) {
    var gear = state.gear[mobId];
    if (!gear || gear.adult) return;
    if ((state.owned.potion || 0) <= 0) return;
    state.owned.potion--;
    gear.adult = true;
    saveState(); renderAll();
    showToast(mobName(mobId) + " est devenu adulte ! Plus d'endurance et de PV.");
  }

  function mobName(mobId) {
    var found = null;
    MOBS.forEach(function (m) { if (m.id === mobId) found = m; });
    return found ? found.name : mobId;
  }

  equipListEl.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("[data-buy]") : null;
    if (btn && !btn.disabled) buyItem(btn.dataset.buy);
  });
  teamListEl.addEventListener("click", function (e) {
    if (!e.target || !e.target.closest) return;
    var equipBtn = e.target.closest("[data-equip]");
    if (equipBtn && !equipBtn.disabled) { toggleEquip(equipBtn.dataset.mob, equipBtn.dataset.equip); return; }
    var potionBtn = e.target.closest("[data-potion]");
    if (potionBtn && !potionBtn.disabled) usePotion(potionBtn.dataset.mob);
  });

  /* Rafraîchit à chaque ouverture des feuilles (solde éventuellement regagné entre-temps) */
  document.querySelectorAll('[data-open="boutiqueSheet"]').forEach(function (b) {
    b.addEventListener("click", renderShop);
  });
  document.querySelectorAll('[data-open="mobsSheet"]').forEach(function (b) {
    b.addEventListener("click", renderTeam);
  });

  renderAll();
  window.renderShop = renderAll;
})();
