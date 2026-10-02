/**
 * Bitcoin Clicker — October 2026 update
 * Daily login streak, click combos, market cycles, improved offline earnings.
 * Safe additive patch — loads after core game.
 */
(function () {
  if (window.__btcOct2026) return;
  window.__btcOct2026 = true;

  function gd() { return window.gameData || null; }

  function ensureFields() {
    var g = gd();
    if (!g) return;
    if (typeof g.dailyStreak !== 'number') g.dailyStreak = 0;
    if (typeof g.lastDailyClaim !== 'number') g.lastDailyClaim = 0;
    if (typeof g.comboPeak !== 'number') g.comboPeak = 0;
    if (typeof g.totalCombos !== 'number') g.totalCombos = 0;
    if (typeof g.marketSeed !== 'number') g.marketSeed = Date.now() % 100000;
  }

  var combo = 0;
  var comboTimer = null;
  var comboMult = 1;

  function updateComboHud() {
    var el = document.getElementById('btc-combo-hud');
    if (!el) return;
    if (combo < 3) { el.style.opacity = '0'; return; }
    el.style.opacity = '1';
    el.textContent = 'COMBO x' + combo + '  (' + comboMult.toFixed(2) + 'x)';
  }

  function bumpCombo() {
    combo += 1;
    if (comboTimer) clearTimeout(comboTimer);
    comboTimer = setTimeout(function () {
      if (combo >= 10) {
        var g = gd();
        if (g) {
          g.totalCombos = (g.totalCombos || 0) + 1;
          if (combo > (g.comboPeak || 0)) g.comboPeak = combo;
        }
      }
      combo = 0;
      comboMult = 1;
      updateComboHud();
    }, 1200);
    comboMult = combo < 3 ? 1 : Math.min(2.5, 1 + (combo - 2) * 0.02);
    updateComboHud();
  }

  function installComboHud() {
    if (document.getElementById('btc-combo-hud')) return;
    var hud = document.createElement('div');
    hud.id = 'btc-combo-hud';
    hud.style.cssText = 'position:fixed;top:18%;left:50%;transform:translateX(-50%);z-index:5000;pointer-events:none;opacity:0;transition:opacity .15s;font-family:"Press Start 2P",monospace;font-size:12px;color:#f2a900;text-shadow:0 0 12px #f2a900,0 0 4px #000;letter-spacing:1px';
    document.body.appendChild(hud);
  }

  function wrapClickValue() {
    var prev = window.getClickValue;
    if (typeof prev !== 'function') return;
    window.getClickValue = function () {
      var base = prev.apply(this, arguments);
      return base * comboMult * getMarketMult();
    };
  }

  function hookBitcoinClick() {
    var el = document.getElementById('bitcoin');
    if (!el || el.__comboHooked) return;
    el.__comboHooked = true;
    el.addEventListener('click', function () { bumpCombo(); }, true);
  }

  function getMarketMult() {
    var g = gd();
    var seed = (g && g.marketSeed) || 0;
    var t = Math.floor(Date.now() / 480000);
    var wave = Math.sin((t + seed) * 1.618);
    return 0.85 + (wave + 1) * 0.2;
  }

  function marketLabel() {
    var m = getMarketMult();
    if (m >= 1.12) return { text: 'BULL MARKET +' + Math.round((m - 1) * 100) + '%', color: '#00ff9d' };
    if (m <= 0.92) return { text: 'BEAR MARKET ' + Math.round((m - 1) * 100) + '%', color: '#ff4d4d' };
    return { text: 'STABLE MARKET', color: '#aaa' };
  }

  function installMarketHud() {
    if (document.getElementById('btc-market-hud')) return;
    var el = document.createElement('div');
    el.id = 'btc-market-hud';
    el.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:4000;font-family:"Press Start 2P",monospace;font-size:9px;padding:6px 12px;border:1px solid #333;background:rgba(0,0,0,.75);border-radius:4px;pointer-events:none';
    document.body.appendChild(el);
    function tick() {
      var info = marketLabel();
      el.style.color = info.color;
      el.style.borderColor = info.color;
      el.textContent = info.text;
    }
    tick();
    setInterval(tick, 5000);
  }

  function dayKey(ts) {
    var d = new Date(ts);
    return d.getUTCFullYear() + '-' + (d.getUTCMonth() + 1) + '-' + d.getUTCDate();
  }

  function canClaimDaily() {
    var g = gd();
    if (!g) return false;
    if (!g.lastDailyClaim) return true;
    return dayKey(Date.now()) !== dayKey(g.lastDailyClaim);
  }

  function claimDaily() {
    var g = gd();
    if (!g || !canClaimDaily()) return;
    var yesterday = Date.now() - 36 * 3600 * 1000;
    var cont = g.lastDailyClaim && dayKey(g.lastDailyClaim) === dayKey(yesterday);
    g.dailyStreak = cont ? (g.dailyStreak || 0) + 1 : 1;
    g.lastDailyClaim = Date.now();
    var streak = g.dailyStreak;
    var bps = (typeof window.calculateCurrentBPS === 'function') ? window.calculateCurrentBPS() : 1;
    var seconds = Math.min(30 + streak * 20, 300);
    var reward = Math.max(bps * seconds, g.clickValue * 50 * streak);
    g.bitcoin += reward;
    g.totalMined = (g.totalMined || 0) + reward;
    if (typeof window.saveGame === 'function') window.saveGame();
    if (typeof window.updateDisplay === 'function') window.updateDisplay();
    showToast('Daily +' + formatRough(reward) + ' BTC  (streak ' + streak + ')');
    refreshDailyBtn();
  }

  function formatRough(n) {
    if (typeof window.formatNumber === 'function') return window.formatNumber(n);
    if (n >= 1e12) return (n / 1e12).toFixed(2) + ' T';
    if (n >= 1e9) return (n / 1e9).toFixed(2) + ' B';
    if (n >= 1e6) return (n / 1e6).toFixed(2) + ' M';
    if (n >= 1e3) return (n / 1e3).toFixed(2) + ' K';
    return n.toFixed(2);
  }

  function showToast(msg) {
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:18%;left:50%;transform:translateX(-50%);z-index:9999;background:#111;color:#f2a900;border:2px solid #f2a900;padding:10px 14px;font-family:"Press Start 2P",monospace;font-size:10px;max-width:90vw;text-align:center';
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3200);
  }

  function refreshDailyBtn() {
    var btn = document.getElementById('btc-daily-btn');
    if (!btn) return;
    var g = gd();
    if (!g) return;
    if (canClaimDaily()) {
      btn.disabled = false;
      btn.textContent = 'CLAIM DAILY (streak ' + (g.dailyStreak || 0) + ')';
      btn.style.opacity = '1';
    } else {
      btn.disabled = true;
      btn.textContent = 'DAILY CLAIMED · streak ' + (g.dailyStreak || 0);
      btn.style.opacity = '0.5';
    }
  }

  function installDailyBtn() {
    if (document.getElementById('btc-daily-btn')) return;
    var btn = document.createElement('button');
    btn.id = 'btc-daily-btn';
    btn.type = 'button';
    btn.style.cssText = 'position:fixed;top:42px;right:12px;z-index:4000;font-family:"Press Start 2P",monospace;font-size:8px;padding:8px 10px;background:#111;color:#00ff9d;border:2px solid #00ff9d;cursor:pointer;max-width:42vw';
    btn.onclick = claimDaily;
    document.body.appendChild(btn);
    refreshDailyBtn();
  }

  function improveOffline() {
    if (window.__offlinePatched) return;
    var prev = window.applyOfflineProgress;
    if (typeof prev !== 'function') return;
    window.__offlinePatched = true;
    window.applyOfflineProgress = function () {
      var g = gd();
      if (!g || !g.lastSaveTime) return prev.apply(this, arguments);
      var rateBonus = Math.min(0.4, 0.10 + (g.rebirths || 0) * 0.02);
      var now = Date.now();
      var secondsOffline = (now - g.lastSaveTime) / 1000;
      if (secondsOffline < 30) return;
      var MAX = 24 * 60 * 60;
      var capped = Math.min(secondsOffline, MAX);
      var onlineBPS = (typeof window.calculateCurrentBPS === 'function') ? window.calculateCurrentBPS() : 0;
      var earned = onlineBPS * rateBonus * capped;
      if (earned <= 0) return prev.apply(this, arguments);
      g.bitcoin += earned;
      g.totalMined = (g.totalMined || 0) + earned;
      g.lastSaveTime = now;
      if (typeof window.updateDisplay === 'function') window.updateDisplay();
      showToast('Offline +' + formatRough(earned) + ' BTC (' + Math.round(rateBonus * 100) + '% rate)');
    };
  }

  function boot() {
    ensureFields();
    installComboHud();
    installMarketHud();
    installDailyBtn();
    wrapClickValue();
    hookBitcoinClick();
    improveOffline();
    setTimeout(function () {
      ensureFields();
      wrapClickValue();
      hookBitcoinClick();
      improveOffline();
      refreshDailyBtn();
    }, 1200);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 600); });
  } else {
    setTimeout(boot, 600);
  }
})();
