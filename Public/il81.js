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
    [1, 'Adana', 0.49, 0.77], [2, 'Adıyaman', 0.64, 0.68], [3, 'Afyonkarahisar', 0.25, 0.54],
    [4, 'Ağrı', 0.89, 0.44], [5, 'Amasya', 0.50, 0.27], [6, 'Ankara', 0.36, 0.43],
    [7, 'Antalya', 0.26, 0.79], [8, 'Artvin', 0.82, 0.18], [9, 'Aydın', 0.11, 0.68],
    [10, 'Balıkesir', 0.12, 0.39], [11, 'Bilecik', 0.23, 0.34], [12, 'Bingöl', 0.76, 0.51],
    [13, 'Bitlis', 0.84, 0.57], [14, 'Bolu', 0.31, 0.29], [15, 'Burdur', 0.22, 0.71],
    [16, 'Bursa', 0.18, 0.35], [17, 'Çanakkale', 0.06, 0.36], [18, 'Çankırı', 0.41, 0.31],
    [19, 'Çorum', 0.46, 0.32], [20, 'Denizli', 0.18, 0.67], [21, 'Diyarbakır', 0.74, 0.64],
    [22, 'Edirne', 0.05, 0.17], [23, 'Elazığ', 0.69, 0.56], [24, 'Erzincan', 0.70, 0.43],
    [25, 'Erzurum', 0.80, 0.36], [26, 'Eskişehir', 0.27, 0.43], [27, 'Gaziantep', 0.59, 0.79],
    [28, 'Giresun', 0.65, 0.26], [29, 'Gümüşhane', 0.70, 0.31], [30, 'Hakkari', 0.94, 0.68],
    [31, 'Hatay', 0.53, 0.90], [32, 'Isparta', 0.26, 0.67], [33, 'Mersin', 0.40, 0.82],
    [34, 'İstanbul', 0.16, 0.21], [35, 'İzmir', 0.08, 0.58], [36, 'Kars', 0.89, 0.26],
    [37, 'Kastamonu', 0.41, 0.20], [38, 'Kayseri', 0.50, 0.56], [39, 'Kırklareli', 0.08, 0.13],
    [40, 'Kırşehir', 0.43, 0.48], [41, 'Kocaeli', 0.21, 0.24], [42, 'Konya', 0.36, 0.64],
    [43, 'Kütahya', 0.20, 0.45], [44, 'Malatya', 0.62, 0.59], [45, 'Manisa', 0.12, 0.52],
    [46, 'Kahramanmaraş', 0.56, 0.69], [47, 'Mardin', 0.78, 0.73], [48, 'Muğla', 0.13, 0.78],
    [49, 'Muş', 0.81, 0.50], [50, 'Nevşehir', 0.45, 0.54], [51, 'Niğde', 0.45, 0.65],
    [52, 'Ordu', 0.60, 0.24], [53, 'Rize', 0.77, 0.21], [54, 'Sakarya', 0.24, 0.26],
    [55, 'Samsun', 0.53, 0.21], [56, 'Siirt', 0.84, 0.64], [57, 'Sinop', 0.47, 0.16],
    [58, 'Sivas', 0.58, 0.44], [59, 'Tekirdağ', 0.09, 0.21], [60, 'Tokat', 0.55, 0.32],
    [61, 'Trabzon', 0.73, 0.23], [62, 'Tunceli', 0.71, 0.49], [63, 'Şanlıurfa', 0.67, 0.76],
    [64, 'Uşak', 0.18, 0.55], [65, 'Van', 0.91, 0.56], [66, 'Yozgat', 0.47, 0.42],
    [67, 'Zonguldak', 0.32, 0.21], [68, 'Aksaray', 0.41, 0.56], [69, 'Bayburt', 0.74, 0.33],
    [70, 'Karaman', 0.37, 0.75], [71, 'Kırıkkale', 0.40, 0.41], [72, 'Batman', 0.79, 0.64],
    [73, 'Şırnak', 0.86, 0.69], [74, 'Bartın', 0.35, 0.18], [75, 'Ardahan', 0.87, 0.19],
    [76, 'Iğdır', 0.94, 0.35], [77, 'Yalova', 0.18, 0.28], [78, 'Karabük', 0.36, 0.23],
    [79, 'Kilis', 0.56, 0.83], [80, 'Osmaniye', 0.52, 0.78], [81, 'Düzce', 0.28, 0.25]
  ];

  var PALETTE = [
    '#e11d48', '#2563eb', '#16a34a', '#d97706', '#9333ea',
    '#0891b2', '#db2777', '#65a30d', '#ea580c', '#4f46e5',
    '#0d9488', '#c026d3', '#dc2626', '#0284c7', '#15803d'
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

  var GEOJSON_SOURCES = [
    'https://raw.githubusercontent.com/cihadturhan/tr-geojson/master/geo/tr-cities-utf8.json',
    'https://raw.githubusercontent.com/alpers/Turkey-Maps-GeoJSON/master/tr-cities-utf8.json',
    'https://cdn.jsdelivr.net/gh/cihadturhan/tr-geojson@master/geo/tr-cities-utf8.json'
  ];

  var provinces = [];
  var geoLoaded = false;
  var userHomePlate = {};
  var userContribCount = {};
  var userLastHitTs = {};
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

  var REINFORCEMENT_INTERVAL_MS = 6000;
  var lastReinforceTick = Date.now();

  function normTr(s) {
    return String(s || '')
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/[^a-z0-9]/g, '')
      .trim();
  }

  function plateColor(plate) {
    return PALETTE[plate % PALETTE.length];
  }

  function hexToRgb(hex) {
    var clean = String(hex || '#2563eb').replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var n = parseInt(clean, 16);
    if (isNaN(n)) return { r: 37, g: 99, b: 235 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function lerpColorHex(fromHex, toHex, t) {
    var c1 = hexToRgb(fromHex);
    var c2 = hexToRgb(toHex);
    var cl = Math.max(0, Math.min(1, t));
    var r = Math.round(c1.r + (c2.r - c1.r) * cl);
    var g = Math.round(c1.g + (c2.g - c1.g) * cl);
    var b = Math.round(c1.b + (c2.b - c1.b) * cl);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function buildFallbackHex(cx, cy) {
    var rx = 0.032;
    var ry = 0.044;
    var pts = [];
    for (var a = 0; a < 6; a++) {
      var ang = (Math.PI / 3) * a + Math.PI / 6;
      pts.push([cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry]);
    }
    return [pts];
  }

  function buildProvinces() {
    provinces = PROVINCES_RAW.map(function (item) {
      var p = item[0];
      var col = plateColor(p);
      return {
        plate: p,
        name: item[1],
        norm: normTr(item[1]),
        nx: item[2],
        ny: item[3],
        ownerPlate: p,
        color: col,
        prevColor: col,
        colorBlend: 1,
        hp: 90,
        maxHp: 90,
        shield: 0,
        folkPower: 0,
        soldiers: 1,
        flash: 0,
        neighbors: [],
        rings: buildFallbackHex(item[2], item[3])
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
  }
  buildProvinces();

  function applyGeoJsonData(geo) {
    if (!geo || !Array.isArray(geo.features)) return false;

    var minLon = 999, maxLon = -999, minLat = 999, maxLat = -999;
    geo.features.forEach(function (f) {
      if (!f || !f.geometry) return;
      var polys = f.geometry.type === 'Polygon'
        ? [f.geometry.coordinates]
        : (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []);
      polys.forEach(function (poly) {
        poly.forEach(function (ring) {
          ring.forEach(function (pt) {
            if (pt[0] < minLon) minLon = pt[0];
            if (pt[0] > maxLon) maxLon = pt[0];
            if (pt[1] < minLat) minLat = pt[1];
            if (pt[1] > maxLat) maxLat = pt[1];
          });
        });
      });
    });

    if (maxLon <= minLon || maxLat <= minLat) return false;
    var spanLon = maxLon - minLon;
    var spanLat = maxLat - minLat;

    var matched = 0;
    geo.features.forEach(function (f) {
      var props = f.properties || {};
      var rawName = props.name || props.NAME_1 || props.il_adi || props.province || '';
      var rawPlate = Number(props.number || props.plate || props.plaka || props.id || 0);
      var nName = normTr(rawName);

      var target = null;
      if (rawPlate >= 1 && rawPlate <= 81) {
        target = provinces[rawPlate - 1];
      }
      if (!target && nName) {
        for (var i = 0; i < provinces.length; i++) {
          if (provinces[i].norm === nName || nName.indexOf(provinces[i].norm) !== -1 || provinces[i].norm.indexOf(nName) !== -1) {
            target = provinces[i];
            break;
          }
        }
      }
      if (!target || !f.geometry) return;

      var polys = f.geometry.type === 'Polygon'
        ? [f.geometry.coordinates]
        : (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []);

      var normRings = [];
      var largestRingPts = -1;
      var bestCx = target.nx, bestCy = target.ny;

      polys.forEach(function (poly) {
        if (!poly || !poly[0]) return;
        var outer = poly[0];
        var ringNorm = [];
        var rSumX = 0, rSumY = 0;
        for (var k = 0; k < outer.length; k++) {
          var nx = (outer[k][0] - minLon) / spanLon;
          var ny = 1 - (outer[k][1] - minLat) / spanLat;
          ringNorm.push([nx, ny]);
          rSumX += nx;
          rSumY += ny;
        }
        if (ringNorm.length >= 3) {
          normRings.push(ringNorm);
          if (ringNorm.length > largestRingPts) {
            largestRingPts = ringNorm.length;
            bestCx = rSumX / ringNorm.length;
            bestCy = rSumY / ringNorm.length;
          }
        }
      });

      if (normRings.length > 0) {
        target.rings = normRings;
        target.nx = bestCx;
        target.ny = bestCy;
        matched++;
      }
    });

    if (matched >= 70) {
      geoLoaded = true;
      if (statusBadge) statusBadge.textContent = '81 İl Gerçek GeoJSON Aktif';
      return true;
    }
    return false;
  }

  function loadRealTurkeyGeoJson(idx) {
    if (idx >= GEOJSON_SOURCES.length) return;
    fetch(GEOJSON_SOURCES[idx])
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        if (!applyGeoJsonData(data)) {
          loadRealTurkeyGeoJson(idx + 1);
        }
      })
      .catch(function () {
        loadRealTurkeyGeoJson(idx + 1);
      });
  }
  loadRealTurkeyGeoJson(0);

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
      if (eventLog.length > 3) eventLog.length = 3;
    }
    if (!eventsListEl) return;
    eventsListEl.innerHTML = eventLog.slice(0, 3).map(function (ev) {
      var suffix = ev.count > 1 ? ' (×' + ev.count + ')' : '';
      return '<div class="event-item" style="border-left-color:' + ev.color + '">' +
        String(ev.text + suffix).replace(/</g, '&lt;') +
        '</div>';
    }).join('');
  }

  function getViewerBadge(uKey, isFirstJoin, now) {
    var cnt = userContribCount[uKey] || 1;
    var prevTs = userLastHitTs[uKey] || 0;
    var isRapid = prevTs > 0 && (now - prevTs) <= 1800;

    if (isRapid) return '⚡ Hızlı Akın';
    if (isFirstJoin && cnt <= 1) return '🆕 Memleket Selamı';
    if (cnt >= 15) return '🔥 Efsane (' + cnt + ')';
    if (cnt >= 7) return '⭐ Kıdemli (' + cnt + ')';
    if (cnt >= 3) return '🎖️ Gazi (' + cnt + ')';
    return '🪖 Asker';
  }

  function addMapBalloon(plate, nickname, uKey, isFirstJoin) {
    var prov = provinces[plate - 1];
    if (!prov) return;
    var now = Date.now();
    var badge = getViewerBadge(uKey, isFirstJoin, now);
    userLastHitTs[uKey] = now;

    nameBalloons = nameBalloons.filter(function (item) { return item.uKey !== uKey; });
    nameBalloons.unshift({
      uKey: uKey,
      plate: plate,
      text: badge + ' • ' + nickname + ' (' + prov.name + ')',
      life: 110,
      maxLife: 110
    });
    if (nameBalloons.length > 2) nameBalloons.length = 2;
  }

  function spawnRealisticExplosion(x, y, weaponType) {
    var isNuke = weaponType === 'sparkle';
    var isMajor = weaponType === 'doughnut' || weaponType === 'singing' || weaponType === 'rosa' || isNuke;

    explosions.push({
      x: x,
      y: y,
      r: 3,
      maxR: isNuke ? 42 : (isMajor ? 24 : 13),
      isNuke: isNuke,
      life: isNuke ? 30 : 18,
      maxLife: isNuke ? 30 : 18
    });

    var pCount = isNuke ? 26 : (isMajor ? 14 : 7);
    for (var i = 0; i < pCount; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = (isNuke ? 2.0 : 1.0) + Math.random() * (isMajor ? 3.2 : 1.8);
      var isSmoke = i % 3 === 0;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isSmoke ? 0.8 : 0.2),
        size: isSmoke ? (3.5 + Math.random() * 3.5) : (1.8 + Math.random() * 2.2),
        color: isSmoke ? '#cbd5e1' : (isNuke ? '#fef08a' : (i % 2 === 0 ? '#fb923c' : '#fde047')),
        isSmoke: isSmoke,
        life: isSmoke ? 26 : 18,
        maxLife: isSmoke ? 26 : 18
      });
    }
  }

  function parseCityFromComment(rawText) {
    var text = String(rawText || '').trim();
    if (!text) return null;
    var lower = String(text)
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .trim();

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

  function getEmpireSoldiers(ownerPlate) {
    var total = 0;
    for (var i = 0; i < provinces.length; i++) {
      if (provinces[i].ownerPlate === ownerPlate) {
        total += Math.max(1, provinces[i].soldiers);
      }
    }
    return Math.max(1, total);
  }

  function computeAttackDamage(attackerOwnerPlate, baseDmg) {
    var atkSoldiers = getEmpireSoldiers(attackerOwnerPlate);
    var soldierFactor = 0.35 + Math.sqrt(atkSoldiers) * 0.45;
    return Math.round(baseDmg * soldierFactor);
  }

  function getProvinceDefenseHp(prov) {
    var s = Math.max(1, prov.soldiers);
    return 90 + (s - 1) * 45;
  }

  function runTimedReinforcements(now) {
    if (roundOver) return;
    if (now - lastReinforceTick < REINFORCEMENT_INTERVAL_MS) return;
    lastReinforceTick = now;

    var boostedAny = false;
    for (var i = 0; i < provinces.length; i++) {
      var p = provinces[i];
      if (p.soldiers < 12) {
        p.soldiers += 1;
        p.maxHp = getProvinceDefenseHp(p);
        p.hp = Math.min(p.maxHp, p.hp + 20);
        boostedAny = true;
      }
    }
    if (boostedAny) {
      pushMergedEvent('reinf_tick', '🌾 İkmal Dalgaları: Tüm illere +1 takviye asker ulaştı!', '#34d399');
    }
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

    var atkSoldiers = getEmpireSoldiers(newOwnerPlate);
    var defSoldiers = Math.max(1, targetProv.soldiers);
    if (atkSoldiers < defSoldiers) {
      targetProv.hp = Math.max(18, Math.round(getProvinceDefenseHp(targetProv) * 0.2));
      return;
    }

    targetProv.prevColor = targetProv.color;
    targetProv.ownerPlate = newOwnerPlate;
    targetProv.color = plateColor(newOwnerPlate);
    targetProv.colorBlend = 0;
    targetProv.soldiers = Math.max(1, Math.min(targetProv.soldiers, Math.max(1, atkSoldiers - 1)));
    targetProv.maxHp = getProvinceDefenseHp(targetProv);
    targetProv.hp = targetProv.maxHp;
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
      var atkPower = getEmpireSoldiers(attackerOwnerPlate);
      if (atkPower < homeProv.soldiers) {
        pushMergedEvent('revolt_fail_' + attackerOwnerPlate, '🛡️ ' + homeProv.plate + ' ' + homeProv.name + ' asker sayısıyla ayaklanmayı püskürttü!', homeProv.color);
        return;
      }
      homeProv.prevColor = homeProv.color;
      homeProv.ownerPlate = attackerOwnerPlate;
      homeProv.color = plateColor(attackerOwnerPlate);
      homeProv.colorBlend = 0;
      homeProv.soldiers += 2;
      homeProv.maxHp = getProvinceDefenseHp(homeProv);
      homeProv.hp = homeProv.maxHp;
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
        myOwned[s].soldiers += 1;
        myOwned[s].maxHp = getProvinceDefenseHp(myOwned[s]);
        myOwned[s].hp = Math.min(myOwned[s].maxHp, myOwned[s].hp + 45);
        myOwned[s].flash = 0.8;
      }
      playFx(480, 880, 0.18, 'sine');
      var shMsg = '🛡️ ' + commanderName + ' • ' + homeProv.name + ' imparatorluğuna kalkan açtı!';
      pushMergedEvent('shield_' + attackerOwnerPlate, shMsg, '#38bdf8');
      showStrikeWindow('🛡️ İL KALKANI', commanderName, homeProv.name + ' sınırlarına +45 Kalkan ve +1 Asker!');
      return;
    }

    var specs = {
      rose: { title: '🌹 TOPÇU ATEŞİ', hits: 1, dmg: 55, arc: 20, color: '#fbbf24' },
      rosa: { title: '💣 HAVAN SALVOSU', hits: 2, dmg: 80, arc: 36, color: '#fb923c' },
      doughnut: { title: '🚀 BALİSTİK FÜZE', hits: 2, dmg: 115, arc: 52, color: '#f97316' },
      singing: { title: '✈️ HAVA FİLOSU', hits: 4, dmg: 105, arc: 16, color: '#38bdf8' },
      sparkle: { title: '☢️ NÜKLEER DARBE', hits: 6, dmg: 175, arc: 68, color: '#fef08a' }
    };
    var cfg = specs[weaponType] || specs.rose;

    var firstPair = findBorderTarget(attackerOwnerPlate);
    if (!firstPair) return;

    var scaledDmg = computeAttackDamage(attackerOwnerPlate, cfg.dmg);

    for (var h = 0; h < cfg.hits; h++) {
      var pair = h === 0 ? firstPair : (findBorderTarget(attackerOwnerPlate) || firstPair);
      projectiles.push({
        sx: pair.from.nx,
        sy: pair.from.ny,
        tx: pair.to.nx,
        ty: pair.to.ny,
        targetPlate: pair.to.plate,
        attackerPlate: attackerOwnerPlate,
        dmg: scaledDmg,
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

    var isFirstJoin = !userHomePlate[userKey];
    userHomePlate[userKey] = plate;
    userContribCount[userKey] = (userContribCount[userKey] || 0) + 1;

    prov.soldiers += 1;
    prov.maxHp = getProvinceDefenseHp(prov);
    prov.hp = Math.min(prov.maxHp, prov.hp + 40);
    prov.folkPower = Math.min(100, prov.folkPower + 28);
    prov.flash = 0.6;

    addMapBalloon(plate, nickname, userKey, isFirstJoin);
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
      userContribCount[uKey] = (userContribCount[uKey] || 0) + 1;
      var myP = provinces[userHomePlate[uKey] - 1];
      if (myP) {
        myP.soldiers += 1;
        myP.maxHp = getProvinceDefenseHp(myP);
        myP.hp = Math.min(myP.maxHp, myP.hp + 30);
        myP.folkPower = Math.min(100, myP.folkPower + 18);
        addMapBalloon(myP.plate, name, uKey, false);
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
      return;
    }

    userContribCount[uKey] = (userContribCount[uKey] || 0) + 1;
    var prov = provinces[plate - 1];
    if (!prov) return;
    prov.folkPower += (boost || 22);
    addMapBalloon(plate, name, uKey, false);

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
    userContribCount[uKey] = (userContribCount[uKey] || 0) + Math.max(1, Number(d.count) || 1);
    var prov = provinces[plate - 1];
    if (prov) {
      prov.soldiers += Math.max(1, Number(d.count) || 1);
      prov.maxHp = getProvinceDefenseHp(prov);
      prov.hp = prov.maxHp;
    }
    addMapBalloon(plate, name, uKey, false);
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

    var eligible = provinces.filter(function (p) { return p.soldiers >= 2; });
    var attackerProv = eligible.length > 0
      ? eligible[Math.floor(Math.random() * eligible.length)]
      : provinces[Math.floor(Math.random() * provinces.length)];

    var pair = findBorderTarget(attackerProv.ownerPlate);
    if (!pair) return;

    var botDmg = computeAttackDamage(attackerProv.ownerPlate, 32);

    projectiles.push({
      sx: pair.from.nx,
      sy: pair.from.ny,
      tx: pair.to.nx,
      ty: pair.to.ny,
      targetPlate: pair.to.plate,
      attackerPlate: attackerProv.ownerPlate,
      dmg: botDmg,
      weaponType: 'rose',
      arc: 16,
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
    for (var i = 0; i < provinces.length; i++) {
      var col = plateColor(provinces[i].plate);
      provinces[i].ownerPlate = provinces[i].plate;
      provinces[i].color = col;
      provinces[i].prevColor = col;
      provinces[i].colorBlend = 1;
      provinces[i].soldiers = 1;
      provinces[i].maxHp = getProvinceDefenseHp(provinces[i]);
      provinces[i].hp = provinces[i].maxHp;
      provinces[i].shield = 0;
      provinces[i].folkPower = 0;
      provinces[i].flash = 0;
    }
    userContribCount = {};
    userLastHitTs = {};
    commanderScores = {};
    projectiles = [];
    explosions = [];
    particles = [];
    nameBalloons = [];
    eventLog = [];
    roundOver = false;
    winnerBanner = '';
    autoResetAt = 0;
    lastReinforceTick = Date.now();
    roundEndAt = Date.now() + roundSec * 1000;
    if (eventsListEl) eventsListEl.innerHTML = '<div class="event-item">Yeni 81 İl savaşı başladı!</div>';
    if (strikePopup) strikePopup.classList.remove('show');
    if (statusBadge) statusBadge.textContent = geoLoaded ? '81 İl Gerçek GeoJSON Aktif' : 'Yeni 81 İl haritası başladı';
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
    var topY = 252;
    var mapW = Math.min(width - 28, 316);
    var desiredH = Math.round(mapW * 0.54);
    var maxAllowedH = Math.max(140, height - topY - 210);
    var mapH = Math.min(desiredH, maxAllowedH);
    var mapX = (width - mapW) * 0.5;
    return { x: mapX, y: topY, w: mapW, h: mapH };
  }

  function toScreen3D(nx, ny, z, box) {
    var px = nx - 0.5;
    var py = ny - 0.5;
    var persp = 1 - py * 0.08;
    var sx = box.x + (0.5 + px * persp) * box.w;
    var sy = box.y + (0.5 + py * 0.92) * box.h - (z || 0);
    return { x: sx, y: sy };
  }

  // Poligonu kendi merkezine doğru hafifçe çekerek komşu sınırlar arasında boşluk bırakır
  function getSeparatedPoint(nx, ny, cx, cy, gapFactor) {
    return [
      cx + (nx - cx) * gapFactor,
      cy + (ny - cy) * gapFactor
    ];
  }

  function draw() {
    if (!ctx) return;
    var now = Date.now();
    if (roundOver && autoResetAt > 0 && now >= autoResetAt) {
      resetGame();
      now = Date.now();
    }

    runTimedReinforcements(now);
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

    var bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#071733');
    bgGrad.addColorStop(0.55, '#040d1e');
    bgGrad.addColorStop(1, '#020611');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(-20, -20, width + 40, height + 40);

    var box = getMapBox();
    var gapFactor = 0.985;

    var empireSizes = {};
    var topLeaderPlate = 0;
    var topLeaderCount = 1;
    for (var es = 0; es < provinces.length; es++) {
      var owPl = provinces[es].ownerPlate;
      empireSizes[owPl] = (empireSizes[owPl] || 0) + 1;
      if (empireSizes[owPl] > topLeaderCount) {
        topLeaderCount = empireSizes[owPl];
        topLeaderPlate = owPl;
      }
    }

    // 1) 3D Kabartma Alt Gölge Katmanı (ayrık sınırlarla)
    ctx.save();
    ctx.fillStyle = '#091426';
    for (var sIdx = 0; sIdx < provinces.length; sIdx++) {
      var sp = provinces[sIdx];
      if (!sp.rings) continue;
      for (var sr = 0; sr < sp.rings.length; sr++) {
        var sRing = sp.rings[sr];
        ctx.beginPath();
        for (var sk = 0; sk < sRing.length; sk++) {
          var gPt = getSeparatedPoint(sRing[sk][0], sRing[sk][1], sp.nx, sp.ny, gapFactor);
          var sPt = toScreen3D(gPt[0], gPt[1], -5.5, box);
          if (sk === 0) ctx.moveTo(sPt.x, sPt.y);
          else ctx.lineTo(sPt.x, sPt.y);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();

    // 2) Ayrık Sınırlı 81 İl Poligonları
    for (var i = 0; i < provinces.length; i++) {
      var pr = provinces[i];
      pr.flash = Math.max(0, pr.flash - 0.06);
      if (pr.colorBlend < 1) {
        pr.colorBlend = Math.min(1, pr.colorBlend + 0.08);
      }
      if (!pr.rings) continue;

      var elev = pr.colorBlend < 1 ? (1 - pr.colorBlend) * 3.0 : (pr.flash > 0.15 ? 2.0 : 0);
      var smoothFill = pr.colorBlend < 1
        ? lerpColorHex(pr.prevColor, pr.color, pr.colorBlend)
        : pr.color;

      var empSize = empireSizes[pr.ownerPlate] || 1;
      var borderWidth = empSize >= 10 ? 1.55 : (empSize >= 4 ? 1.25 : 1.05);
      var borderColor = pr.shield > 0
        ? '#38bdf8'
        : 'rgba(2, 6, 23, 0.95)';

      for (var r = 0; r < pr.rings.length; r++) {
        var ring = pr.rings[r];
        ctx.beginPath();
        for (var k = 0; k < ring.length; k++) {
          var sep = getSeparatedPoint(ring[k][0], ring[k][1], pr.nx, pr.ny, gapFactor);
          var pt = toScreen3D(sep[0], sep[1], elev, box);
          if (k === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();

        ctx.fillStyle = pr.flash > 0.35 ? '#ffffff' : smoothFill;
        ctx.fill();

        ctx.strokeStyle = borderColor;
        ctx.lineWidth = pr.shield > 0 ? 1.85 : borderWidth;
        ctx.stroke();
      }
    }

    // 3) İl İçinde Temiz Plaka + Asker Sayısı
    for (var j = 0; j < provinces.length; j++) {
      var prov = provinces[j];
      var pos = toScreen3D(prov.nx, prov.ny, 1, box);
      var isCapitalOfLeader = topLeaderPlate > 0 && prov.plate === topLeaderPlate && topLeaderCount >= 3;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (isCapitalOfLeader) {
        ctx.font = '900 6.5px system-ui, sans-serif';
        ctx.fillText('👑', pos.x, pos.y - 8.5);
      }

      ctx.font = '900 6.6px system-ui, sans-serif';
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.96)';
      ctx.strokeText(String(prov.plate), pos.x, pos.y - 2.2);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(String(prov.plate), pos.x, pos.y - 2.2);

      ctx.font = '800 5.6px system-ui, sans-serif';
      ctx.lineWidth = 1.9;
      ctx.strokeText('🪖' + prov.soldiers, pos.x, pos.y + 3.6);
      ctx.fillStyle = '#fde047';
      ctx.fillText('🪖' + prov.soldiers, pos.x, pos.y + 3.6);
    }

    // 4) Balistik Yaylar ve Mermiler
    for (var m = projectiles.length - 1; m >= 0; m--) {
      var pj = projectiles[m];
      pj.frame += 1;
      if (pj.frame < 0) continue;
      var t = Math.min(1, pj.frame / pj.maxFrames);
      var pFrom = toScreen3D(pj.sx, pj.sy, 2, box);
      var pTo = toScreen3D(pj.tx, pj.ty, 2, box);

      ctx.save();
      ctx.strokeStyle = pj.isMajor ? 'rgba(251, 146, 60, 0.65)' : 'rgba(248, 250, 252, 0.4)';
      ctx.lineWidth = pj.isMajor ? 2.5 : 1.4;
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

      var cx = pFrom.x + (pTo.x - pFrom.x) * t;
      var cy = pFrom.y + (pTo.y - pFrom.y) * t - Math.sin(t * Math.PI) * pj.arc;

      ctx.beginPath();
      ctx.arc(cx, cy, pj.isMajor ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, pj.isMajor ? 7 : 4, 0, Math.PI * 2);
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
            if (pj.commander && targetP.ownerPlate === pj.attackerPlate) {
              var atkP = provinces[pj.attackerPlate - 1];
              pushMergedEvent(
                'conq_' + pj.attackerPlate + '_' + targetP.plate,
                '⚔️ ' + pj.commander + ' (' + atkP.plate + ' ' + atkP.name + ') → ' + targetP.plate + ' ' + targetP.name + ' fetih edildi!',
                atkP.color
              );
            }
          }
          if (pj.isMajor) {
            shake = Math.min(14, shake + 6);
            playFx(160, 48, 0.2, 'sawtooth');
          }
        }
      }
    }

    // 5) Şok Dalgası & Nükleer Işık Sütunu
    for (var ex = explosions.length - 1; ex >= 0; ex--) {
      var ep = explosions[ex];
      ep.r += (ep.maxR - ep.r) * 0.24;
      ep.life -= 1;
      if (ep.life <= 0) { explosions.splice(ex, 1); continue; }
      var alpha = ep.life / ep.maxLife;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ep.isNuke ? '#fef08a' : '#fb923c';
      ctx.lineWidth = ep.isNuke ? 3.5 : 2.2;
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, ep.r, 0, Math.PI * 2);
      ctx.stroke();

      if (ep.isNuke) {
        var beamGrad = ctx.createLinearGradient(ep.x, ep.y - 95, ep.x, ep.y);
        beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0)');
        beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0.75)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(ep.x - 8, ep.y - 95, 16, 95);
      }
      ctx.restore();
    }

    // 6) Parçacıklar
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

    // 7) Anında Görünür Rozet Etiketleri (plakaların üstünü kapatmayacak şekilde üst banda hizalı)
    for (var b = nameBalloons.length - 1; b >= 0; b--) {
      var bl = nameBalloons[b];
      bl.life -= 1;
      if (bl.life <= 0) { nameBalloons.splice(b, 1); continue; }
      var fadeRatio = bl.life > 20 ? 1 : (bl.life / 20);

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, fadeRatio));
      ctx.font = '800 8.5px system-ui, sans-serif';
      var tw = ctx.measureText(bl.text).width + 12;
      var bx = Math.max(10, Math.min(width - tw - 10, (width - tw) * 0.5));
      var by = box.y - 16 - (b * 15);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.96)';
      ctx.fillRect(bx, by, tw, 13);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(bx, by, tw, 13);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'left';
      ctx.fillText(bl.text, bx + 6, by + 9.5);
      ctx.restore();
    }

    // 8) Zafer Ekranı
    if (roundOver && winnerBanner) {
      var zw = Math.min(width - 24, 320);
      var zx = (width - zw) * 0.5;
      var zy = box.y + box.h * 0.5 - 44;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.96)';
      ctx.fillRect(zx, zy, zw, 90);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.strokeRect(zx, zy, zw, 90);
      ctx.textAlign = 'center';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText(winnerBanner, width * 0.5, zy + 30);
      var secNext = Math.max(0, Math.ceil((autoResetAt - now) / 1000));
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('Yeni 81 İl savaşı ' + secNext + ' sn içinde...', width * 0.5, zy + 60);
    }

    ctx.restore();
    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
})();
