(function () {
  var STORAGE_KEY = 'tiktok_halat_ayarlar_v9';
  var POST_ROUND_COUNTDOWN_SEC = 20;

  var statusBadge = document.getElementById('statusBadge');
  var eventLogBox = document.getElementById('eventLogBox');
  var liveEventsList = document.getElementById('liveEventsList');
  var canvas = document.getElementById('game');
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;

  if (statusBadge) {
    statusBadge.textContent = ctx ? 'Aktif (v21)' : 'Canvas Yok';
  }

  var SPEECH_LINES = [
    'Hadi!',
    'Daha güçlü çekin!',
    'Dayanın!',
    'Bırakmak yok!',
    'Tam gaz!',
    'Asılın beyler!',
    'Geri adım yok!'
  ];

  var THEMES = {
    red_blue: {
      leftName: 'Kırmızı',
      rightName: 'Mavi',
      leftBg: '#1b0f14',
      rightBg: '#0d182d',
      leftPrimary: '#ef4444',
      leftDark: '#991b1b',
      leftLight: '#fca5a5',
      rightPrimary: '#3b82f6',
      rightDark: '#1e3a8a',
      rightLight: '#93c5fd',
      leftRgb: '239, 68, 68',
      rightRgb: '59, 130, 246'
    },
    gold_purple: {
      leftName: 'Altın',
      rightName: 'Mor',
      leftBg: '#1c1608',
      rightBg: '#170d26',
      leftPrimary: '#eab308',
      leftDark: '#854d0e',
      leftLight: '#fde047',
      rightPrimary: '#a855f7',
      rightDark: '#581c87',
      rightLight: '#d8b4fe',
      leftRgb: '234, 179, 8',
      rightRgb: '168, 85, 247'
    },
    orange_teal: {
      leftName: 'Turuncu',
      rightName: 'Turkuaz',
      leftBg: '#1f120a',
      rightBg: '#081d22',
      leftPrimary: '#f97316',
      leftDark: '#9a3412',
      leftLight: '#fdba74',
      rightPrimary: '#06b6d4',
      rightDark: '#155e75',
      rightLight: '#67e8f9',
      leftRgb: '249, 115, 22',
      rightRgb: '6, 182, 212'
    }
  };

  var activeThemeKey = 'red_blue';
  var customLeftName = '';
  var customRightName = '';

  function getTheme() {
    var base = THEMES[activeThemeKey] || THEMES.red_blue;
    return {
      leftName: customLeftName || base.leftName,
      rightName: customRightName || base.rightName,
      leftBg: base.leftBg,
      rightBg: base.rightBg,
      leftPrimary: base.leftPrimary,
      leftDark: base.leftDark,
      leftLight: base.leftLight,
      rightPrimary: base.rightPrimary,
      rightDark: base.rightDark,
      rightLight: base.rightLight,
      leftRgb: base.leftRgb,
      rightRgb: base.rightRgb
    };
  }

  var DEFAULT_GIFTS = {
    'Gül': 3,
    'Kalp': 8,
    'Çay': 15,
    'Parfüm': 25,
    'Taç': 40,
    'Aslan': 65,
    'Galaksi': 100
  };

  var GIFT_TABLE = {
    'Gül': 3,
    'Kalp': 8,
    'Çay': 15,
    'Parfüm': 25,
    'Taç': 40,
    'Aslan': 65,
    'Galaksi': 100
  };

  var GIFT_ALIASES = {
    'gul': 'Gül',
    'rose': 'Gül',
    'cay': 'Çay',
    'parfum': 'Parfüm',
    'tac': 'Taç'
  };

  var roundDurationSec = 180;
  var giftGoalTarget = 25;
  var giftGoalCurrent = 0;
  var MAX_VISIBLE_PER_TEAM = 4;
  var TEAM_JOIN_PULL_PCT = 1;
  var giftMultiplier = 1;
  var soundEnabled = true;
  var soundProfile = 'classic';
  var volumeScale = 1;
  var cleanMode = false;
  var eventLogs = [];
  var liveFeedItems = [];
  var gifterStreaks = {};
  var likeCounters = { red: 0, blue: 0 };
  var saviors = {};
  var sessionTotals = {};
  var mysteryBox = null;
  var nextMysteryBoxAt = Date.now() + 45000;
  var floatingTexts = [];
  var characterBubbles = {};
  var nextBubbleAt = 0;
  var nextDemoPullAt = 0;
  var lastMover = null;

  var ropePos = 0;
  var visualPos = 0;
  var redWins = 0;
  var blueWins = 0;
  var redStreakWins = 0;
  var blueStreakWins = 0;

  function renderLiveEventsBox() {
    if (!liveEventsList) return;
    if (!liveFeedItems.length) {
      liveEventsList.innerHTML = '<div class="live-event-item">Olay bekleniyor...</div>';
      return;
    }
    liveEventsList.innerHTML = liveFeedItems.slice(0, 4).map(function (entry) {
      var cls = entry.team === 'red' ? 'is-red' : (entry.team === 'blue' ? 'is-blue' : '');
      return '<div class="live-event-item ' + cls + '">' + entry.text.replace(/</g, '&lt;') + '</div>';
    }).join('');
  }

  function pushLiveEvent(text, team) {
    liveFeedItems.unshift({
      text: String(text || ''),
      team: team || ''
    });
    if (liveFeedItems.length > 6) liveFeedItems.length = 6;
    renderLiveEventsBox();
  }

  function pushEventLog(msg) {
    var now = new Date();
    var hh = (now.getHours() < 10 ? '0' : '') + now.getHours();
    var mm = (now.getMinutes() < 10 ? '0' : '') + now.getMinutes();
    var ss = (now.getSeconds() < 10 ? '0' : '') + now.getSeconds();
    eventLogs.unshift('[' + hh + ':' + mm + ':' + ss + '] ' + msg);
    if (eventLogs.length > 25) eventLogs.length = 25;
    if (eventLogBox) {
      eventLogBox.innerHTML = eventLogs.map(function (line) {
        return '<div>' + line.replace(/</g, '&lt;') + '</div>';
      }).join('');
    }
  }

  function addSessionPoints(userKey, nickname, team, pts) {
    if (!sessionTotals[userKey]) {
      sessionTotals[userKey] = { userId: userKey, nickname: nickname, team: team, points: 0 };
    }
    sessionTotals[userKey].nickname = nickname;
    sessionTotals[userKey].team = team;
    sessionTotals[userKey].points = Number((sessionTotals[userKey].points + pts).toFixed(1));
  }

  function getSessionChampion() {
    var keys = Object.keys(sessionTotals);
    var best = null;
    for (var i = 0; i < keys.length; i++) {
      var item = sessionTotals[keys[i]];
      if (item && item.points > 0 && (!best || item.points > best.points)) {
        best = item;
      }
    }
    return best;
  }

  function spawnFloatingText(x, y, text, color) {
    floatingTexts.push({
      x: x,
      y: y,
      vy: -1.35,
      text: text,
      color: color || '#fde047',
      life: 48,
      maxLife: 48
    });
  }

  function updateAndDrawFloatingTexts() {
    for (var i = floatingTexts.length - 1; i >= 0; i--) {
      var ft = floatingTexts[i];
      ft.y += ft.vy;
      ft.life -= 1;
      if (ft.life <= 0) {
        floatingTexts.splice(i, 1);
        continue;
      }
      var alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function triggerCharacterBubble(slotKey, customLine) {
    var line = customLine || SPEECH_LINES[Math.floor(Math.random() * SPEECH_LINES.length)];
    characterBubbles[slotKey] = {
      text: line,
      until: Date.now() + 2100
    };
  }

  function resolveCommandToTeam(rawText) {
    var clean = String(rawText || '').trim().toLowerCase();
    if (!clean) return null;
    var th = getTheme();
    var leftCustom = th.leftName.toLowerCase();
    var rightCustom = th.rightName.toLowerCase();

    if (
      clean === '1' ||
      clean === 'sol' ||
      clean === 'left' ||
      clean === 'kirmizi' ||
      clean === 'kırmızı' ||
      clean === 'altin' ||
      clean === 'altın' ||
      clean === 'turuncu' ||
      clean === leftCustom
    ) {
      return 'red';
    }
    if (
      clean === '2' ||
      clean === 'sag' ||
      clean === 'sağ' ||
      clean === 'right' ||
      clean === 'mavi' ||
      clean === 'mor' ||
      clean === 'turkuaz' ||
      clean === rightCustom
    ) {
      return 'blue';
    }
    return null;
  }

  function consumeMysteryBoxIfActive(team, nickname, knotX, groundY) {
    if (!mysteryBox || Date.now() > mysteryBox.until) return;
    var th = getTheme();
    var isPositive = mysteryBox.effect > 0;
    var mag = Math.abs(mysteryBox.effect);
    mysteryBox = null;

    if (team === 'red') {
      ropePos = Math.max(-100, Math.min(100, ropePos + (isPositive ? -mag : mag)));
    } else {
      ropePos = Math.max(-100, Math.min(100, ropePos + (isPositive ? mag : -mag)));
    }

    playGoldenAlertSound();
    spawnBurst(knotX, groundY - 52, isPositive ? '#34d399' : '#f87171', 20, true);
    var boxMsg = '🎁 ŞANS KUTUSU: ' + (isPositive ? '+' : '-') + mag + '% (' + nickname + ')';
    spawnFloatingText(knotX, groundY - 96, boxMsg, isPositive ? '#34d399' : '#f87171');
    pushLiveEvent(boxMsg, team);
    pushEventLog('🎁 Şans kutusu açıldı (' + nickname + '): ' + (isPositive ? '+' : '-') + mag + '% (' + (team === 'red' ? th.leftName : th.rightName) + ')');
  }

  function buildConfigSnapshot() {
    return {
      gifts: GIFT_TABLE,
      multiplier: giftMultiplier,
      roundDurationSec: roundDurationSec,
      giftGoalTarget: giftGoalTarget,
      theme: activeThemeKey,
      customLeftName: customLeftName,
      customRightName: customRightName,
      redWins: redWins,
      blueWins: blueWins,
      redStreakWins: redStreakWins,
      blueStreakWins: blueStreakWins,
      sessionTotals: sessionTotals,
      soundEnabled: soundEnabled,
      soundProfile: soundProfile,
      volumeScale: volumeScale,
      cleanMode: cleanMode
    };
  }

  function applyConfigObject(parsed) {
    if (!parsed || typeof parsed !== 'object') return;
    if (parsed.gifts && typeof parsed.gifts === 'object') {
      GIFT_TABLE = {};
      var keys = Object.keys(parsed.gifts);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        var val = Number(parsed.gifts[k]);
        if (isFinite(val) && val > 0) {
          GIFT_TABLE[k] = Math.min(100, val);
        }
      }
      renderGiftDropdown();
    }
    if (isFinite(Number(parsed.multiplier)) && Number(parsed.multiplier) > 0) {
      giftMultiplier = Math.min(20, Math.max(0.1, Number(parsed.multiplier)));
      var mInp = document.getElementById('multiplierInput');
      if (mInp) mInp.value = giftMultiplier;
    }
    if (isFinite(Number(parsed.roundDurationSec)) && Number(parsed.roundDurationSec) >= 30) {
      roundDurationSec = Math.min(600, Math.max(30, Number(parsed.roundDurationSec)));
      var dSel = document.getElementById('roundDurationSelect');
      if (dSel) dSel.value = String(roundDurationSec);
    }
    if (isFinite(Number(parsed.giftGoalTarget)) && Number(parsed.giftGoalTarget) >= 5) {
      giftGoalTarget = Math.min(500, Math.max(5, Math.round(Number(parsed.giftGoalTarget))));
      var gInp = document.getElementById('giftGoalInput');
      if (gInp) gInp.value = String(giftGoalTarget);
    }
    if (parsed.theme && THEMES[parsed.theme]) {
      activeThemeKey = parsed.theme;
      var tSel = document.getElementById('themeSelect');
      if (tSel) tSel.value = activeThemeKey;
    }
    if (typeof parsed.customLeftName === 'string') {
      customLeftName = parsed.customLeftName;
      var lInp = document.getElementById('customLeftNameInput');
      if (lInp) lInp.value = customLeftName;
    }
    if (typeof parsed.customRightName === 'string') {
      customRightName = parsed.customRightName;
      var rInp = document.getElementById('customRightNameInput');
      if (rInp) rInp.value = customRightName;
    }
    if (isFinite(Number(parsed.redWins))) redWins = Math.max(0, Number(parsed.redWins));
    if (isFinite(Number(parsed.blueWins))) blueWins = Math.max(0, Number(parsed.blueWins));
    if (isFinite(Number(parsed.redStreakWins))) redStreakWins = Math.max(0, Number(parsed.redStreakWins));
    if (isFinite(Number(parsed.blueStreakWins))) blueStreakWins = Math.max(0, Number(parsed.blueStreakWins));
    if (parsed.sessionTotals && typeof parsed.sessionTotals === 'object') {
      sessionTotals = parsed.sessionTotals;
    }
    if (typeof parsed.soundEnabled === 'boolean') {
      soundEnabled = parsed.soundEnabled;
      updateSoundButton();
    }
    if (parsed.soundProfile === 'classic' || parsed.soundProfile === 'arcade' || parsed.soundProfile === 'stadium') {
      soundProfile = parsed.soundProfile;
      var spSel = document.getElementById('soundProfileSelect');
      if (spSel) spSel.value = soundProfile;
    }
    if (isFinite(Number(parsed.volumeScale)) && Number(parsed.volumeScale) > 0) {
      volumeScale = Math.min(1.5, Math.max(0.1, Number(parsed.volumeScale)));
      var vSl = document.getElementById('volumeSlider');
      var vLb = document.getElementById('volumeLabel');
      if (vSl) vSl.value = String(Math.round(volumeScale * 100));
      if (vLb) vLb.textContent = 'Ses Şiddeti: %' + Math.round(volumeScale * 100);
    }
    if (typeof parsed.cleanMode === 'boolean') {
      cleanMode = parsed.cleanMode;
      document.body.classList.toggle('clean-mode', cleanMode);
    }
  }

  function loadSavedSettings() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      applyConfigObject(JSON.parse(raw));
    } catch (e) {}
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(buildConfigSnapshot()));
    } catch (e) {}
  }

  var gGoalInit = document.getElementById('giftGoalInput');
  if (gGoalInit && !gGoalInit.value) gGoalInit.value = String(giftGoalTarget);

  loadSavedSettings();

  var cleanBtn = document.getElementById('cleanToggleBtn');
  if (cleanBtn) {
    cleanBtn.onclick = function () {
      cleanMode = !cleanMode;
      document.body.classList.toggle('clean-mode', cleanMode);
      saveSettings();
    };
  }

  var spSelect = document.getElementById('soundProfileSelect');
  if (spSelect) {
    spSelect.onchange = function () {
      soundProfile = spSelect.value || 'classic';
      saveSettings();
      playGiftSound(true, 18);
    };
  }

  var testSoundBtn = document.getElementById('testSoundBtn');
  if (testSoundBtn) {
    testSoundBtn.onclick = function () {
      playGiftSound(true, 40);
    };
  }

  var volSlider = document.getElementById('volumeSlider');
  var volLabel = document.getElementById('volumeLabel');
  if (volSlider) {
    volSlider.oninput = function () {
      var pct = parseInt(volSlider.value, 10) || 100;
      volumeScale = Math.min(1.5, Math.max(0.1, pct / 100));
      if (volLabel) volLabel.textContent = 'Ses Şiddeti: %' + pct;
      saveSettings();
    };
  }

  var audioCtx = null;
  var noiseBuffer = null;

  function ensureAudio() {
    if (!soundEnabled) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    if (!noiseBuffer) {
      var len = Math.floor(audioCtx.sampleRate * 0.6);
      noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      var ch = noiseBuffer.getChannelData(0);
      for (var i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
    }
    return audioCtx;
  }

  function resolveProfileWave(defaultType) {
    if (soundProfile === 'arcade') return 'square';
    if (soundProfile === 'stadium') return 'sawtooth';
    return defaultType || 'triangle';
  }

  function resolveProfilePitchMult() {
    if (soundProfile === 'arcade') return 1.25;
    if (soundProfile === 'stadium') return 0.78;
    return 1;
  }

  function playTone(freqStart, freqEnd, duration, type, gainVal, delaySec) {
    var ac = ensureAudio();
    if (!ac) return;
    try {
      var pMult = resolveProfilePitchMult();
      var now = ac.currentTime + (delaySec || 0);
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = resolveProfileWave(type);
      osc.frequency.setValueAtTime(Math.max(30, freqStart * pMult), now);
      if (freqEnd && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd * pMult), now + duration);
      }
      var scaledGain = Math.min(0.35, (gainVal || 0.08) * volumeScale);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(scaledGain, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch (e) {}
  }

  function playNoiseBurst(filterFreq, duration, gainVal, delaySec) {
    var ac = ensureAudio();
    if (!ac || !noiseBuffer) return;
    try {
      var now = ac.currentTime + (delaySec || 0);
      var src = ac.createBufferSource();
      src.buffer = noiseBuffer;
      var filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq || 900, now);
      filter.Q.setValueAtTime(1.8, now);
      var scaledGain = Math.min(0.35, (gainVal || 0.08) * volumeScale);
      var gain = ac.createGain();
      gain.gain.setValueAtTime(scaledGain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start(now);
      src.stop(now + duration + 0.02);
    } catch (e) {}
  }

  function playJoinSound(isRed, comboCount) {
    var pitchBoost = 1 + Math.min(0.45, Math.max(0, (comboCount || 1) - 1) * 0.05);
    var base = (isRed ? 260 : 320) * pitchBoost;
    playTone(base, base * 1.28, 0.09, 'triangle', 0.075, 0);
    playNoiseBurst(isRed ? 750 : 950, 0.045, 0.035, 0);
  }

  function playGiftSound(isRed, pullAmount) {
    var pwr = Number(pullAmount) || 5;
    if (pwr < 12) {
      playTone(isRed ? 330 : 390, isRed ? 520 : 620, 0.12, 'triangle', 0.09, 0);
      playNoiseBurst(1200, 0.06, 0.045, 0);
    } else if (pwr < 35) {
      playTone(isRed ? 150 : 180, 65, 0.18, 'sine', 0.13, 0);
      playNoiseBurst(850, 0.1, 0.07, 0);
      playTone(isRed ? 392 : 440, isRed ? 587 : 659, 0.18, 'sawtooth', 0.065, 0.06);
    } else {
      playTone(isRed ? 120 : 140, 45, 0.32, 'sine', 0.16, 0);
      playNoiseBurst(620, 0.22, 0.11, 0);
      playTone(440, 440, 0.22, 'triangle', 0.085, 0.08);
      playTone(554.37, 554.37, 0.24, 'triangle', 0.085, 0.14);
      playTone(659.25, 783.99, 0.34, 'triangle', 0.095, 0.20);
    }
  }

  function playGoldenAlertSound() {
    playTone(440, 554.37, 0.14, 'sawtooth', 0.07, 0);
    playTone(554.37, 659.25, 0.18, 'sawtooth', 0.075, 0.12);
  }

  function playTickSound(urgent) {
    playTone(urgent ? 880 : 660, urgent ? 990 : 660, 0.065, 'sine', urgent ? 0.07 : 0.045, 0);
  }

  function playWinSound() {
    playTone(523.25, 523.25, 0.16, 'triangle', 0.11, 0);
    playTone(659.25, 659.25, 0.16, 'triangle', 0.11, 0.13);
    playTone(783.99, 783.99, 0.18, 'triangle', 0.115, 0.26);
    playTone(1046.5, 1046.5, 0.42, 'triangle', 0.13, 0.40);
  }

  var soundBtn = document.getElementById('soundToggleBtn');
  function updateSoundButton() {
    if (soundBtn) {
      soundBtn.textContent = soundEnabled ? '🔊 Ses' : '🔇 Kapalı';
    }
  }
  updateSoundButton();

  if (soundBtn) {
    soundBtn.onclick = function () {
      soundEnabled = !soundEnabled;
      updateSoundButton();
      saveSettings();
      if (soundEnabled) playTone(440, 587.33, 0.12, 'triangle', 0.08, 0);
    };
  }

  var width = window.innerWidth || 360;
  var height = window.innerHeight || 640;

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    width = window.innerWidth || 360;
    height = window.innerHeight || 640;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  function drawBox(x, y, w, h, r) {
    var rad = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  var roundLocked = false;
  var roundEndAt = Date.now() + roundDurationSec * 1000;
  var postRoundEndsAt = 0;
  var roundSummary = null;
  var redEffort = 0;
  var blueEffort = 0;
  var screenShake = 0;
  var lastGiftAlert = null;
  var midEventBanner = null;
  var midEventTriggered = false;
  var recentEvents = {};
  var activityFeed = [];
  var goldenSoundPlayed = false;
  var lastTickSecond = -1;

  var redStreak = { count: 0, lastAt: 0 };
  var blueStreak = { count: 0, lastAt: 0 };

  var particles = [];
  function spawnBurst(x, y, color, count, isConfetti) {
    for (var i = 0; i < count; i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = isConfetti ? (2 + Math.random() * 5.5) : (1.2 + Math.random() * 3.8);
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (isConfetti ? 2.5 : 1.2),
        size: isConfetti ? (5 + Math.random() * 5) : (2.5 + Math.random() * 3.5),
        color: color,
        alpha: 1,
        life: isConfetti ? (95 + Math.random() * 45) : (26 + Math.random() * 18),
        isConfetti: !!isConfetti,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25
      });
    }
  }

  function bumpGifterStreak(userKey) {
    var now = Date.now();
    var prev = gifterStreaks[userKey];
    if (prev && now - prev.lastAt <= 10000) {
      prev.count += 1;
      prev.lastAt = now;
    } else {
      prev = { count: 1, lastAt: now };
      gifterStreaks[userKey] = prev;
    }
    var bonusMult = 1;
    if (prev.count >= 4) bonusMult = 1.25;
    else if (prev.count >= 2) bonusMult = 1.1;
    return { count: prev.count, bonusMult: bonusMult };
  }

  function pushFeedItem(text, team) {
    activityFeed.unshift({
      text: text,
      team: team,
      at: Date.now()
    });
    if (activityFeed.length > 3) {
      activityFeed.length = 3;
    }
    pushLiveEvent(text, team);
  }

  function getRemainingSec() {
    if (roundLocked) return 0;
    return Math.max(0, (roundEndAt - Date.now()) / 1000);
  }

  function isGoldenMinute() {
    var rem = getRemainingSec();
    return !roundLocked && rem > 0 && rem <= 30;
  }

  function getUnderdogMultiplier(team) {
    var rCnt = getTeamCount('red');
    var bCnt = getTeamCount('blue');
    if (team === 'red' && bCnt - rCnt >= 2) return 1.15;
    if (team === 'blue' && rCnt - bCnt >= 2) return 1.15;
    return 1;
  }

  function computePullMultiplier(team, rawDelta, extraMult) {
    var comboMult = 1;
    var st = team === 'red' ? redStreak : blueStreak;
    if (st.count >= 8) comboMult = 1.5;
    else if (st.count >= 4) comboMult = 1.25;

    var goldenMult = isGoldenMinute() ? 2 : 1;

    var comebackMult = 1;
    if (team === 'red' && ropePos >= 65) comebackMult = 1.25;
    else if (team === 'red' && ropePos >= 40) comebackMult = 1.12;
    else if (team === 'blue' && ropePos <= -65) comebackMult = 1.25;
    else if (team === 'blue' && ropePos <= -40) comebackMult = 1.12;

    var resistanceMult = Math.abs(ropePos) > 80 ? 0.9 : 1;
    var gifterMult = extraMult || 1;
    var underdogMult = getUnderdogMultiplier(team);

    return Number((rawDelta * comboMult * goldenMult * comebackMult * resistanceMult * gifterMult * underdogMult).toFixed(1));
  }

  function bumpStreak(team) {
    var now = Date.now();
    var st = team === 'red' ? redStreak : blueStreak;
    if (now - st.lastAt <= 8000) st.count += 1;
    else st.count = 1;
    st.lastAt = now;
    return st.count;
  }

  var participants = [];
  var nextAutoTeam = 'red';

  function isDuplicateEvent(sig) {
    var now = Date.now();
    if (recentEvents[sig] && now - recentEvents[sig] < 350) {
      return true;
    }
    recentEvents[sig] = now;
    return false;
  }

  function findParticipant(key) {
    for (var i = 0; i < participants.length; i++) {
      if (participants[i].userId === key) return participants[i];
    }
    return null;
  }

  function getTeamCount(team) {
    var c = 0;
    for (var i = 0; i < participants.length; i++) {
      if (participants[i].team === team) c++;
    }
    return c;
  }

  function getTeamTotalPoints(team) {
    var sum = 0;
    for (var i = 0; i < participants.length; i++) {
      if (participants[i].team === team) sum += Number(participants[i].points || 0);
    }
    return Number(sum.toFixed(1));
  }

  function getTopThreePlayers() {
    var copy = participants.slice();
    copy.sort(function (a, b) {
      return (b.points || 0) - (a.points || 0);
    });
    return copy.slice(0, 3);
  }

  function checkRoundEnd() {
    if (roundLocked) return;
    ropePos = Math.max(-100, Math.min(100, ropePos));
    if (ropePos <= -100) finishRound('red');
    else if (ropePos >= 100) finishRound('blue');
  }

  function getTeamRoster(team) {
    var arr = [];
    for (var i = 0; i < participants.length; i++) {
      if (participants[i].team === team) arr.push(participants[i]);
    }
    arr.sort(function (a, b) {
      return b.points !== a.points ? b.points - a.points : b.lastSeen - a.lastSeen;
    });
    return arr.slice(0, MAX_VISIBLE_PER_TEAM);
  }

  function getTopPlayer(team) {
    var arr = [];
    for (var i = 0; i < participants.length; i++) {
      if (participants[i].team === team) arr.push(participants[i]);
    }
    arr.sort(function (a, b) { return b.points - a.points; });
    return arr.length && arr[0].points > 0 ? arr[0] : null;
  }

  function finishRound(forcedWinner) {
    if (roundLocked) return;
    roundLocked = true;
    var th = getTheme();
    var winnerTeam = forcedWinner || (ropePos < 0 ? 'red' : ropePos > 0 ? 'blue' : 'draw');
    if (winnerTeam === 'red') {
      ropePos = -100;
      redWins++;
      redStreakWins++;
      blueStreakWins = 0;
    } else if (winnerTeam === 'blue') {
      ropePos = 100;
      blueWins++;
      blueStreakWins++;
      redStreakWins = 0;
    } else {
      redStreakWins = 0;
      blueStreakWins = 0;
    }
    saveSettings();

    screenShake = 14;
    playWinSound();
    var confColors = winnerTeam === 'red'
      ? [th.leftPrimary, th.leftLight, '#fbbf24', '#ffffff']
      : winnerTeam === 'blue'
      ? [th.rightPrimary, th.rightLight, '#fbbf24', '#ffffff']
      : ['#fbbf24', '#38bdf8', th.leftLight, th.rightLight];
    for (var c = 0; c < confColors.length; c++) {
      spawnBurst(width * 0.5, height * 0.35, confColors[c], 24, true);
    }

    var redPts = getTeamTotalPoints('red');
    var bluePts = getTeamTotalPoints('blue');
    var top3 = getTopThreePlayers();
    var mvp = top3.length > 0 && top3[0].points > 0 ? top3[0] : null;
    var champ = getSessionChampion();

    var nowMs = Date.now();
    postRoundEndsAt = nowMs + POST_ROUND_COUNTDOWN_SEC * 1000;
    lastTickSecond = -1;
    roundSummary = {
      winnerTeam: winnerTeam,
      title:
        winnerTeam === 'red'
          ? '🏆 ' + th.leftName.toUpperCase() + ' TAKIM KAZANDI!'
          : winnerTeam === 'blue'
          ? '🏆 ' + th.rightName.toUpperCase() + ' TAKIM KAZANDI!'
          : '🤝 BERABERE!',
      color:
        winnerTeam === 'red'
          ? th.leftLight
          : winnerTeam === 'blue'
          ? th.rightLight
          : '#fbbf24',
      pointsLine: 'Toplam Çekiş — ' + th.leftName + ': ' + redPts + ' | ' + th.rightName + ': ' + bluePts,
      mvpLine: mvp ? ('🌟 MVP: ' + mvp.nickname + ' (' + mvp.points + ')') : '🌟 MVP: —',
      champLine: champ ? ('👑 Yayın Lideri: ' + champ.nickname + ' (' + champ.points + ')') : '👑 Yayın Lideri: —',
      top3: top3,
      endsAt: postRoundEndsAt
    };
    pushLiveEvent(roundSummary.title, winnerTeam === 'red' || winnerTeam === 'blue' ? winnerTeam : '');
    pushEventLog('Raund bitti: ' + roundSummary.title);
  }

  function resetRound() {
    ropePos = 0;
    visualPos = 0;
    redEffort = 0;
    blueEffort = 0;
    screenShake = 0;
    roundLocked = false;
    roundSummary = null;
    lastGiftAlert = null;
    midEventBanner = null;
    midEventTriggered = false;
    postRoundEndsAt = 0;
    goldenSoundPlayed = false;
    lastTickSecond = -1;
    recentEvents = {};
    activityFeed = [];
    liveFeedItems = [];
    renderLiveEventsBox();
    gifterStreaks = {};
    likeCounters = { red: 0, blue: 0 };
    saviors = {};
    mysteryBox = null;
    nextMysteryBoxAt = Date.now() + 45000;
    giftGoalCurrent = 0;
    floatingTexts = [];
    characterBubbles = {};
    lastMover = null;
    redStreak = { count: 0, lastAt: 0 };
    blueStreak = { count: 0, lastAt: 0 };
    roundEndAt = Date.now() + roundDurationSec * 1000;
    for (var i = 0; i < participants.length; i++) {
      participants[i].points = 0;
    }
    if (statusBadge) {
      statusBadge.textContent = 'Yeni raund başladı (' + formatClock(roundDurationSec) + ')';
    }
    pushEventLog('Yeni raund başladı.');
  }

  function handleLikeSupport(payload) {
    if (roundLocked || !payload) return;
    var th = getTheme();
    var team = (payload.team === 'red' || payload.team === 'blue') ? payload.team : 'red';
    var count = Math.max(1, Number(payload.count) || 1);
    likeCounters[team] = (likeCounters[team] || 0) + count;
    var triggers = Math.floor(likeCounters[team] / 10);
    if (triggers <= 0) return;
    likeCounters[team] = likeCounters[team] % 10;

    var delta = Number((triggers * 0.5).toFixed(1));
    var playableHalfWidth = Math.max(55, width * 0.24);
    var knotX = width * 0.5 + (ropePos / 100) * playableHalfWidth;
    var groundY = Math.min(height * 0.54, height - 185);

    if (team === 'red') {
      ropePos = Math.max(-100, ropePos - delta);
      redEffort = Math.min(1, redEffort + 0.25);
    } else {
      ropePos = Math.min(100, ropePos + delta);
      blueEffort = Math.min(1, blueEffort + 0.25);
    }

    playTone(team === 'red' ? 350 : 420, team === 'red' ? 540 : 640, 0.08, 'sine', 0.06, 0);
    spawnFloatingText(knotX, groundY - 62, '❤️ +' + delta + '%', team === 'red' ? th.leftLight : th.rightLight);
    pushFeedItem('❤️ ' + (team === 'red' ? th.leftName : th.rightName) + ' beğeni +' + delta + '%', team);
    checkRoundEnd();
  }

  function handleTeamJoin(userId, nickname, teamOrText) {
    if (roundLocked) return;
    var resolvedTeam = (teamOrText === 'red' || teamOrText === 'blue') ? teamOrText : resolveCommandToTeam(teamOrText);
    if (resolvedTeam !== 'red' && resolvedTeam !== 'blue') return;

    var th = getTheme();
    var isFirstBlood = participants.length === 0;
    var name = (nickname || '').trim() || ('Oyuncu_' + (participants.length + 1));
    var key = String(userId || name.toLowerCase());
    if (isDuplicateEvent('join:' + key + ':' + resolvedTeam)) return;

    var p = findParticipant(key);
    var assignedTeam = resolvedTeam;
    if (!p) {
      p = { userId: key, nickname: name, team: assignedTeam, points: 0, lastSeen: Date.now() };
      participants.push(p);
    } else {
      assignedTeam = p.team || resolvedTeam;
      p.nickname = name;
      p.lastSeen = Date.now();
    }

    var streakCount = bumpStreak(assignedTeam);
    var delta = computePullMultiplier(assignedTeam, TEAM_JOIN_PULL_PCT, 1);

    p.points = Number((p.points + delta).toFixed(1));
    addSessionPoints(key, name, assignedTeam, delta);
    lastMover = { userId: key, team: assignedTeam, until: Date.now() + 2600 };
    playJoinSound(assignedTeam === 'red', streakCount);
    pushFeedItem((isFirstBlood ? '⚡ ' : '') + name + ' +' + delta + '%', assignedTeam);
    pushEventLog(name + ' (' + (assignedTeam === 'red' ? th.leftName : th.rightName) + ') +' + delta + '%');

    var playableHalfWidth = Math.max(55, width * 0.24);
    var knotX = width * 0.5 + (ropePos / 100) * playableHalfWidth;
    var groundY = Math.min(height * 0.54, height - 185);
    spawnBurst(knotX, groundY - 42, assignedTeam === 'red' ? th.leftPrimary : th.rightPrimary, 8, false);
    spawnFloatingText(knotX, groundY - 66, '+' + delta + '%', assignedTeam === 'red' ? th.leftLight : th.rightLight);
    triggerCharacterBubble((assignedTeam === 'red' ? 'red_' : 'blue_') + '0');

    if (assignedTeam === 'red') {
      redEffort = Math.min(1, redEffort + 0.45);
      ropePos = Math.max(-100, ropePos - delta);
    } else {
      blueEffort = Math.min(1, blueEffort + 0.45);
      ropePos = Math.min(100, ropePos + delta);
    }

    consumeMysteryBoxIfActive(assignedTeam, name, knotX, groundY);

    if (Math.abs(ropePos) >= 90) {
      screenShake = Math.max(screenShake, 12);
      spawnBurst(knotX, groundY - 42, '#fbbf24', 18, false);
    }

    if (statusBadge) {
      statusBadge.textContent =
        (isFirstBlood ? '⚡ İLK KAN! ' : '') +
        name + ' (' + (assignedTeam === 'red' ? th.leftName : th.rightName) + ') → %' + delta + ' çekti';
    }
    saveSettings();
    checkRoundEnd();
  }

  function normalizeGiftKey(giftName) {
    var raw = String(giftName || '').trim();
    var lower = raw.toLowerCase();
    if (GIFT_TABLE.hasOwnProperty(raw)) return raw;
    if (GIFT_ALIASES.hasOwnProperty(lower)) return GIFT_ALIASES[lower];
    var keys = Object.keys(GIFT_TABLE);
    for (var i = 0; i < keys.length; i++) {
      if (keys[i].toLowerCase() === lower) return keys[i];
    }
    return raw || 'Gül';
  }

  function resolveGiftPullPower(giftName, fallbackPower) {
    var canonical = normalizeGiftKey(giftName);
    if (GIFT_TABLE.hasOwnProperty(canonical)) return GIFT_TABLE[canonical];
    var n = Number(fallbackPower);
    return isFinite(n) && n > 0 ? n : 10;
  }

  function renderGiftDropdown(selectedKey) {
    var sel = document.getElementById('giftSelect');
    var valInput = document.getElementById('giftValueInput');
    if (!sel) return;
    var keys = Object.keys(GIFT_TABLE);
    if (!keys.length) {
      GIFT_TABLE['Gül'] = 3;
      keys = ['Gül'];
    }
    var current = (selectedKey && GIFT_TABLE.hasOwnProperty(selectedKey)) ? selectedKey : (GIFT_TABLE.hasOwnProperty(sel.value) ? sel.value : keys[0]);
    sel.innerHTML = '';
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var opt = document.createElement('option');
      opt.value = k;
      opt.textContent = k + ' (%' + GIFT_TABLE[k] + ')';
      if (k === current) opt.selected = true;
      sel.appendChild(opt);
    }
    if (valInput) {
      var activeKey = sel.value || keys[0];
      valInput.value = GIFT_TABLE[activeKey] || 3;
    }
  }
  renderGiftDropdown('Gül');

  var giftSelectEl = document.getElementById('giftSelect');
  if (giftSelectEl) {
    giftSelectEl.onchange = function () {
      var valInput = document.getElementById('giftValueInput');
      if (valInput && GIFT_TABLE.hasOwnProperty(giftSelectEl.value)) {
        valInput.value = GIFT_TABLE[giftSelectEl.value];
      }
    };
  }

  var saveGiftValBtn = document.getElementById('saveGiftValBtn');
  if (saveGiftValBtn) {
    saveGiftValBtn.onclick = function () {
      var sel = document.getElementById('giftSelect');
      var valInput = document.getElementById('giftValueInput');
      if (!sel || !valInput) return;
      var gKey = sel.value;
      var newVal = parseFloat(valInput.value);
      if (!isNaN(newVal) && newVal > 0 && gKey) {
        GIFT_TABLE[gKey] = Math.min(100, newVal);
        renderGiftDropdown(gKey);
        saveSettings();
        if (statusBadge) statusBadge.textContent = gKey + ' çekiş gücü %' + GIFT_TABLE[gKey] + ' yapıldı';
      }
    };
  }

  var deleteGiftBtn = document.getElementById('deleteGiftBtn');
  if (deleteGiftBtn) {
    deleteGiftBtn.onclick = function () {
      var sel = document.getElementById('giftSelect');
      if (!sel || !sel.value) return;
      var gKey = sel.value;
      if (Object.keys(GIFT_TABLE).length <= 1) {
        if (statusBadge) statusBadge.textContent = 'En az 1 hediye kalmalı';
        return;
      }
      delete GIFT_TABLE[gKey];
      renderGiftDropdown();
      saveSettings();
      if (statusBadge) statusBadge.textContent = gKey + ' silindi';
      pushEventLog('Hediye silindi: ' + gKey);
    };
  }

  var addGiftBtn = document.getElementById('addGiftBtn');
  if (addGiftBtn) {
    addGiftBtn.onclick = function () {
      var nameEl = document.getElementById('newGiftNameInput');
      var powEl = document.getElementById('newGiftPowerInput');
      var gName = nameEl ? nameEl.value.trim() : '';
      var gPow = powEl ? parseFloat(powEl.value) : NaN;
      if (!gName || isNaN(gPow) || gPow <= 0) return;
      GIFT_TABLE[gName] = Math.min(100, gPow);
      renderGiftDropdown(gName);
      saveSettings();
      if (nameEl) nameEl.value = '';
      if (powEl) powEl.value = '';
      if (statusBadge) statusBadge.textContent = gName + ' (%' + GIFT_TABLE[gName] + ') eklendi';
      pushEventLog('Yeni hediye eklendi: ' + gName + ' (%' + GIFT_TABLE[gName] + ')');
    };
  }

  function handleGiftPull(payload) {
    if (roundLocked || !payload) return;
    var th = getTheme();
    var name = (payload.nickname || '').trim() || (payload.team === 'blue' ? th.rightName + 'Cekici' : th.leftName + 'Cekici');
    var key = String(payload.userId || name.toLowerCase());
    var giftName = normalizeGiftKey(payload.giftName || 'Gül');
    var count = Math.max(1, Number(payload.count) || 1);
    if (isDuplicateEvent('gift:' + key + ':' + giftName + ':' + count)) return;

    giftGoalCurrent += count;
    if (giftGoalCurrent >= giftGoalTarget) {
      giftGoalCurrent = giftGoalCurrent % giftGoalTarget;
      playGoldenAlertSound();
      spawnBurst(width * 0.5, height * 0.3, '#fbbf24', 26, true);
      spawnFloatingText(width * 0.5, height * 0.25, '🎯 HEDEF TAMAMLANDI!', '#fbbf24');
      pushLiveEvent('🎯 Hediye hedefi tamamlandı (' + giftGoalTarget + ')!', '');
      pushEventLog('🎯 Hediye hedefi tamamlandı (' + giftGoalTarget + ')!');
    }

    var p = findParticipant(key);
    var activeTeam = (payload.team === 'red' || payload.team === 'blue') ? payload.team : null;
    var transferred = false;

    if (p && (p.team === 'red' || p.team === 'blue')) {
      if (giftName === 'Taç' || giftName === 'Aslan') {
        activeTeam = p.team === 'red' ? 'blue' : 'red';
        p.team = activeTeam;
        transferred = true;
      } else {
        activeTeam = p.team;
      }
    } else if (!activeTeam) {
      activeTeam = nextAutoTeam;
      nextAutoTeam = nextAutoTeam === 'red' ? 'blue' : 'red';
    }

    if (!p) {
      p = { userId: key, nickname: name, team: activeTeam, points: 0, lastSeen: Date.now() };
      participants.push(p);
    } else {
      p.nickname = name;
      p.lastSeen = Date.now();
    }

    var prevRopeBeforePull = ropePos;
    bumpStreak(activeTeam);
    var gStreak = bumpGifterStreak(key);
    var baseGiftPower = resolveGiftPullPower(giftName, payload.pullPower || payload.power);
    var rawPull = baseGiftPower * count * giftMultiplier;
    var pullAmount = computePullMultiplier(activeTeam, rawPull, gStreak.bonusMult);
    var earnedPoints = pullAmount;

    p.points = Number((p.points + earnedPoints).toFixed(1));
    addSessionPoints(key, name, activeTeam, earnedPoints);
    lastMover = { userId: key, team: activeTeam, until: Date.now() + 2800 };
    screenShake = Math.max(screenShake, Math.min(20, 5 + pullAmount * 0.16));
    playGiftSound(activeTeam === 'red', pullAmount);

    var streakTag = gStreak.count >= 2 ? ' [x' + gStreak.count + ' Seri]' : '';
    var transferTag = transferred ? ' [🔄 Transfer]' : '';
    pushFeedItem(name + ' (' + giftName + ')' + transferTag + streakTag + ' +' + pullAmount + '%', activeTeam);
    pushEventLog(name + ' [' + giftName + ' x' + count + ']' + transferTag + streakTag + ' → %' + pullAmount);

    var playableHalfWidth = Math.max(55, width * 0.24);
    var knotX = width * 0.5 + (ropePos / 100) * playableHalfWidth;
    var groundY = Math.min(height * 0.54, height - 185);
    var pCount = pullAmount >= 35 ? 32 : 20;
    spawnBurst(knotX, groundY - 42, activeTeam === 'red' ? th.leftPrimary : th.rightPrimary, pCount, false);
    spawnFloatingText(knotX, groundY - 72, '+' + pullAmount + '%', '#fde047');
    triggerCharacterBubble((activeTeam === 'red' ? 'red_' : 'blue_') + '0', transferred ? 'Taraf değiştirdim!' : 'Daha güçlü çekin!');

    if (activeTeam === 'red') {
      redEffort = Math.min(1, redEffort + Math.min(1, 0.45 + pullAmount / 60));
      ropePos = Math.max(-100, ropePos - pullAmount);
      if (prevRopeBeforePull >= 85 && pullAmount >= 20) {
        saviors[key] = true;
        spawnFloatingText(knotX, groundY - 94, '🛡️ KURTARICI!', '#38bdf8');
      }
    } else {
      blueEffort = Math.min(1, blueEffort + Math.min(1, 0.45 + pullAmount / 60));
      ropePos = Math.min(100, ropePos + pullAmount);
      if (prevRopeBeforePull <= -85 && pullAmount >= 20) {
        saviors[key] = true;
        spawnFloatingText(knotX, groundY - 94, '🛡️ KURTARICI!', '#38bdf8');
      }
    }

    consumeMysteryBoxIfActive(activeTeam, name, knotX, groundY);

    if (Math.abs(ropePos) >= 90) {
      screenShake = Math.max(screenShake, 15);
      spawnBurst(knotX, groundY - 42, '#fbbf24', 22, false);
    }

    lastGiftAlert = {
      nickname: p.nickname,
      team: activeTeam,
      giftName: giftName,
      count: count,
      earnedPoints: earnedPoints,
      pullAmount: pullAmount,
      until: Date.now() + 3200
    };

    if (statusBadge) {
      statusBadge.textContent =
        (activeTeam === 'red' ? th.leftName : th.rightName) +
        ': ' + p.nickname + ' (' + giftName + ' x' + count + ')' + transferTag + streakTag + ' → %' + pullAmount + ' çekti';
    }
    saveSettings();
    checkRoundEnd();
  }

  function getSelectedGiftInfo() {
    var sel = document.getElementById('giftSelect');
    var giftName = sel ? sel.value : 'Gül';
    var power = resolveGiftPullPower(giftName, 3);
    return { giftName: giftName, power: power };
  }

  var applyThemeBtn = document.getElementById('applyThemeBtn');
  if (applyThemeBtn) {
    applyThemeBtn.onclick = function () {
      var tSel = document.getElementById('themeSelect');
      if (tSel && THEMES[tSel.value]) {
        activeThemeKey = tSel.value;
        saveSettings();
        if (statusBadge) statusBadge.textContent = 'Tema: ' + getTheme().leftName + ' vs ' + getTheme().rightName;
      }
    };
  }

  var applyTeamNamesBtn = document.getElementById('applyTeamNamesBtn');
  if (applyTeamNamesBtn) {
    applyTeamNamesBtn.onclick = function () {
      var lInp = document.getElementById('customLeftNameInput');
      var rInp = document.getElementById('customRightNameInput');
      customLeftName = lInp ? lInp.value.trim().slice(0, 14) : '';
      customRightName = rInp ? rInp.value.trim().slice(0, 14) : '';
      saveSettings();
      if (statusBadge) statusBadge.textContent = 'Takımlar: ' + getTheme().leftName + ' vs ' + getTheme().rightName;
      pushEventLog('Takım isimleri güncellendi.');
    };
  }

  var applyGoalBtn = document.getElementById('applyGoalBtn');
  if (applyGoalBtn) {
    applyGoalBtn.onclick = function () {
      var gInp = document.getElementById('giftGoalInput');
      var n = gInp ? parseInt(gInp.value, 10) : 25;
      if (!isNaN(n) && n >= 5) {
        giftGoalTarget = Math.min(500, n);
        giftGoalCurrent = 0;
        saveSettings();
        if (statusBadge) statusBadge.textContent = 'Hediye hedefi: ' + giftGoalTarget;
        pushEventLog('Hediye hedefi ' + giftGoalTarget + ' olarak ayarlandı.');
      }
    };
  }

  var applyDurationBtn = document.getElementById('applyDurationBtn');
  if (applyDurationBtn) {
    applyDurationBtn.onclick = function () {
      var dSel = document.getElementById('roundDurationSelect');
      var sec = dSel ? parseInt(dSel.value, 10) : 180;
      if (!isNaN(sec) && sec >= 30) {
        roundDurationSec = sec;
        saveSettings();
        resetRound();
      }
    };
  }

  var add30SecBtn = document.getElementById('add30SecBtn');
  if (add30SecBtn) {
    add30SecBtn.onclick = function () {
      if (roundLocked) return;
      roundEndAt += 30000;
      if (statusBadge) statusBadge.textContent = '+30 sn süre eklendi';
      pushEventLog('Raund süresine +30 sn eklendi.');
    };
  }

  var endRoundNowBtn = document.getElementById('endRoundNowBtn');
  if (endRoundNowBtn) {
    endRoundNowBtn.onclick = function () {
      if (!roundLocked) finishRound(null);
    };
  }

  var applyMultBtn = document.getElementById('applyMultBtn');
  if (applyMultBtn) {
    applyMultBtn.onclick = function () {
      var mInput = document.getElementById('multiplierInput');
      var v = mInput ? parseFloat(mInput.value) : NaN;
      if (!isNaN(v) && v > 0) {
        giftMultiplier = Math.min(20, Math.max(0.1, v));
        saveSettings();
        if (statusBadge) statusBadge.textContent = 'Katsayı ' + giftMultiplier + 'x yapıldı';
      }
    };
  }

  var resetRoundBtn = document.getElementById('resetRoundBtn');
  if (resetRoundBtn) {
    resetRoundBtn.onclick = function () {
      resetRound();
    };
  }

  var resetStatsBtn = document.getElementById('resetStatsBtn');
  if (resetStatsBtn) {
    resetStatsBtn.onclick = function () {
      redWins = 0;
      blueWins = 0;
      redStreakWins = 0;
      blueStreakWins = 0;
      sessionTotals = {};
      eventLogs = [];
      liveFeedItems = [];
      renderLiveEventsBox();
      if (eventLogBox) eventLogBox.innerHTML = 'İstatistikler sıfırlandı.';
      saveSettings();
      if (statusBadge) statusBadge.textContent = 'Tüm galibiyet ve yayın istatistikleri sıfırlandı';
    };
  }

  var exportCfgBtn = document.getElementById('exportCfgBtn');
  if (exportCfgBtn) {
    exportCfgBtn.onclick = function () {
      var txt = JSON.stringify(buildConfigSnapshot());
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).catch(function () {});
      }
      prompt('Ayar JSON metni (kopyalayabilirsin):', txt);
    };
  }

  var importCfgBtn = document.getElementById('importCfgBtn');
  if (importCfgBtn) {
    importCfgBtn.onclick = function () {
      var raw = prompt('Ayar JSON metnini yapıştır:');
      if (!raw) return;
      try {
        applyConfigObject(JSON.parse(raw));
        saveSettings();
        if (statusBadge) statusBadge.textContent = 'Ayarlar içe aktarıldı';
        pushEventLog('Ayarlar JSON ile içe aktarıldı.');
      } catch (e) {
        if (statusBadge) statusBadge.textContent = 'Geçersiz JSON formatı';
      }
    };
  }

  var resetDefaultsBtn = document.getElementById('resetDefaultsBtn');
  if (resetDefaultsBtn) {
    resetDefaultsBtn.onclick = function () {
      GIFT_TABLE = {};
      var dKeys = Object.keys(DEFAULT_GIFTS);
      for (var i = 0; i < dKeys.length; i++) {
        GIFT_TABLE[dKeys[i]] = DEFAULT_GIFTS[dKeys[i]];
      }
      giftMultiplier = 1;
      roundDurationSec = 180;
      giftGoalTarget = 25;
      giftGoalCurrent = 0;
      activeThemeKey = 'red_blue';
      customLeftName = '';
      customRightName = '';
      redWins = 0;
      blueWins = 0;
      redStreakWins = 0;
      blueStreakWins = 0;
      sessionTotals = {};
      soundProfile = 'classic';
      volumeScale = 1;
      cleanMode = false;
      document.body.classList.remove('clean-mode');
      var mInp = document.getElementById('multiplierInput');
      if (mInp) mInp.value = 1;
      var dSel = document.getElementById('roundDurationSelect');
      if (dSel) dSel.value = '180';
      var gInp = document.getElementById('giftGoalInput');
      if (gInp) gInp.value = '25';
      var tSel = document.getElementById('themeSelect');
      if (tSel) tSel.value = 'red_blue';
      var lInp = document.getElementById('customLeftNameInput');
      if (lInp) lInp.value = '';
      var rInp = document.getElementById('customRightNameInput');
      if (rInp) rInp.value = '';
      var spSel = document.getElementById('soundProfileSelect');
      if (spSel) spSel.value = 'classic';
      var vSl = document.getElementById('volumeSlider');
      var vLb = document.getElementById('volumeLabel');
      if (vSl) vSl.value = '100';
      if (vLb) vLb.textContent = 'Ses Şiddeti: %100';
      renderGiftDropdown('Gül');
      saveSettings();
      if (statusBadge) statusBadge.textContent = 'Varsayılan ayarlara dönüldü';
    };
  }

  var sendCmdBtn = document.getElementById('sendCmdBtn');
  if (sendCmdBtn) {
    sendCmdBtn.onclick = function () {
      var sInput = document.getElementById('simNameInput');
      var cInput = document.getElementById('simCmdInput');
      var rawName = sInput ? sInput.value.trim() : '';
      var rawCmd = cInput ? cInput.value.trim() : 'sol';
      var name = rawName || ('Komut_' + (participants.length + 1));
      handleTeamJoin('sim_' + name.toLowerCase(), name, rawCmd);
    };
  }

  var joinRedBtn = document.getElementById('joinRedBtn');
  if (joinRedBtn) {
    joinRedBtn.onclick = function () {
      var sInput = document.getElementById('simNameInput');
      var raw = sInput ? sInput.value.trim() : '';
      var name = raw || (getTheme().leftName + '_' + (participants.length + 1));
      handleTeamJoin('sim_' + name.toLowerCase(), name, 'red');
    };
  }

  var joinBlueBtn = document.getElementById('joinBlueBtn');
  if (joinBlueBtn) {
    joinBlueBtn.onclick = function () {
      var sInput = document.getElementById('simNameInput');
      var raw = sInput ? sInput.value.trim() : '';
      var name = raw || (getTheme().rightName + '_' + (participants.length + 1));
      handleTeamJoin('sim_' + name.toLowerCase(), name, 'blue');
    };
  }

  var pullRedBtn = document.getElementById('pullRedBtn');
  if (pullRedBtn) {
    pullRedBtn.onclick = function () {
      var sInput = document.getElementById('simNameInput');
      var raw = sInput ? sInput.value.trim() : '';
      var name = raw || (getTheme().leftName + 'Cekici');
      var info = getSelectedGiftInfo();
      handleGiftPull({ userId: 'sim_' + name.toLowerCase(), nickname: name, team: 'red', giftName: info.giftName, count: 1, pullPower: info.power });
    };
  }

  var pullBlueBtn = document.getElementById('pullBlueBtn');
  if (pullBlueBtn) {
    pullBlueBtn.onclick = function () {
      var sInput = document.getElementById('simNameInput');
      var raw = sInput ? sInput.value.trim() : '';
      var name = raw || (getTheme().rightName + 'Cekici');
      var info = getSelectedGiftInfo();
      handleGiftPull({ userId: 'sim_' + name.toLowerCase(), nickname: name, team: 'blue', giftName: info.giftName, count: 1, pullPower: info.power });
    };
  }

  var likeRedBtn = document.getElementById('likeRedBtn');
  if (likeRedBtn) {
    likeRedBtn.onclick = function () { handleLikeSupport({ team: 'red', count: 10 }); };
  }

  var likeBlueBtn = document.getElementById('likeBlueBtn');
  if (likeBlueBtn) {
    likeBlueBtn.onclick = function () { handleLikeSupport({ team: 'blue', count: 10 }); };
  }

  function formatClock(sec) {
    var s = Math.max(0, Math.ceil(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function updateAndDrawParticles() {
    for (var i = particles.length - 1; i >= 0; i--) {
      var pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += pt.isConfetti ? 0.12 : 0.08;
      pt.rot += pt.vRot;
      pt.life -= 1;
      pt.alpha = Math.max(0, pt.life / (pt.isConfetti ? 110 : 35));

      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = pt.alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.fillStyle = pt.color;
      if (pt.isConfetti) {
        ctx.fillRect(-pt.size * 0.5, -pt.size * 0.3, pt.size, pt.size * 0.6);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawCenterProgressBar(barY) {
    var th = getTheme();
    var barW = Math.min(width - 40, 310);
    var barH = 12;
    var barX = (width - barW) * 0.5;
    var clamped = Math.max(-100, Math.min(100, visualPos));
    var centerX = barX + barW * 0.5;
    var fillW = (Math.abs(clamped) / 100) * (barW * 0.5);

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.2;
    drawBox(barX, barY, barW, barH, 6);
    ctx.fill();
    ctx.stroke();

    if (clamped < 0) {
      ctx.fillStyle = th.leftPrimary;
      drawBox(centerX - fillW, barY + 1, fillW, barH - 2, 5);
      ctx.fill();
    } else if (clamped > 0) {
      ctx.fillStyle = th.rightPrimary;
      drawBox(centerX, barY + 1, fillW, barH - 2, 5);
      ctx.fill();
    }

    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(centerX - 1.5, barY - 2, 3, barH + 4);
    ctx.restore();
  }

  function drawGiftLegendBar(barY) {
    var keys = Object.keys(GIFT_TABLE);
    if (!keys.length) return;

    var barW = Math.min(width - 20, 356);
    var barH = 60;
    var barX = (width - barW) * 0.5;
    var goldenMult = isGoldenMinute() ? 2 : 1;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
    ctx.strokeStyle = goldenMult > 1 ? '#f59e0b' : '#fbbf24';
    ctx.lineWidth = 1.5;
    drawBox(barX, barY, barW, barH, 10);
    ctx.fill();
    ctx.stroke();

    var items = [];
    for (var i = 0; i < keys.length; i++) {
      var effPct = Number((GIFT_TABLE[keys[i]] * giftMultiplier * goldenMult).toFixed(1));
      items.push(keys[i] + ' %' + effPct);
    }

    ctx.textAlign = 'center';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(
      (goldenMult > 1 ? '🔥 ALTIN DAKİKA (2x) • ' : '') + 'HEDİYE GÜÇLERİ (Yazı: %' + (1 * goldenMult) + ')',
      width * 0.5,
      barY + 13
    );

    ctx.font = '700 10.5px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(items.slice(0, 4).join(' • '), width * 0.5, barY + 27);
    if (items.length > 4) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(items.slice(4).join(' • '), width * 0.5, barY + 40);
    }

    var ratio = Math.min(1, giftGoalCurrent / Math.max(1, giftGoalTarget));
    var gBarW = barW - 28;
    var gBarX = barX + 14;
    var gBarY = barY + 46;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
    drawBox(gBarX, gBarY, gBarW, 9, 4.5);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    drawBox(gBarX, gBarY, gBarW * ratio, 9, 4.5);
    ctx.fill();
    ctx.font = '800 8.5px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('🎯 Hediye Hedefi: ' + giftGoalCurrent + ' / ' + giftGoalTarget, width * 0.5, gBarY + 8);

    ctx.restore();
  }

  function drawDangerBorders(posVal, timeSec, alertY) {
    var th = getTheme();
    var absPos = Math.abs(posVal);
    if (absPos < 70) return;

    var isExtreme = absPos >= 85;
    var pulse = 0.55 + Math.sin(timeSec * (isExtreme ? 14 : 8)) * 0.35;
    var alpha = (isExtreme ? 0.42 : 0.24) * pulse;
    var glowW = Math.min(46, width * (isExtreme ? 0.11 : 0.07));
    var isRedSide = posVal < 0;

    ctx.save();
    if (isRedSide) {
      var gLeft = ctx.createLinearGradient(0, 0, glowW, 0);
      gLeft.addColorStop(0, 'rgba(' + th.leftRgb + ', ' + alpha.toFixed(3) + ')');
      gLeft.addColorStop(1, 'rgba(' + th.leftRgb + ', 0)');
      ctx.fillStyle = gLeft;
      ctx.fillRect(0, 0, glowW, height);
    } else {
      var gRight = ctx.createLinearGradient(width, 0, width - glowW, 0);
      gRight.addColorStop(0, 'rgba(' + th.rightRgb + ', ' + alpha.toFixed(3) + ')');
      gRight.addColorStop(1, 'rgba(' + th.rightRgb + ', 0)');
      ctx.fillStyle = gRight;
      ctx.fillRect(width - glowW, 0, glowW, height);
    }

    ctx.textAlign = 'center';
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.fillStyle = isRedSide ? th.leftLight : th.rightLight;
    ctx.fillText(
      (isExtreme ? '⚠️ KRİTİK SINIR (%' : '⚡ TEHLİKE BÖLGESİ (%') + Math.round(absPos) + ')',
      width * 0.5,
      alertY
    );
    ctx.restore();
  }

  function drawBraidedRope(startX, endX, ropeY, knotX, tension, timeSec) {
    var th = getTheme();
    var absPos = Math.abs(visualPos);
    var sag = Math.max(1, 7 - tension * 5.5);
    var vibe = absPos >= 70 ? Math.sin(timeSec * 38) * (absPos >= 85 ? 2.6 : 1.3) : 0;
    var midX = (startX + endX) * 0.5;

    ctx.save();
    ctx.strokeStyle = absPos >= 85 ? '#fbbf24' : '#d6b27c';
    ctx.lineWidth = absPos >= 85 ? 11 : 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, ropeY + vibe);
    ctx.quadraticCurveTo(midX, ropeY + sag + vibe, endX, ropeY + vibe);
    ctx.stroke();

    var knotY = ropeY + sag * 0.35 + vibe;
    ctx.fillStyle = th.leftPrimary;
    drawBox(knotX - 11, knotY - 9, 22, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(knotX - 3, knotY - 9, 6, 18);

    if (tension > 0.35 && Math.random() < 0.35) {
      spawnBurst(knotX, knotY, '#fde047', 2, false);
    }

    if (mysteryBox && Date.now() < mysteryBox.until) {
      var bob = Math.sin(timeSec * 8) * 3.5;
      var mbX = width * 0.5;
      var mbY = ropeY - 34 + bob;
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      drawBox(mbX - 13, mbY - 13, 26, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.fillText('🎁', mbX, mbY + 5);
    }

    var rndKnot = Math.round(visualPos);
    var knotLabel = rndKnot === 0 ? '0%' : (rndKnot < 0 ? rndKnot + '%' : '+' + rndKnot + '%');
    ctx.font = '800 9.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    var kw = ctx.measureText(knotLabel).width;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
    drawBox(knotX - kw / 2 - 4, knotY + 13, kw + 8, 13, 4);
    ctx.fill();
    ctx.fillStyle = rndKnot < 0 ? th.leftLight : rndKnot > 0 ? th.rightLight : '#fde68a';
    ctx.fillText(knotLabel, knotX, knotY + 23);
    ctx.restore();
  }

  function drawPullerCharacter(opts) {
    var th = getTheme();
    var hipX = opts.hipX, groundY = opts.groundY, ropeY = opts.ropeY;
    var side = opts.side, effort = opts.effort, timeSec = opts.timeSec;
    var isLeader = opts.isLeader, isLastMover = opts.isLastMover, nameTag = opts.nameTag, bubbleText = opts.bubbleText;
    var yOffset = opts.yOffset || 0, tagLift = opts.tagLift || 0;

    var pullSign = side === 'red' ? -1 : 1;
    var lean = pullSign * (0.28 + effort * 0.14);
    var bounce = Math.sin(timeSec * (5 + effort * 12)) * (1.2 + effort * 2.2);
    var legStride = Math.sin(timeSec * (4 + effort * 10)) * (2.5 + effort * 3.5);
    var primaryColor = side === 'red' ? th.leftPrimary : th.rightPrimary;
    var darkColor = side === 'red' ? th.leftDark : th.rightDark;
    var lightColor = side === 'red' ? th.leftLight : th.rightLight;
    var skinColor = '#fed7aa';
    var baseGroundY = groundY + yOffset;
    var actualHipY = baseGroundY - 22 + bounce;

    ctx.save();
    if (isLastMover) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hipX, actualHipY - 18, 22, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = darkColor; ctx.lineWidth = 7.5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, actualHipY);
    ctx.lineTo(hipX - pullSign * (11 + legStride), baseGroundY - 7);
    ctx.lineTo(hipX - pullSign * (15 + legStride), baseGroundY);
    ctx.stroke();

    ctx.strokeStyle = primaryColor; ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(hipX, actualHipY);
    ctx.lineTo(hipX - pullSign * (5 - legStride), baseGroundY - 8);
    ctx.lineTo(hipX - pullSign * (2 - legStride), baseGroundY);
    ctx.stroke();

    ctx.save();
    ctx.translate(hipX, actualHipY); ctx.rotate(lean);
    ctx.fillStyle = primaryColor; drawBox(-9.5, -26, 19, 26, 6.5); ctx.fill();
    ctx.fillStyle = lightColor; ctx.fillRect(-7.5, -19, 15, 3.5);

    var headY = -36;
    ctx.fillStyle = skinColor; ctx.beginPath(); ctx.arc(pullSign * 2, headY, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(pullSign * 5.8, headY - 1, 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = darkColor; ctx.beginPath(); ctx.arc(pullSign * 1.5, headY - 1, 9.2, Math.PI, 0); ctx.fill();

    if (isLeader) {
      ctx.fillStyle = '#fbbf24'; ctx.beginPath();
      ctx.moveTo(-6.5, headY - 9); ctx.lineTo(-3.8, headY - 15); ctx.lineTo(0, headY - 10.5); ctx.lineTo(3.8, headY - 15); ctx.lineTo(6.5, headY - 9);
      ctx.closePath(); ctx.fill();
    }

    ctx.strokeStyle = skinColor; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(pullSign * 3, -22);
    ctx.lineTo(-pullSign * 18, ropeY - actualHipY);
    ctx.stroke();
    ctx.restore();

    var labelY = actualHipY - 56 - (isLeader ? 7 : 0) - tagLift;
    ctx.font = '700 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    var shortName = nameTag.length > 14 ? nameTag.slice(0, 13) + '…' : nameTag;
    var textW = ctx.measureText(shortName).width;
    ctx.fillStyle = isLastMover ? 'rgba(120, 53, 15, 0.92)' : 'rgba(2, 6, 23, 0.85)';
    drawBox(hipX - textW / 2 - 4, labelY - 12, textW + 8, 14, 4); ctx.fill();
    ctx.fillStyle = isLastMover ? '#fde047' : '#f8fafc';
    ctx.fillText(shortName, hipX, labelY);

    if (bubbleText) {
      var bY = labelY - 17;
      ctx.font = '800 9.5px system-ui, sans-serif';
      var bW = ctx.measureText(bubbleText).width;
      var clampedX = Math.max(bW * 0.5 + 8, Math.min(width - bW * 0.5 - 8, hipX));
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 1.5;
      drawBox(clampedX - bW / 2 - 5, bY - 13, bW + 10, 15, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.fillText(bubbleText, clampedX, bY - 1);
    }
    ctx.restore();
  }

  function drawScene() {
    if (!ctx) return;
    try {
      var th = getTheme();
      var now = Date.now();
      var timeSec = now / 1000;

      if (roundLocked && roundSummary) {
        var msLeft = roundSummary.endsAt - now;
        if (msLeft <= 0) {
          resetRound();
          now = Date.now();
          timeSec = now / 1000;
        }
      }

      var remainingSec = getRemainingSec();
      if (!roundLocked && now >= roundEndAt) {
        finishRound(null);
        now = Date.now();
      }

      if (!roundLocked && !mysteryBox && now >= nextMysteryBoxAt && remainingSec > 15) {
        nextMysteryBoxAt = now + 55000;
        mysteryBox = {
          effect: Math.random() < 0.65 ? 6 : -6,
          until: now + 14000
        };
        playGoldenAlertSound();
        pushLiveEvent('🎁 Şans Kutusu belirdi!', '');
        pushEventLog('🎁 Sahne ortasında Şans Kutusu belirdi!');
      } else if (mysteryBox && now >= mysteryBox.until) {
        mysteryBox = null;
      }

      if (!roundLocked && participants.length === 0 && now >= nextDemoPullAt) {
        nextDemoPullAt = now + 2600;
        var demoSide = Math.random() < 0.5 ? 'red' : 'blue';
        redEffort = Math.max(redEffort, demoSide === 'red' ? 0.45 : 0.25);
        blueEffort = Math.max(blueEffort, demoSide === 'blue' ? 0.45 : 0.25);
        triggerCharacterBubble((demoSide === 'red' ? 'red_' : 'blue_') + '0');
      }

      if (!roundLocked && now >= nextBubbleAt) {
        nextBubbleAt = now + 2400 + Math.random() * 1400;
        var pickSide = Math.random() < 0.5 ? 'red' : 'blue';
        var pickIdx = Math.floor(Math.random() * MAX_VISIBLE_PER_TEAM);
        triggerCharacterBubble(pickSide + '_' + pickIdx);
      }

      if (!roundLocked && !midEventTriggered && remainingSec > 0 && remainingSec <= roundDurationSec * 0.5) {
        midEventTriggered = true;
        var pushSide = ropePos > 10 ? 'red' : ropePos < -10 ? 'blue' : (Math.random() < 0.5 ? 'red' : 'blue');
        var nudge = 4;
        ropePos = Math.max(-100, Math.min(100, ropePos + (pushSide === 'red' ? -nudge : nudge)));
        midEventBanner = {
          text: '💨 RÜZGAR DALGASI! ' + (pushSide === 'red' ? th.leftName : th.rightName) + ' yönüne %' + nudge + ' itti',
          until: now + 3200
        };
        playGoldenAlertSound();
        pushLiveEvent(midEventBanner.text, pushSide);
        pushEventLog(midEventBanner.text);
        checkRoundEnd();
      }

      if (isGoldenMinute() && !goldenSoundPlayed) {
        goldenSoundPlayed = true;
        playGoldenAlertSound();
      }

      if (!roundLocked && remainingSec > 0 && remainingSec <= 5.2) {
        var secCeil = Math.ceil(remainingSec);
        if (secCeil !== lastTickSecond) {
          lastTickSecond = secCeil;
          playTickSound(true);
        }
      }

      var countdownLeft = 0;
      if (roundLocked && roundSummary) {
        countdownLeft = Math.max(0, Math.ceil((roundSummary.endsAt - now) / 1000));
        if (countdownLeft > 0 && countdownLeft <= 5 && countdownLeft !== lastTickSecond) {
          lastTickSecond = countdownLeft;
          playTickSound(false);
        }
      }

      if (now - redStreak.lastAt > 8000) redStreak.count = 0;
      if (now - blueStreak.lastAt > 8000) blueStreak.count = 0;

      visualPos += (ropePos - visualPos) * 0.14;
      redEffort = Math.max(0, redEffort - 0.025);
      blueEffort = Math.max(0, blueEffort - 0.025);
      screenShake = Math.max(0, screenShake - 0.85);

      ctx.save();
      if (screenShake > 0.2) {
        var sx = (Math.random() - 0.5) * screenShake;
        var sy = (Math.random() - 0.5) * screenShake;
        ctx.translate(sx, sy);
      }

      var isFinal10 = !roundLocked && remainingSec > 0 && remainingSec <= 10;
      var leftBgColor = isFinal10 ? '#2b0d14' : (isGoldenMinute() ? '#281808' : th.leftBg);
      var rightBgColor = isFinal10 ? '#12102c' : (isGoldenMinute() ? '#0e1d2b' : th.rightBg);

      ctx.fillStyle = leftBgColor; ctx.fillRect(-20, -20, width * 0.5 + 20, height + 40);
      ctx.fillStyle = rightBgColor; ctx.fillRect(width * 0.5, -20, width * 0.5 + 20, height + 40);

      var groundY = Math.min(height * 0.54, height - 185);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(-20, groundY, width + 40, height - groundY + 40);
      ctx.fillStyle = '#334155'; ctx.fillRect(-20, groundY, width + 40, 2);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(width * 0.5, height * 0.26); ctx.lineTo(width * 0.5, groundY + 22); ctx.stroke();
      ctx.setLineDash([]);

      var panelW = Math.min(width - 28, 330);
      var panelH = 88;
      var panelX = (width - panelW) * 0.5;
      var panelY = Math.max(66, height * 0.11);

      var redCount = getTeamCount('red');
      var blueCount = getTeamCount('blue');
      var topRed = getTopPlayer('red');
      var topBlue = getTopPlayer('blue');

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)'; ctx.strokeStyle = isFinal10 ? '#ef4444' : 'rgba(255, 255, 255, 0.2)'; ctx.lineWidth = isFinal10 ? 2 : 1.5;
      drawBox(panelX, panelY, panelW, panelH, 14); ctx.fill(); ctx.stroke();

      ctx.textAlign = 'center'; ctx.font = '900 17px system-ui, sans-serif';
      ctx.fillStyle = isFinal10 ? '#f87171' : ((!roundLocked && remainingSec <= 30) ? '#fbbf24' : '#f8fafc');
      ctx.fillText((isFinal10 ? '🚨 ' : '⏱ ') + formatClock(remainingSec), width * 0.5, panelY + 22);

      var modeTag = isFinal10
        ? '⚡ SON 10 SANİYE BASKISI!'
        : (isGoldenMinute() ? '🔥 ALTIN DAKİKA (2x)!' : ('Yazı: +%1 | Hediye: Özel % (' + giftMultiplier + 'x)'));
      ctx.font = '700 10.5px system-ui, sans-serif'; ctx.fillStyle = '#fbbf24';
      ctx.fillText(modeTag, width * 0.5, panelY + 38);

      ctx.textAlign = 'left'; ctx.font = '800 12px system-ui, sans-serif'; ctx.fillStyle = th.leftLight;
      var redStreakTag = redStreakWins >= 2 ? ' ⚡' + redStreakWins + 'S' : '';
      var redComboStr = redStreak.count >= 4 ? ' 🔥x' + redStreak.count : '';
      ctx.fillText(th.leftName + ': ' + redCount + ' (' + redWins + 'T' + redStreakTag + ')' + redComboStr, panelX + 12, panelY + 60);

      ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = th.leftLight;
      var redSavTag = topRed && saviors[topRed.userId] ? '🛡️ ' : '⚡ ';
      ctx.fillText(topRed ? redSavTag + topRed.nickname + ' (' + topRed.points + ')' : th.leftName + ' bekliyor', panelX + 12, panelY + 76);

      ctx.textAlign = 'right'; ctx.font = '800 12px system-ui, sans-serif'; ctx.fillStyle = th.rightLight;
      var blueStreakTag = blueStreakWins >= 2 ? 'S' + blueStreakWins + '⚡ ' : '';
      var blueComboStr = blueStreak.count >= 4 ? 'x' + blueStreak.count + '🔥 ' : '';
      ctx.fillText(blueComboStr + '(' + blueStreakTag + blueWins + 'T) ' + blueCount + ' :' + th.rightName, panelX + panelW - 12, panelY + 60);

      ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = th.rightLight;
      var blueSavTag = topBlue && saviors[topBlue.userId] ? ' 🛡️' : ' ⚡';
      ctx.fillText(topBlue ? '(' + topBlue.points + ') ' + topBlue.nickname + blueSavTag : th.rightName + ' bekliyor', panelX + panelW - 12, panelY + 76);

      var nextAlertY = panelY + panelH + 16;
      drawDangerBorders(visualPos, timeSec, nextAlertY);
      if (Math.abs(visualPos) >= 70) nextAlertY += 16;

      if (midEventBanner && now < midEventBanner.until) {
        ctx.textAlign = 'center';
        ctx.font = '800 11px system-ui, sans-serif';
        ctx.fillStyle = '#fde047';
        ctx.fillText(midEventBanner.text, width * 0.5, nextAlertY + 2);
      } else if (lastGiftAlert && now < lastGiftAlert.until) {
        var isRed = lastGiftAlert.team === 'red';
        var boxW = Math.min(width - 36, 320);
        var boxH = 32;
        var boxX = (width - boxW) * 0.5;
        var boxY = nextAlertY - 12;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.strokeStyle = isRed ? th.leftPrimary : th.rightPrimary; ctx.lineWidth = 1.6;
        drawBox(boxX, boxY, boxW, boxH, 10); ctx.fill(); ctx.stroke();

        ctx.textAlign = 'center'; ctx.font = '700 11px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
        ctx.fillText((isRed ? th.leftName : th.rightName) + ' • ' + lastGiftAlert.nickname + ' (' + lastGiftAlert.giftName + ' x' + lastGiftAlert.count + ') → %' + lastGiftAlert.pullAmount + ' çekti', width * 0.5, boxY + 20);
      } else if (activityFeed.length > 0 && !roundLocked) {
        var feedItems = [];
        for (var f = 0; f < activityFeed.length; f++) {
          if (now - activityFeed[f].at < 4500) feedItems.push(activityFeed[f].text);
        }
        if (feedItems.length > 0) {
          ctx.textAlign = 'center';
          ctx.font = '600 10px system-ui, sans-serif';
          ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
          ctx.fillText(feedItems.join(' • '), width * 0.5, nextAlertY + 2);
        }
      }

      var playableHalfWidth = Math.max(55, width * 0.24);
      var centerX = width * 0.5;
      var knotX = centerX + (visualPos / 100) * playableHalfWidth;
      var ropeY = groundY - 42;

      var redRoster = getTeamRoster('red');
      var blueRoster = getTeamRoster('blue');
      var redStartX = Math.max(20, knotX - 22 - (Math.max(1, redRoster.length) - 1) * 28);
      var blueEndX = Math.min(width - 20, knotX + 22 + (Math.max(1, blueRoster.length) - 1) * 28);
      var tension = Math.min(1, Math.abs(visualPos) / 100 + Math.max(redEffort, blueEffort) * 0.5);

      drawBraidedRope(redStartX - 20, blueEndX + 20, ropeY, knotX, tension, timeSec);

      for (var i = 0; i < redRoster.length; i++) {
        var pR = redRoster[i];
        var rX = Math.max(24, knotX - (22 + i * 26));
        var rLast = !!(lastMover && now < lastMover.until && lastMover.userId === pR.userId);
        var rSav = saviors[pR.userId] ? '🛡️ ' : '';
        var rTag = pR.points > 0 ? (rSav + (i === 0 ? '⚡ ' : '') + pR.nickname + ' (' + pR.points + ')') : (rSav + pR.nickname);
        var bR = characterBubbles['red_' + i];
        var activeBubbleR = (bR && now < bR.until) ? bR.text : null;
        drawPullerCharacter({
          hipX: rX,
          groundY: groundY,
          ropeY: ropeY,
          side: 'red',
          effort: redEffort,
          timeSec: timeSec + i * 0.25,
          isLeader: i === 0 && pR.points > 0,
          isLastMover: rLast,
          nameTag: rTag,
          bubbleText: activeBubbleR,
          yOffset: i % 2 === 1 ? 10 : 0,
          tagLift: (i % 2) * 14
        });
      }

      for (var j = 0; j < blueRoster.length; j++) {
        var pB = blueRoster[j];
        var bX = Math.min(width - 24, knotX + (22 + j * 26));
        var bLast = !!(lastMover && now < lastMover.until && lastMover.userId === pB.userId);
        var bSav = saviors[pB.userId] ? '🛡️ ' : '';
        var bTag = pB.points > 0 ? (bSav + (j === 0 ? '⚡ ' : '') + pB.nickname + ' (' + pB.points + ')') : (bSav + pB.nickname);
        var bB = characterBubbles['blue_' + j];
        var activeBubbleB = (bB && now < bB.until) ? bB.text : null;
        drawPullerCharacter({
          hipX: bX,
          groundY: groundY,
          ropeY: ropeY,
          side: 'blue',
          effort: blueEffort,
          timeSec: timeSec + j * 0.25,
          isLeader: j === 0 && pB.points > 0,
          isLastMover: bLast,
          nameTag: bTag,
          bubbleText: activeBubbleB,
          yOffset: j % 2 === 1 ? 10 : 0,
          tagLift: (j % 2) * 14
        });
      }

      updateAndDrawParticles();
      updateAndDrawFloatingTexts();

      var ctaY = groundY + 28;
      ctx.textAlign = 'center'; ctx.font = '800 12.5px system-ui, sans-serif'; ctx.fillStyle = '#f8fafc';
      ctx.fillText('Halat çekmek için ' + th.leftName.toLowerCase() + ' ya da ' + th.rightName.toLowerCase() + ' yazın', width * 0.5, ctaY);

      drawCenterProgressBar(ctaY + 8);

      ctx.font = '700 11px system-ui, sans-serif'; ctx.fillStyle = '#cbd5e1';
      var rnd = Math.round(visualPos);
      var leftToWin = 100 - Math.abs(rnd);
      var pctText = rnd === 0
        ? 'DENGE (0%) • Kazanmaya %100'
        : rnd < 0
        ? th.leftName.toUpperCase() + ' ÖNDE (%' + Math.abs(rnd) + ' • %' + leftToWin + ' kaldı)'
        : th.rightName.toUpperCase() + ' ÖNDE (%' + rnd + ' • %' + leftToWin + ' kaldı)';
      ctx.fillText(pctText, width * 0.5, ctaY + 33);

      drawGiftLegendBar(ctaY + 41);

      if (roundLocked && roundSummary && countdownLeft > 0) {
        var cardW = Math.min(width - 28, 340);
        var cardH = 222;
        var cardX = (width - cardW) * 0.5;
        var cardY = (height - cardH) * 0.5;

        ctx.fillStyle = 'rgba(2, 6, 23, 0.96)';
        ctx.strokeStyle = roundSummary.color;
        ctx.lineWidth = 2.2;
        drawBox(cardX, cardY, cardW, cardH, 16);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.font = '900 18px system-ui, sans-serif';
        ctx.fillStyle = roundSummary.color;
        ctx.fillText(roundSummary.title, width * 0.5, cardY + 26);

        ctx.font = '700 11.5px system-ui, sans-serif';
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(roundSummary.pointsLine, width * 0.5, cardY + 47);

        ctx.font = '700 11.5px system-ui, sans-serif';
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(roundSummary.mvpLine, width * 0.5, cardY + 65);

        ctx.font = '700 11px system-ui, sans-serif';
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(roundSummary.champLine, width * 0.5, cardY + 82);

        ctx.font = '700 11px system-ui, sans-serif';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText('En Çok Çeken İlk 3', width * 0.5, cardY + 102);

        ctx.font = '600 11px system-ui, sans-serif';
        ctx.fillStyle = '#e2e8f0';
        for (var t = 0; t < 3; t++) {
          var item = roundSummary.top3[t];
          var teamLabel = item ? (item.team === 'red' ? th.leftName : th.rightName) : '';
          var rowText = item
            ? (t + 1) + '. ' + item.nickname + ' (' + teamLabel + ') — ' + (item.points || 0)
            : (t + 1) + '. —';
          ctx.fillText(rowText, width * 0.5, cardY + 120 + t * 17);
        }

        var prepText = countdownLeft <= 3
          ? '⚡ HAZIRLANIN! Yeni raund ' + countdownLeft + ' sn...'
          : '⏳ Yeni raund ' + countdownLeft + ' sn içinde başlıyor...';
        ctx.font = '800 12.5px system-ui, sans-serif';
        ctx.fillStyle = '#fbbf24';
        ctx.fillText(prepText, width * 0.5, cardY + 202);
      }

      ctx.restore();
    } catch (err) {
      ctx.restore();
      if (statusBadge) statusBadge.textContent = 'Çizim Hatası: ' + err.message;
    }

    requestAnimationFrame(drawScene);
  }

  window.HalatGame = {
    handleTeamJoin: handleTeamJoin,
    handleGiftPull: handleGiftPull,
    handleLikeSupport: handleLikeSupport,
    pushEventLog: pushEventLog,
    isRoundLocked: function () { return roundLocked; }
  };

  requestAnimationFrame(drawScene);
})();
