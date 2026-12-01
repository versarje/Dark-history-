(function () {
  var canvas = document.getElementById('mapCanvas');
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  var statusBadge = document.getElementById('mStatusBadge');
  var timerPill = document.getElementById('mTimerPill');
  var topEmpiresEl = document.getElementById('mTopEmpires');
  var topCommandersEl = document.getElementById('mTopCommanders');
  var eventsListEl = document.getElementById('mEventsList');

  var strikePopup = document.getElementById('mStrikePopup');
  var strikeBadge = document.getElementById('mStrikeBadge');
  var strikeUser = document.getElementById('mStrikeUser');
  var strikeDetail = document.getElementById('mStrikeDetail');
  var strikeTimer = null;

  var width = window.innerWidth || 360;
  var height = window.innerHeight || 640;

  var PROVINCES_RAW = [
    [1, 'Adana', 0.48, 0.78], [2, 'Adıyaman', 0.63, 0.69], [3, 'Afyonkarahisar', 0.25, 0.54],
    [4, 'Ağrı', 0.90, 0.42], [5, 'Amasya', 0.50, 0.26], [6, 'Ankara', 0.36, 0.42],
    [7, 'Antalya', 0.26, 0.78], [8, 'Artvin', 0.82, 0.17], [9, 'Aydın', 0.11, 0.68],
    [10, 'Balıkesir', 0.12, 0.39], [11, 'Bilecik', 0.23, 0.34], [12, 'Bingöl', 0.76, 0.51],
    [13, 'Bitlis', 0.84, 0.56], [14, 'Bolu', 0.31, 0.28], [15, 'Burdur', 0.22, 0.71],
    [16, 'Bursa', 0.19, 0.34], [17, 'Çanakkale', 0.06, 0.35], [18, 'Çankırı', 0.41, 0.31],
    [19, 'Çorum', 0.46, 0.32], [20, 'Denizli', 0.18, 0.67], [21, 'Diyarbakır', 0.74, 0.64],
    [22, 'Edirne', 0.04, 0.16], [23, 'Elazığ', 0.69, 0.56], [24, 'Erzincan', 0.70, 0.43],
    [25, 'Erzurum', 0.80, 0.37], [26, 'Eskişehir', 0.27, 0.42], [27, 'Gaziantep', 0.58, 0.79],
    [28, 'Giresun', 0.65, 0.26], [29, 'Gümüşhane', 0.70, 0.30], [30, 'Hakkari', 0.95, 0.67],
    [31, 'Hatay', 0.52, 0.89], [32, 'Isparta', 0.26, 0.67], [33, 'Mersin', 0.41, 0.82],
    [34, 'İstanbul', 0.17, 0.21], [35, 'İzmir', 0.08, 0.58], [36, 'Kars', 0.89, 0.27],
    [37, 'Kastamonu', 0.41, 0.19], [38, 'Kayseri', 0.50, 0.56], [39, 'Kırklareli', 0.08, 0.13],
    [40, 'Kırşehir', 0.43, 0.48], [41, 'Kocaeli', 0.22, 0.24], [42, 'Konya', 0.36, 0.64],
    [43, 'Kütahya', 0.20, 0.45], [44, 'Malatya', 0.62, 0.59], [45, 'Manisa', 0.12, 0.52],
    [46, 'Kahramanmaraş', 0.56, 0.69], [47, 'Mardin', 0.78, 0.73], [48, 'Muğla', 0.13, 0.77],
    [49, 'Muş', 0.81, 0.50], [50, 'Nevşehir', 0.45, 0.54], [51, 'Niğde', 0.45, 0.64],
    [52, 'Ordu', 0.60, 0.24], [53, 'Rize', 0.77, 0.21], [54, 'Sakarya', 0.25, 0.25],
    [55, 'Samsun', 0.53, 0.20], [56, 'Siirt', 0.84, 0.64], [57, 'Sinop', 0.47, 0.15],
    [58, 'Sivas', 0.58, 0.44], [59, 'Tekirdağ', 0.09, 0.21], [60, 'Tokat', 0.55, 0.31],
    [61, 'Trabzon', 0.73, 0.23], [62, 'Tunceli', 0.71, 0.49], [63, 'Şanlıurfa', 0.67, 0.76],
    [64, 'Uşak', 0.18, 0.55], [65, 'Van', 0.92, 0.55], [66, 'Yozgat', 0.47, 0.42],
    [67, 'Zonguldak', 0.32, 0.20], [68, 'Aksaray', 0.41, 0.56], [69, 'Bayburt', 0.74, 0.32],
    [70, 'Karaman', 0.37, 0.75], [71, 'Kırıkkale', 0.40, 0.41], [72, 'Batman', 0.79, 0.64],
    [73, 'Şırnak', 0.86, 0.69], [74, 'Bartın', 0.35, 0.17], [75, 'Ardahan', 0.87, 0.19],
    [76, 'Iğdır', 0.95, 0.34], [77, 'Yalova', 0.18, 0.27], [78, 'Karabük', 0.36, 0.22],
    [79, 'Kilis', 0.56, 0.83], [80, 'Osmaniye', 0.52, 0.78], [81, 'Düzce', 0.28, 0.24]
  ];

  var TURKEY_OUTLINE = [
    [0.02, 0.17], [0.05, 0.10], [0.11, 0.10], [0.14, 0.16], [0.10, 0.23],
    [0.06, 0.24], [0.04, 0.38], [0.05, 0.52], [0.04, 0.66], [0.09, 0.78],
    [0.16, 0.83], [0.24, 0.86], [0.34, 0.85], [0.45, 0.87], [0.51, 0.94],
    [0.55, 0.91], [0.54, 0.83], [0.62, 0.82], [0.74, 0.80], [0.85, 0.76],
    [0.95, 0.73], [0.99, 0.65], [0.97, 0.50], [0.99, 0.34], [0.93, 0.22],
    [0.86, 0.14], [0.76, 0.17], [0.65, 0.21], [0.54, 0.16], [0.45, 0.12],
    [0.34, 0.15], [0.24, 0.20], [0.17, 0.18]
  ];

  var ALIASES = {
    'antep': 27, 'gaziantep': 27,
    'urfa': 63, 'sanliurfa': 63, 'şanlıurfa': 63,
    'maras': 46, 'maraş': 46, 'kahramanmaras': 46, 'kahramanmaraş': 46,
    'izmit': 41, 'kocaeli': 41,
    'adapazari': 54, 'adapazarı': 54, 'sakarya': 54,
    'icel': 33, 'içel': 33, 'mersin': 33,
    'afyon': 3, 'afyonkarahisar': 3,
    'antakya': 31, 'hatay': 31
  };

  var provinces = [];
  var userHomePlate = {};
  var commanderScores = {};
  var eventLog = [];
  var projectiles = [];
  var explosions = [];
  var particles = [];
  var nameBalloons = [];

  var roundSec = 300;
  var roundEndAt = Date.now() + roundSec * 1000;
  var autoResetAt = 0;
  var roundOver = false;
  var winnerBanner = '';
  var soundOn = true;
  var shake = 0;

  function normTr(s) {
    return String(s || '')
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .trim();
  }

  function plateColor(plate) {
    var hue = (plate * 47) % 360;
    return 'hsl(' + hue + ', 76%, 52%)';
  }

  function clipPolyHalfPlane(poly, ax, ay, bx, by, mx, my) {
    var out = [];
    var nx = -(by - ay);
    var ny = (bx - ax);
    if (nx * (mx - ax) + ny * (my - ay) < 0) {
      nx = -nx;
      ny = -ny;
    }
    function inside(px, py) {
      return (px - mx) * nx + (py - my) * ny >= -1e-7;
    }
    function intersect(p1, p2) {
      var d1 = (p1[0] - mx) * nx + (p1[1] - my) * ny;
      var d2 = (p2[0] - mx) * nx + (p2[1] - my) * ny;
      var denom = d1 - d2;
      if (Math.abs(denom) < 1e-9) return p1;
      var t = d1 / denom;
      return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t];
    }
    for (var i = 0; i < poly.length; i++) {
      var cur = poly[i];
      var nxt = poly[(i + 1) % poly.length];
      var cIn = inside(cur[0], cur[1]);
      var nIn = inside(nxt[0], nxt[1]);
      if (cIn && nIn) {
        out.push(nxt);
      } else if (cIn && !nIn) {
        out.push(intersect(cur, nxt));
      } else if (!cIn && nIn) {
        out.push(intersect(cur, nxt));
        out.push(nxt);
      }
    }
    return out;
  }

  function computeProvincePolygons() {
    for (var i = 0; i < provinces.length; i++) {
      var p = provinces[i];
      var poly = TURKEY_OUTLINE.map(function (pt) { return [pt[0], pt[1]]; });
      var others = [];
      for (var j = 0; j < provinces.length; j++) {
        if (i === j) continue;
        var dx = (provinces[j].nx - p.nx) * 1.35;
        var dy = (provinces[j].ny - p.ny);
        others.push({ idx: j, d2: dx * dx + dy * dy });
      }
      others.sort(function (a, b) { return a.d2 - b.d2; });
      for (var k = 0; k < Math.min(18, others.length); k++) {
        var o = provinces[others[k].idx];
        var mx = (p.nx + o.nx) * 0.5;
        var my = (p.ny + o.ny) * 0.5;
        var vx = o.nx - p.nx;
        var vy = o.ny - p.ny;
        poly = clipPolyHalfPlane(poly, mx - vy, my + vx, mx + vy, my - vx, p.nx, p.ny);
        if (poly.length < 3) break;
      }
      p.polygon = poly;
    }
  }

  function buildProvinces() {
    provinces = PROVINCES_RAW.map(function (item) {
      var p = item[0];
      return {
        plate: p,
        name: item[1],
        norm: normTr(item[1]),
        nx: item[2],
        ny: item[3],
        ownerPlate: p,
        color: plateColor(p),
        hp: 100,
        maxHp: 100,
        shield: 0,
        folkPower: 0,
        soldiers: 1,
        flash: 0,
        neighbors: [],
        polygon: []
      };
    });

    for (var i = 0; i < provinces.length; i++) {
      var dists = [];
      for (var j = 0; j < provinces.length; j++) {
        if (i === j) continue;
        var dx = (provinces[i].nx - provinces[j].nx) * 1.45;
        var dy = (provinces[i].ny - provinces[j].ny);
        var d = Math.sqrt(dx * dx + dy * dy);
        dists.push({ idx: j, d: d });
      }
      dists.sort(function (a, b) { return a.d - b.d; });
      for (var k = 0; k < Math.min(5, dists.length); k++) {
        if (dists[k].d <= 0.145 || k < 2) {
          if (provinces[i].neighbors.indexOf(dists[k].idx) === -1) {
            provinces[i].neighbors.push(dists[k].idx);
          }
          if (provinces[dists[k].idx].neighbors.indexOf(i) === -1) {
            provinces[dists[k].idx].neighbors.push(i);
          }
        }
      }
    }

    computeProvincePolygons();
  }
  buildProvinces();

  function resize() {
    if (!canvas || !ctx) return;
    width = window.innerWidth || 360;
    height = window.innerHeight || 640;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  var audioCtx = null;
  function playFx(freq1, freq2, dur, type) {
    if (!soundOn) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    try {
      var osc = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freq1, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(50, freq2), audioCtx.currentTime + dur);
      g.gain.setValueAtTime(0.08, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur + 0.02);
    } catch (e) {}
  }

  function showStrikeWindow(badge, user, detail) {
    if (!strikePopup) return;
    if (strikeBadge) strikeBadge.textContent = badge;
    if (strikeUser) strikeUser.textContent = user;
    if (strikeDetail) strikeDetail.textContent = detail;
    strikePopup.classList.add('show');
    if (strikeTimer) clearTimeout(strikeTimer);
    strikeTimer = setTimeout(function () {
      if (strikePopup) strikePopup.classList.remove('show');
    }, 2800);
  }

  function pushMergedEvent(key, labelText, color) {
    var now = Date.now();
    if (eventLog.length > 0 && eventLog[0].key === key && (now - eventLog[0].ts) < 6000) {
      eventLog[0].count += 1;
      eventLog[0].ts = now;
    } else {
      eventLog.unshift({ key: key, text: labelText, count: 1, color: color || '#38bdf8', ts: now });
      if (eventLog.length > 5) eventLog.length = 5;
    }
    if (!eventsListEl) return;
    eventsListEl.innerHTML = eventLog.slice(0, 3).map(function (ev) {
      var suffix = ev.count > 1 ? ' (×' + ev.count + ')' : '';
      return '<div class="event-item" style="border-left-color:' + ev.color + '">' +
        String(ev.text + suffix).replace(/</g, '&lt;') +
        '</div>';
    }).join('');
  }

  function addMapBalloon(plate, nickname, tag) {
    var prov = provinces[plate - 1];
    if (!prov) return;
    nameBalloons.unshift({
      plate: plate,
      text: nickname + (tag ? ' ' + tag : ''),
      life: 110
    });
    if (nameBalloons.length > 3) nameBalloons.length = 3;
  }

  function spawnRealisticExplosion(x, y, weaponType) {
    var isNuke = weaponType === 'sparkle';
    var isMajor = weaponType === 'doughnut' || weaponType === 'singing' || weaponType === 'rosa' || isNuke;

    explosions.push({
      x: x,
      y: y,
      r: 3,
      maxR: isNuke ? 48 : (isMajor ? 28 : 15),
      isNuke: isNuke,
      life: isNuke ? 34 : 20,
      maxLife: isNuke ? 34 : 20
    });

    var pCount = isNuke ? 34 : (isMajor ? 18 : 8);
    for (var i = 0; i < pCount; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = (isNuke ? 2.4 : 1.2) + Math.random() * (isMajor ? 4.2 : 2.2);
      var isSmoke = i % 3 === 0;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isSmoke ? 0.9 : 0.2),
        size: isSmoke ? (5 + Math.random() * 5) : (2 + Math.random() * 3),
        color: isSmoke ? '#94a3b8' : (isNuke ? '#fef08a' : (i % 2 === 0 ? '#fb923c' : '#fde047')),
        isSmoke: isSmoke,
        life: isSmoke ? 32 : 22,
        maxLife: isSmoke ? 32 : 22
      });
    }
  }

  function parseCityFromComment(rawText) {
    var text = String(rawText || '').trim();
    if (!text) return null;
    var lower = normTr(text);

    if (/\b\d{1,2}\s*(yas|yaş|yasindayim|yaşındayım|kilo|boy|cm|tl|lira)\b/.test(lower)) return null;
    if (/\b(aydin|batman|van|bolu|mus|agri|kars|ordu|rize|sinop)\s+(abi|abla|kardes|kardeş|dayi|dayı|reis|hocam|selam)\b/.test(lower)) return null;

    var numMatch = lower.match(/^(?:0?([1-9]|[1-7][0-9]|8[01]))(?:\b|['’]?(?:ten|tan|den|dan|li|lu|lü|lı))/);
    if (numMatch) {
      var pNum = parseInt(numMatch[1], 10);
      if (pNum >= 1 && pNum <= 81) return pNum;
    }

    var words = lower.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
    if (words.length <= 4) {
      for (var aKey in ALIASES) {
        if (Object.prototype.hasOwnProperty.call(ALIASES, aKey)) {
          var normAlias = normTr(aKey);
          for (var w = 0; w < words.length; w++) {
            if (words[w] === normAlias || words[w].indexOf(normAlias + 'li') === 0 || words[w].indexOf(normAlias + 'lu') === 0) {
              return ALIASES[aKey];
            }
          }
        }
      }
      for (var i = 0; i < provinces.length; i++) {
        var pNorm = provinces[i].norm;
        for (var j = 0; j < words.length; j++) {
          if (words[j] === pNorm || words[j].indexOf(pNorm + 'li') === 0 || words[j].indexOf(pNorm + 'lu') === 0 || words[j].indexOf(pNorm + 'lı') === 0 || words[j].indexOf(pNorm + 'lü') === 0) {
            return provinces[i].plate;
          }
        }
      }
    }
    return null;
  }

  function getEmpireCount(ownerPlate) {
    var cnt = 0;
    for (var i = 0; i < provinces.length; i++) {
      if (provinces[i].ownerPlate === ownerPlate) cnt++;
    }
    return cnt;
  }

  function findBorderTarget(attackerOwnerPlate) {
    var enemyTargets = [];
    for (var i = 0; i < provinces.length; i++) {
      if (provinces[i].ownerPlate !== attackerOwnerPlate) continue;
      var nbList = provinces[i].neighbors;
      for (var n = 0; n < nbList.length; n++) {
        var nb = provinces[nbList[n]];
        if (nb && nb.ownerPlate !== attackerOwnerPlate) {
          enemyTargets.push({ from: provinces[i], to: nb });
        }
      }
    }
    if (enemyTargets.length > 0) {
      return enemyTargets[Math.floor(Math.random() * enemyTargets.length)];
    }
    var anyEnemy = provinces.filter(function (p) { return p.ownerPlate !== attackerOwnerPlate; });
    if (anyEnemy.length > 0) {
      var myMain = provinces[attackerOwnerPlate - 1];
      return { from: myMain, to: anyEnemy[Math.floor(Math.random() * anyEnemy.length)] };
    }
    return null;
  }

  function conquerProvince(targetProv, newOwnerPlate, commanderName) {
    if (targetProv.ownerPlate === newOwnerPlate) return;
    targetProv.ownerPlate = newOwnerPlate;
    targetProv.color = plateColor(newOwnerPlate);
    targetProv.hp = 100;
    targetProv.soldiers = Math.max(1, targetProv.soldiers + 1);
    targetProv.flash = 1;

    if (commanderName) {
      commanderScores[commanderName] = (commanderScores[commanderName] || 0) + 1;
    }

    var empCount = getEmpireCount(newOwnerPlate);
    if (!roundOver && empCount >= 81) {
      roundOver = true;
      autoResetAt = Date.now() + 16000;
      var champ = provinces[newOwnerPlate - 1];
      winnerBanner = '👑 ' + champ.plate + ' ' + champ.name.toUpperCase() + ' TÜM TÜRKİYE\'Yİ FETHETTİ!';
      pushMergedEvent('win_' + newOwnerPlate, winnerBanner, champ.color);
    }
  }

  function fireWeaponFromProvince(attackerOwnerPlate, weaponType, commanderName) {
    if (roundOver) return;
    var homeProv = provinces[attackerOwnerPlate - 1];
    if (!homeProv) return;

    if (homeProv.ownerPlate !== attackerOwnerPlate) {
      homeProv.ownerPlate = attackerOwnerPlate;
      homeProv.color = plateColor(attackerOwnerPlate);
      homeProv.hp = 100;
      homeProv.soldiers += 3;
      homeProv.shield = Math.max(homeProv.shield, 35);
      homeProv.flash = 1;
      playFx(320, 780, 0.2, 'sine');
      var revMsg = '🔥 ' + commanderName + ' ayaklandı ve ' + homeProv.plate + ' ' + homeProv.name + ' ilini geri aldı!';
      pushMergedEvent('revolt_' + attackerOwnerPlate, revMsg, homeProv.color);
      showStrikeWindow('🔥 AYAKLANMA!', commanderName, homeProv.plate + ' ' + homeProv.name + ' özgürlüğünü geri aldı!');
      return;
    }

    if (weaponType === 'shield') {
      var myOwned = provinces.filter(function (p) { return p.ownerPlate === attackerOwnerPlate; });
      for (var s = 0; s < myOwned.length; s++) {
        myOwned[s].shield = Math.min(100, myOwned[s].shield + 45);
        myOwned[s].hp = Math.min(100, myOwned[s].hp + 25);
        myOwned[s].soldiers += 1;
        myOwned[s].flash = 0.8;
      }
      playFx(480, 880, 0.18, 'sine');
      var shMsg = '🛡️ ' + commanderName + ' • ' + homeProv.name + ' imparatorluğuna kalkan açtı!';
      pushMergedEvent('shield_' + attackerOwnerPlate, shMsg, '#38bdf8');
      showStrikeWindow('🛡️ İL KALKANI', commanderName, homeProv.name + ' sınırlarına +45 Kalkan ve +1 Asker!');
      return;
    }

    var specs = {
      rose: { title: '🌹 TOPÇU ATEŞİ', hits: 1, dmg: 65, arc: 24, color: '#fbbf24' },
      rosa: { title: '💣 HAVAN SALVOSU', hits: 2, dmg: 85, arc: 42, color: '#fb923c' },
      doughnut: { title: '🚀 BALİSTİK FÜZE', hits: 2, dmg: 120, arc: 64, color: '#f97316' },
      singing: { title: '✈️ HAVA FİLOSU', hits: 4, dmg: 110, arc: 18, color: '#38bdf8' },
      sparkle: { title: '☢️ NÜKLEER DARBE', hits: 6, dmg: 180, arc: 85, color: '#fef08a' }
    };
    var cfg = specs[weaponType] || specs.rose;

    var firstPair = findBorderTarget(attackerOwnerPlate);
    if (!firstPair) return;

    for (var h = 0; h < cfg.hits; h++) {
      var pair = h === 0 ? firstPair : (findBorderTarget(attackerOwnerPlate) || firstPair);
      projectiles.push({
        sx: pair.from.nx,
        sy: pair.from.ny,
        tx: pair.to.nx,
        ty: pair.to.ny,
        targetPlate: pair.to.plate,
        attackerPlate: attackerOwnerPlate,
        dmg: cfg.dmg,
        weaponType: weaponType,
        arc: cfg.arc,
        color: cfg.color,
        commander: commanderName,
        isMajor: weaponType !== 'rose',
        frame: -h * 4,
        maxFrames: 18
      });
    }

    if (weaponType !== 'rose') {
      showStrikeWindow(
        cfg.title,
        commanderName + ' (' + homeProv.plate + ' ' + homeProv.name + ')',
        'Hedef: ' + firstPair.to.plate + ' ' + firstPair.to.name + ' hattı!'
      );
    }
  }

  function joinProvince(userKey, nickname, plate, isAutoAssign) {
    if (roundOver) return;
    var prov = provinces[plate - 1];
    if (!prov) return;

    userHomePlate[userKey] = plate;
    prov.soldiers += 1;
    prov.folkPower = Math.min(100, prov.folkPower + 28);
    prov.flash = 0.6;

    addMapBalloon(plate, nickname, isAutoAssign ? '(Oto)' : '');
    pushMergedEvent(
      'join_' + plate,
      '🪖 ' + prov.plate + ' ' + prov.name + ' (' + prov.soldiers + ' asker)',
      prov.color
    );

    if (prov.folkPower >= 100) {
      prov.folkPower = 0;
      fireWeaponFromProvince(plate, 'rose', nickname + ' (Halk Gücü)');
    }
  }

  function handleChatEvent(nickname, text, userId) {
    if (roundOver) return;
    var name = (nickname || '').trim() || 'Komutan';
    var uKey = String(userId || name).toLowerCase();
    var plate = parseCityFromComment(text);

    if (plate) {
      joinProvince(uKey, name, plate, false);
      return;
    }

    if (userHomePlate[uKey]) {
      var myP = provinces[userHomePlate[uKey] - 1];
      if (myP) {
        myP.soldiers += 1;
        myP.folkPower = Math.min(100, myP.folkPower + 18);
        if (myP.folkPower >= 100) {
          myP.folkPower = 0;
          fireWeaponFromProvince(myP.plate, 'rose', name);
        }
      }
    }
  }

  function handleLikeOrSocial(nickname, userId, boost) {
    if (roundOver) return;
    var name = (nickname || '').trim() || 'Destekçi';
    var uKey = String(userId || name).toLowerCase();
    var plate = userHomePlate[uKey];

    if (!plate) {
      var emptyList = provinces.filter(function (p) { return p.soldiers <= 1; });
      var pick = emptyList.length > 0
        ? emptyList[Math.floor(Math.random() * emptyList.length)]
        : provinces[Math.floor(Math.random() * provinces.length)];
      plate = pick.plate;
      joinProvince(uKey, name, plate, true);
    }

    var prov = provinces[plate - 1];
    if (!prov) return;
    prov.folkPower += (boost || 22);
    addMapBalloon(plate, name, '❤️');

    if (prov.folkPower >= 100) {
      prov.folkPower = 0;
      fireWeaponFromProvince(plate, 'rose', name);
    }
  }

  function mapGiftToWeapon(giftName, pullPower) {
    var g = normTr(giftName);
    var pwr = Number(pullPower) || 10;
    if (g.indexOf('sparkle') !== -1 || g.indexOf('galaksi') !== -1 || g.indexOf('aslan') !== -1 || pwr >= 70) return 'sparkle';
    if (g.indexOf('singing') !== -1 || g.indexOf('ucak') !== -1 || g.indexOf('filo') !== -1 || pwr >= 45) return 'singing';
    if (g.indexOf('doughnut') !== -1 || g.indexOf('fuze') !== -1 || g.indexOf('tac') !== -1 || pwr >= 25) return 'doughnut';
    if (g.indexOf('palm') !== -1 || g.indexOf('kalkan') !== -1 || g.indexOf('kalp') !== -1) return 'shield';
    if (g.indexOf('rosa') !== -1 || g.indexOf('havan') !== -1 || pwr >= 15) return 'rosa';
    return 'rose';
  }

  function handleGift(d) {
    if (roundOver || !d) return;
    var name = (d.nickname || '').trim() || 'Komutan';
    var uKey = String(d.userId || name).toLowerCase();
    var plate = userHomePlate[uKey];
    if (!plate) {
      plate = provinces[Math.floor(Math.random() * provinces.length)].plate;
      userHomePlate[uKey] = plate;
    }
    var prov = provinces[plate - 1];
    if (prov) prov.soldiers += Math.max(1, Number(d.count) || 1);
    var weapon = d.weapon || mapGiftToWeapon(d.giftName, d.pullPower);
    fireWeaponFromProvince(plate, weapon, name);
  }

  var lastBotTick = Date.now();
  function runBotBattle(now) {
    var sel = document.getElementById('mBotSpeedSelect');
    var interval = sel ? Number(sel.value) : 1300;
    if (!interval || interval <= 0 || roundOver) return;
    if (now - lastBotTick < interval) return;
    lastBotTick = now;

    var rndProv = provinces[Math.floor(Math.random() * provinces.length)];
    var pair = findBorderTarget(rndProv.ownerPlate);
    if (!pair) return;

    projectiles.push({
      sx: pair.from.nx,
      sy: pair.from.ny,
      tx: pair.to.nx,
      ty: pair.to.ny,
      targetPlate: pair.to.plate,
      attackerPlate: rndProv.ownerPlate,
      dmg: 45,
      weaponType: 'rose',
      arc: 18,
      color: '#fbbf24',
      commander: '',
      isMajor: false,
      frame: 0,
      maxFrames: 14
    });
  }

  function updateRankings() {
    var counts = {};
    for (var i = 0; i < provinces.length; i++) {
      var ow = provinces[i].ownerPlate;
      counts[ow] = (counts[ow] || 0) + 1;
    }
    var empArr = Object.keys(counts).map(function (pl) {
      var pNum = parseInt(pl, 10);
      return { plate: pNum, name: provinces[pNum - 1].name, count: counts[pl] };
    });
    empArr.sort(function (a, b) { return b.count - a.count; });

    if (topEmpiresEl) {
      topEmpiresEl.innerHTML = empArr.slice(0, 3).map(function (e, idx) {
        return '<div class="rank-row">' + (idx + 1) + '. ' + e.plate + ' ' + e.name + ' (' + e.count + ' il)</div>';
      }).join('');
    }

    var cmdArr = Object.keys(commanderScores).map(function (c) {
      return { name: c, score: commanderScores[c] };
    });
    cmdArr.sort(function (a, b) { return b.score - a.score; });

    if (topCommandersEl) {
      if (cmdArr.length === 0) {
        topCommandersEl.innerHTML = '<div class="rank-row">Henüz fetih yok...</div>';
      } else {
        topCommandersEl.innerHTML = cmdArr.slice(0, 3).map(function (c, idx) {
          return '<div class="rank-row">' + (idx + 1) + '. ' + String(c.name).replace(/</g, '&lt;') + ' (' + c.score + ' fetih)</div>';
        }).join('');
      }
    }
  }

  function resetGame() {
    buildProvinces();
    commanderScores = {};
    projectiles = [];
    explosions = [];
    particles = [];
    nameBalloons = [];
    eventLog = [];
    roundOver = false;
    winnerBanner = '';
    autoResetAt = 0;
    roundEndAt = Date.now() + roundSec * 1000;
    if (strikePopup) strikePopup.classList.remove('show');
    if (statusBadge) statusBadge.textContent = 'Yeni 81 İl haritası başladı';
  }

  var cleanBtn = document.getElementById('mCleanBtn');
  if (cleanBtn) cleanBtn.onclick = function () { document.body.classList.toggle('clean-mode'); };

  var soundBtn = document.getElementById('mSoundBtn');
  if (soundBtn) {
    soundBtn.onclick = function () {
      soundOn = !soundOn;
      soundBtn.textContent = soundOn ? '🔊 Ses' : '🔇 Kapalı';
    };
  }

  var simJoinBtn = document.getElementById('mSimJoinBtn');
  if (simJoinBtn) {
    simJoinBtn.onclick = function () {
      var u = document.getElementById('mSimUser').value.trim() || 'Komutan';
      var c = document.getElementById('mSimCity').value.trim() || '34';
      handleChatEvent(u, c, u);
    };
  }

  var simLikeBtn = document.getElementById('mSimLikeBtn');
  if (simLikeBtn) {
    simLikeBtn.onclick = function () {
      var u = document.getElementById('mSimUser').value.trim() || 'Destekçi';
      handleLikeOrSocial(u, u, 40);
    };
  }

  var fireWeaponBtn = document.getElementById('mFireWeaponBtn');
  if (fireWeaponBtn) {
    fireWeaponBtn.onclick = function () {
      var u = document.getElementById('mSimUser').value.trim() || 'Komutan';
      var c = document.getElementById('mSimCity').value.trim();
      var p = parseCityFromComment(c) || userHomePlate[u.toLowerCase()] || 34;
      userHomePlate[u.toLowerCase()] = p;
      var w = document.getElementById('mWeaponSelect').value;
      fireWeaponFromProvince(p, w, u);
    };
  }

  var resetBtn = document.getElementById('mResetBtn');
  if (resetBtn) resetBtn.onclick = resetGame;

  if (typeof window.io === 'function') {
    var socket = window.io();
    socket.on('chat', function (d) { handleChatEvent(d.nickname, d.comment || d.text, d.userId); });
    socket.on('comment', function (d) { handleChatEvent(d.nickname, d.comment || d.text, d.userId); });
    socket.on('like', function (d) { handleLikeOrSocial(d.nickname, d.userId, 24); });
    socket.on('follow', function (d) { handleLikeOrSocial(d.nickname, d.userId, 45); });
    socket.on('share', function (d) { handleLikeOrSocial(d.nickname, d.userId, 45); });
    socket.on('tug_gift', function (d) { handleGift(d); });

    var connBtn = document.getElementById('mConnectBtn');
    if (connBtn) {
      connBtn.onclick = function () {
        var u = document.getElementById('mUsernameInput').value.trim();
        socket.emit('set_username', u);
        if (statusBadge) statusBadge.textContent = u ? '@' + u + ' bağlanıyor...' : 'Test modu';
      };
    }
  }

  function getMapBox() {
    var topY = 194;
    var bottomY = height - 92;
    var mapW = width - 18;
    var mapH = Math.max(180, bottomY - topY);
    return { x: 9, y: topY, w: mapW, h: mapH };
  }

  // Hafif 3D perspektif ve yükseklik (z: 0 = zemin, pozitif = yukarı kabartma)
  function toScreen3D(nx, ny, z, box) {
    var px = nx - 0.5;
    var py = ny - 0.5;
    var persp = 1 - py * 0.08;
    var sx = box.x + (0.5 + px * persp) * box.w;
    var sy = box.y + (0.5 + py * 0.94) * box.h - (z || 0);
    return { x: sx, y: sy };
  }

  function draw() {
    if (!ctx) return;
    var now = Date.now();
    if (roundOver && autoResetAt > 0 && now >= autoResetAt) {
      resetGame();
      now = Date.now();
    }

    runBotBattle(now);

    var rem = Math.max(0, Math.ceil((roundEndAt - now) / 1000));
    if (!roundOver && rem <= 0) {
      roundOver = true;
      autoResetAt = now + 16000;
      var bestPlate = 34;
      var bestCount = 0;
      for (var p = 1; p <= 81; p++) {
        var cnt = getEmpireCount(p);
        if (cnt > bestCount) { bestCount = cnt; bestPlate = p; }
      }
      var winP = provinces[bestPlate - 1];
      winnerBanner = '🏆 ŞAMPİYON: ' + winP.plate + ' ' + winP.name.toUpperCase() + ' (' + bestCount + ' İL)';
      pushMergedEvent('win_time', winnerBanner, winP.color);
    }

    var mm = Math.floor(rem / 60);
    var ss = rem % 60;
    if (timerPill) {
      timerPill.textContent = '⏱ ' + (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss + ' • 81 İL MEMLEKET SAVAŞI';
    }

    updateRankings();
    shake = Math.max(0, shake - 0.85);

    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Derin Okyanus & Atmosfer Arka Planı
    var bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#071733');
    bgGrad.addColorStop(0.55, '#040d1e');
    bgGrad.addColorStop(1, '#020611');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-20, -20, width + 40, height + 40);

    var box = getMapBox();
    var reliefDepth = 10;

    // 1) 3D Ekstrüzyon Taban Duvarı (Türkiye'nin alt kalınlığı)
    ctx.save();
    ctx.beginPath();
    for (var bIdx = 0; bIdx < TURKEY_OUTLINE.length; bIdx++) {
      var bPt = toScreen3D(TURKEY_OUTLINE[bIdx][0], TURKEY_OUTLINE[bIdx][1], -reliefDepth, box);
      if (bIdx === 0) ctx.moveTo(bPt.x, bPt.y);
      else ctx.lineTo(bPt.x, bPt.y);
    }
    ctx.closePath();
    ctx.fillStyle = '#0f223d';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // 2) 3D Kabartmalı İl Poligonları
    for (var i = 0; i < provinces.length; i++) {
      var pr = provinces[i];
      pr.flash = Math.max(0, pr.flash - 0.06);
      if (!pr.polygon || pr.polygon.length < 3) continue;

      var elev = pr.flash > 0.15 ? 4 : 0;
      ctx.beginPath();
      for (var k = 0; k < pr.polygon.length; k++) {
        var pt = toScreen3D(pr.polygon[k][0], pr.polygon[k][1], elev, box);
        if (k === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.closePath();

      // 3D üst ışık gradyanı
      var pCenter = toScreen3D(pr.nx, pr.ny, elev, box);
      var tileGrad = ctx.createRadialGradient(pCenter.x - 4, pCenter.y - 4, 1, pCenter.x, pCenter.y, 26);
      tileGrad.addColorStop(0, pr.flash > 0.25 ? '#ffffff' : pr.color);
      tileGrad.addColorStop(1, 'rgba(15, 23, 42, 0.58)');

      ctx.save();
      ctx.globalAlpha = pr.flash > 0.2 ? 0.92 : 0.66;
      ctx.fillStyle = tileGrad;
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // 3D dış hat kenar çizgisi
    ctx.beginPath();
    for (var oIdx = 0; oIdx < TURKEY_OUTLINE.length; oIdx++) {
      var oPt = toScreen3D(TURKEY_OUTLINE[oIdx][0], TURKEY_OUTLINE[oIdx][1], 0, box);
      if (oIdx === 0) ctx.moveTo(oPt.x, oPt.y);
      else ctx.lineTo(oPt.x, oPt.y);
    }
    ctx.closePath();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 3) İl Merkezleri + Plaka + Canlı Asker Sayısı
    var nodeR = Math.max(8, Math.min(11, width / 34));
    for (var j = 0; j < provinces.length; j++) {
      var prov = provinces[j];
      var pos = toScreen3D(prov.nx, prov.ny, 2, box);

      // Gölge
      ctx.beginPath();
      ctx.arc(pos.x, pos.y + 2.5, nodeR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
      ctx.fill();

      // Düğme
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, nodeR, 0, Math.PI * 2);
      ctx.fillStyle = prov.flash > 0.25 ? '#ffffff' : prov.color;
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      if (prov.shield > 0) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, nodeR + 3.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 8px system-ui, sans-serif';
      ctx.fillStyle = '#040812';
      ctx.fillText(String(prov.plate), pos.x, pos.y + 0.5);

      var badgeLabel = '🪖' + prov.soldiers;
      ctx.font = '800 7.2px system-ui, sans-serif';
      var bw = ctx.measureText(badgeLabel).width + 6;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
      ctx.fillRect(pos.x - bw * 0.5, pos.y + nodeR + 1, bw, 9.2);
      ctx.fillStyle = '#fde047';
      ctx.fillText(badgeLabel, pos.x, pos.y + nodeR + 5.8);
    }

    // 4) Gerçekçi Balistik Yaylar, Duman İzleri ve Füzeler
    for (var m = projectiles.length - 1; m >= 0; m--) {
      var pj = projectiles[m];
      pj.frame += 1;
      if (pj.frame < 0) continue;
      var t = Math.min(1, pj.frame / pj.maxFrames);
      var pFrom = toScreen3D(pj.sx, pj.sy, 2, box);
      var pTo = toScreen3D(pj.tx, pj.ty, 2, box);

      // Balistik yörünge yayı & duman izi
      ctx.save();
      ctx.strokeStyle = pj.isMajor ? 'rgba(251, 146, 60, 0.45)' : 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = pj.isMajor ? 3 : 1.5;
      ctx.beginPath();
      var steps = 12;
      for (var st = 0; st <= steps; st++) {
        var frac = (st / steps) * t;
        var bx = pFrom.x + (pTo.x - pFrom.x) * frac;
        var by = pFrom.y + (pTo.y - pFrom.y) * frac - Math.sin(frac * Math.PI) * pj.arc;
        if (st === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      ctx.stroke();
      ctx.restore();

      var cx = pFrom.x + (pTo.x - pFrom.x) * t;
      var cy = pFrom.y + (pTo.y - pFrom.y) * t - Math.sin(t * Math.PI) * pj.arc;

      // Mermi / Füze gövdesi
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, pj.isMajor ? 5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, pj.isMajor ? 8 : 5, 0, Math.PI * 2);
      ctx.fillStyle = pj.color;
      ctx.globalAlpha = 0.65;
      ctx.fill();
      ctx.restore();

      if (pj.frame >= pj.maxFrames) {
        projectiles.splice(m, 1);
        var targetP = provinces[pj.targetPlate - 1];
        if (targetP && targetP.ownerPlate !== pj.attackerPlate) {
          var dmg = pj.dmg;
          if (targetP.shield > 0) {
            var abs = Math.min(targetP.shield, dmg);
            targetP.shield -= abs;
            dmg -= abs;
          }
          targetP.hp -= dmg;
          targetP.flash = 0.95;
          spawnRealisticExplosion(pTo.x, pTo.y, pj.weaponType);

          if (targetP.hp <= 0) {
            conquerProvince(targetP, pj.attackerPlate, pj.commander);
            if (pj.commander) {
              var atkP = provinces[pj.attackerPlate - 1];
              pushMergedEvent(
                'conq_' + pj.attackerPlate + '_' + targetP.plate,
                '⚔️ ' + pj.commander + ' (' + atkP.name + ') → ' + targetP.plate + ' ' + targetP.name + ' fethetti!',
                atkP.color
              );
            }
          }
          if (pj.isMajor) {
            shake = Math.min(16, shake + 7);
            playFx(160, 48, 0.2, 'sawtooth');
          }
        }
      }
    }

    // 5) Şok Dalgası Halkaları & Nükleer Işık Sütunu
    for (var ex = explosions.length - 1; ex >= 0; ex--) {
      var ep = explosions[ex];
      ep.r += (ep.maxR - ep.r) * 0.24;
      ep.life -= 1;
      if (ep.life <= 0) { explosions.splice(ex, 1); continue; }
      var alpha = ep.life / ep.maxLife;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ep.isNuke ? '#fef08a' : '#fb923c';
      ctx.lineWidth = ep.isNuke ? 4 : 2.5;
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, ep.r, 0, Math.PI * 2);
      ctx.stroke();

      if (ep.isNuke) {
        var beamGrad = ctx.createLinearGradient(ep.x, ep.y - 120, ep.x, ep.y);
        beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0)');
        beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0.75)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(ep.x - 10, ep.y - 120, 20, 120);
      }
      ctx.restore();
    }

    // 6) Kıvılcım ve Duman Parçacıkları
    for (var ptIdx = particles.length - 1; ptIdx >= 0; ptIdx--) {
      var ptObj = particles[ptIdx];
      ptObj.x += ptObj.vx;
      ptObj.y += ptObj.vy;
      if (!ptObj.isSmoke) ptObj.vy += 0.12;
      ptObj.life -= 1;
      if (ptObj.life <= 0) { particles.splice(ptIdx, 1); continue; }

      ctx.save();
      ctx.globalAlpha = Math.max(0, ptObj.life / ptObj.maxLife);
      ctx.fillStyle = ptObj.color;
      ctx.beginPath();
      ctx.arc(ptObj.x, ptObj.y, ptObj.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7) Haritada en fazla 3 isim balonu
    for (var b = nameBalloons.length - 1; b >= 0; b--) {
      var bl = nameBalloons[b];
      bl.life -= 1;
      if (bl.life <= 0) { nameBalloons.splice(b, 1); continue; }
      var bp = provinces[bl.plate - 1];
      if (!bp) continue;
      var bPos = toScreen3D(bp.nx, bp.ny, 4, box);
      ctx.save();
      ctx.globalAlpha = Math.min(1, bl.life / 25);
      ctx.font = '800 9px system-ui, sans-serif';
      var tw = ctx.measureText(bl.text).width + 10;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.fillRect(bPos.x - tw * 0.5, bPos.y - nodeR - 18, tw, 13);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'center';
      ctx.fillText(bl.text, bPos.x, bPos.y - nodeR - 11.5);
      ctx.restore();
    }

    // 8) Zafer Ekranı
    if (roundOver && winnerBanner) {
      var zw = Math.min(width - 24, 330);
      var zx = (width - zw) * 0.5;
      var zy = height * 0.5 - 48;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.96)';
      ctx.fillRect(zx, zy, zw, 96);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.strokeRect(zx, zy, zw, 96);
      ctx.textAlign = 'center';
      ctx.font = '900 13.5px system-ui, sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText(winnerBanner, width * 0.5, zy + 32);
      var secNext = Math.max(0, Math.ceil((autoResetAt - now) / 1000));
      ctx.font = '700 11.5px system-ui, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('Yeni 81 İl savaşı ' + secNext + ' sn içinde...', width * 0.5, zy + 64);
    }

    ctx.restore();
    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
})();
