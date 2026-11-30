(function () {
  var canvas = document.getElementById('arena');
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  var statusBadge = document.getElementById('bStatusBadge');
  var liveEventsList = document.getElementById('bLiveEventsList');

  var width = window.innerWidth || 360;
  var height = window.innerHeight || 640;

  var COLS = 36;
  var ROWS = 52;
  var TOTAL_PIXELS = COLS * ROWS;
  var grid = new Array(TOTAL_PIXELS);

  var leftPixels = TOTAL_PIXELS / 2;
  var rightPixels = TOTAL_PIXELS / 2;

  var roundSec = 180;
  var roundEndAt = Date.now() + roundSec * 1000;
  var autoResetAt = 0;
  var roundOver = false;
  var winnerText = '';
  var soundOn = true;
  var shake = 0;

  var playerScores = {};
  var eventItems = [];
  var projectiles = [];
  var beams = [];
  var sparks = [];
  var popups = [];

  var LEFT_PALETTE = ['#ef4444', '#dc2626', '#f87171'];
  var RIGHT_PALETTE = ['#3b82f6', '#2563eb', '#60a5fa'];

  function initGrid() {
    leftPixels = 0;
    rightPixels = 0;
    var mid = COLS / 2;
    for (var r = 0; r < ROWS; r++) {
      var jitter = ((r % 3) - 1);
      for (var c = 0; c < COLS; c++) {
        var idx = r * COLS + c;
        var team = c < (mid + jitter) ? 0 : 1;
        grid[idx] = {
          team: team,
          shade: (r + c) % 3,
          flash: 0
        };
        if (team === 0) leftPixels++;
        else rightPixels++;
      }
    }
  }
  initGrid();

  function resize() {
    if (!canvas || !ctx) return;
    width = window.innerWidth || 360;
    height = window.innerHeight || 640;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }
  resize();
  window.addEventListener('resize', resize);

  function getBoardRect() {
    var topMargin = 148;
    var bottomMargin = 142;
    var availW = Math.max(180, width - 24);
    var availH = Math.max(220, height - topMargin - bottomMargin);
    var cellSize = Math.max(4, Math.floor(Math.min(availW / COLS, availH / ROWS)));
    var boardW = cellSize * COLS;
    var boardH = cellSize * ROWS;
    var boardX = Math.floor((width - boardW) * 0.5);
    var boardY = Math.floor(topMargin + (availH - boardH) * 0.5);
    return { x: boardX, y: boardY, w: boardW, h: boardH, cell: cellSize };
  }

  function cellToScreen(c, r, board) {
    return {
      x: board.x + (c + 0.5) * board.cell,
      y: board.y + (r + 0.5) * board.cell
    };
  }

  var audioCtx = null;
  function playHit(power) {
    if (!soundOn) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    try {
      var osc = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(power >= 20 ? 180 : 360, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(75, audioCtx.currentTime + 0.14);
      g.gain.setValueAtTime(0.08, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.16);
    } catch (e) {}
  }

  function pushEvent(text, side) {
    eventItems.unshift({ text: text, side: side || '' });
    if (eventItems.length > 6) eventItems.length = 6;
    if (!liveEventsList) return;
    liveEventsList.innerHTML = eventItems.slice(0, 4).map(function (it) {
      var cls = it.side === 'left' ? 'is-left' : (it.side === 'right' ? 'is-right' : '');
      return '<div class="live-event-item ' + cls + '">' + String(it.text).replace(/</g, '&lt;') + '</div>';
    }).join('');
  }

  function addScore(name, pts) {
    if (!name) return;
    playerScores[name] = (playerScores[name] || 0) + pts;
  }

  function getTopPlayer() {
    var bestName = '';
    var bestVal = 0;
    var keys = Object.keys(playerScores);
    for (var i = 0; i < keys.length; i++) {
      if (playerScores[keys[i]] > bestVal) {
        bestVal = playerScores[keys[i]];
        bestName = keys[i];
      }
    }
    return bestName ? bestName + ' (' + bestVal + ' px)' : '—';
  }

  function spawnPixelSparks(x, y, color, count) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 1.2 + Math.random() * 4.2;
      sparks.push({
        x: x,
        y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        size: 3 + Math.floor(Math.random() * 4),
        color: color,
        life: 24 + Math.floor(Math.random() * 12)
      });
    }
  }

  function spawnPopup(x, y, text, color) {
    popups.push({
      x: x,
      y: y,
      text: text,
      color: color || '#fde047',
      life: 40
    });
  }

  function recountPixels() {
    var l = 0;
    for (var i = 0; i < TOTAL_PIXELS; i++) {
      if (grid[i].team === 0) l++;
    }
    leftPixels = l;
    rightPixels = TOTAL_PIXELS - l;
  }

  function checkEnd() {
    if (roundOver) return;
    recountPixels();
    if (leftPixels >= TOTAL_PIXELS) {
      roundOver = true;
      autoResetAt = Date.now() + 15000;
      winnerText = '🏆 SOL TAKIM TÜM PİKSELLERİ ALDI!';
      pushEvent(winnerText, 'left');
    } else if (rightPixels >= TOTAL_PIXELS) {
      roundOver = true;
      autoResetAt = Date.now() + 15000;
      winnerText = '🏆 SAĞ TAKIM TÜM PİKSELLERİ ALDI!';
      pushEvent(winnerText, 'right');
    }
  }

  function findFrontlineCell(attackerTeamId) {
    var enemyId = attackerTeamId === 0 ? 1 : 0;
    var candidates = [];
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var idx = r * COLS + c;
        if (grid[idx].team !== enemyId) continue;
        var hasFriendlyNeighbor =
          (c > 0 && grid[idx - 1].team === attackerTeamId) ||
          (c < COLS - 1 && grid[idx + 1].team === attackerTeamId) ||
          (r > 0 && grid[idx - COLS].team === attackerTeamId) ||
          (r < ROWS - 1 && grid[idx + COLS].team === attackerTeamId);
        if (hasFriendlyNeighbor) {
          candidates.push({ c: c, r: r });
        }
      }
    }
    if (candidates.length > 0) {
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    return findTargetCell(enemyId);
  }

  function findTargetCell(targetTeamId) {
    var candidates = [];
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        if (grid[r * COLS + c].team === targetTeamId) {
          candidates.push({ c: c, r: r });
        }
      }
    }
    if (!candidates.length) {
      return { c: Math.floor(COLS / 2), r: Math.floor(ROWS / 2) };
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  function paintCircle(centerC, centerR, radius, attackerTeamId) {
    var converted = 0;
    var r2 = radius * radius;
    var minR = Math.max(0, Math.floor(centerR - radius));
    var maxR = Math.min(ROWS - 1, Math.ceil(centerR + radius));
    var minC = Math.max(0, Math.floor(centerC - radius));
    var maxC = Math.min(COLS - 1, Math.ceil(centerC + radius));

    for (var r = minR; r <= maxR; r++) {
      for (var c = minC; c <= maxC; c++) {
        var dc = c - centerC;
        var dr = r - centerR;
        if (dc * dc + dr * dr <= r2) {
          var cell = grid[r * COLS + c];
          if (cell.team !== attackerTeamId) {
            cell.team = attackerTeamId;
            cell.flash = 1;
            converted++;
          }
        }
      }
    }
    return converted;
  }

  function paintLaserLine(c0, r0, c1, r1, thickness, attackerTeamId) {
    var converted = 0;
    var steps = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0), 1);
    for (var s = 0; s <= steps; s++) {
      var t = s / steps;
      var cc = Math.round(c0 + (c1 - c0) * t);
      var rr = Math.round(r0 + (r1 - r0) * t);
      converted += paintCircle(cc, rr, thickness, attackerTeamId);
    }
    return converted;
  }

  function launchProjectile(opts) {
    var board = getBoardRect();
    var startC = opts.attackerId === 0 ? 1 : COLS - 2;
    var startR = Math.floor(ROWS * (0.2 + Math.random() * 0.6));
    var fromPt = cellToScreen(startC, startR, board);
    var toPt = cellToScreen(opts.targetC, opts.targetR, board);

    projectiles.push({
      x: fromPt.x,
      y: fromPt.y,
      sx: fromPt.x,
      sy: fromPt.y,
      tx: toPt.x,
      ty: toPt.y,
      targetC: opts.targetC,
      targetR: opts.targetR,
      attackerId: opts.attackerId,
      mode: opts.mode,
      radius: opts.radius,
      actorName: opts.actorName,
      isGift: !!opts.isGift,
      frame: 0,
      maxFrames: opts.isGift ? 14 : 10
    });
  }

  function resolveProjectileImpact(p) {
    var board = getBoardRect();
    var impactPt = cellToScreen(p.targetC, p.targetR, board);
    var atkSide = p.attackerId === 0 ? 'left' : 'right';
    var atkColor = p.attackerId === 0 ? '#ef4444' : '#3b82f6';
    var gained = 0;

    if (p.mode === 'laser') {
      var startC = p.attackerId === 0 ? 0 : COLS - 1;
      gained = paintLaserLine(startC, p.targetR, p.targetC, p.targetR, p.radius, p.attackerId);
      var beamFrom = cellToScreen(startC, p.targetR, board);
      beams.push({
        x1: beamFrom.x,
        y1: beamFrom.y,
        x2: impactPt.x,
        y2: impactPt.y,
        color: atkColor,
        life: 20
      });
    } else {
      gained = paintCircle(p.targetC, p.targetR, p.radius, p.attackerId);
    }

    if (gained > 0) {
      addScore(p.actorName, gained);
    }

    var pwr = p.radius * 5;
    playHit(pwr);
    spawnPixelSparks(impactPt.x, impactPt.y, atkColor, p.isGift ? 18 : 7);

    if (p.isGift) {
      shake = Math.min(15, 4 + p.radius * 1.4);
      var defLabel = p.attackerId === 0 ? 'Sağ' : 'Sol';
      var msg = '🎯 ' + p.actorName + ' → ' + defLabel + ' (' + gained + ' px)';
      spawnPopup(impactPt.x, impactPt.y - 10, '+' + gained + ' PX!', '#fde047');
      pushEvent(msg, atkSide);
      if (statusBadge) statusBadge.textContent = msg;
    } else if (gained > 0) {
      spawnPopup(impactPt.x, impactPt.y - 8, '+' + gained + ' px', p.attackerId === 0 ? '#fca5a5' : '#93c5fd');
    }

    checkEnd();
  }

  // Belirli hedef takıma saldırı: attacker ("left" | "right"), target ("left" | "right"), power
  function attackTargetTeam(attacker, target, power, actorName) {
    if (roundOver) return;
    var atk = attacker === 'right' ? 'right' : 'left';
    var def = target === 'left' ? 'left' : 'right';
    if (atk === def) def = atk === 'left' ? 'right' : 'left';

    var attackerId = atk === 'left' ? 0 : 1;
    var targetId = def === 'left' ? 0 : 1;
    var who = actorName || (atk === 'left' ? 'SolSaldırgan' : 'SağSaldırgan');
    var pwr = Number(power) || 12;

    if (pwr <= 6) {
      // Küçük Darbe: hedef bölgede 3 noktaya piksel atışı
      for (var k = 0; k < 3; k++) {
        var t1 = findTargetCell(targetId);
        launchProjectile({
          attackerId: attackerId,
          targetC: t1.c,
          targetR: t1.r,
          mode: 'bomb',
          radius: 1.8,
          actorName: who,
          isGift: k === 0
        });
      }
    } else if (pwr <= 15) {
      // Top Atışı: hedef bölgede orta boy piksel krateri
      var t2 = findTargetCell(targetId);
      launchProjectile({
        attackerId: attackerId,
        targetC: t2.c,
        targetR: t2.r,
        mode: 'bomb',
        radius: 3.6,
        actorName: who,
        isGift: true
      });
    } else if (pwr <= 25) {
      // Lazer Vuruşu: hedef takımın derinliğine yatay piksel lazer koridoru
      var t3 = findTargetCell(targetId);
      launchProjectile({
        attackerId: attackerId,
        targetC: t3.c,
        targetR: t3.r,
        mode: 'laser',
        radius: 1.9,
        actorName: who,
        isGift: true
      });
    } else {
      // Yıkım Bombası: hedef bölgenin ortasına devasa piksel patlaması
      var t4 = findTargetCell(targetId);
      launchProjectile({
        attackerId: attackerId,
        targetC: t4.c,
        targetR: t4.r,
        mode: 'bomb',
        radius: 6.8,
        actorName: who,
        isGift: true
      });
    }
  }

  function handleComment(nickname, text) {
    if (roundOver) return;
    var clean = String(text || '').trim().toLowerCase();
    var side = null;
    if (clean === 'sol' || clean === '1' || clean === 'left' || clean === 'kirmizi' || clean === 'kırmızı') side = 'left';
    else if (clean === 'sag' || clean === 'sağ' || clean === '2' || clean === 'right' || clean === 'mavi') side = 'right';
    if (!side) return;

    var name = (nickname || '').trim() || 'İzleyici';
    var attackerId = side === 'left' ? 0 : 1;
    var frontCell = findFrontlineCell(attackerId);

    launchProjectile({
      attackerId: attackerId,
      targetC: frontCell.c,
      targetR: frontCell.r,
      mode: 'bomb',
      radius: 1.6,
      actorName: name,
      isGift: false
    });
    pushEvent(name + ' (' + (side === 'left' ? 'Sol' : 'Sağ') + ') piksel attı', side);
  }

  function resetRound() {
    initGrid();
    projectiles = [];
    beams = [];
    sparks = [];
    popups = [];
    playerScores = {};
    roundOver = false;
    winnerText = '';
    autoResetAt = 0;
    roundEndAt = Date.now() + roundSec * 1000;
    eventItems = [];
    if (liveEventsList) liveEventsList.innerHTML = '<div class="live-event-item">Yeni piksel savaşı başladı...</div>';
    if (statusBadge) statusBadge.textContent = 'Yeni piksel turu başladı';
  }

  // UI Butonları
  var cleanBtn = document.getElementById('bCleanBtn');
  if (cleanBtn) {
    cleanBtn.onclick = function () {
      document.body.classList.toggle('clean-mode');
    };
  }
  var soundBtn = document.getElementById('bSoundBtn');
  if (soundBtn) {
    soundBtn.onclick = function () {
      soundOn = !soundOn;
      soundBtn.textContent = soundOn ? '🔊 Ses' : '🔇 Kapalı';
    };
  }
  var fireBtn = document.getElementById('bFireTargetBtn');
  if (fireBtn) {
    fireBtn.onclick = function () {
      var atk = document.getElementById('bAttackerSelect').value;
      var def = document.getElementById('bTargetSelect').value;
      var pwr = document.getElementById('bAttackSelect').value;
      var nm = document.getElementById('bSimNameInput').value.trim();
      attackTargetTeam(atk, def, Number(pwr), nm);
    };
  }
  var jLeft = document.getElementById('bJoinLeftBtn');
  if (jLeft) {
    jLeft.onclick = function () {
      var nm = document.getElementById('bSimNameInput').value.trim() || 'SolPiksel';
      handleComment(nm, 'sol');
    };
  }
  var jRight = document.getElementById('bJoinRightBtn');
  if (jRight) {
    jRight.onclick = function () {
      var nm = document.getElementById('bSimNameInput').value.trim() || 'SagPiksel';
      handleComment(nm, 'sağ');
    };
  }
  var rstBtn = document.getElementById('bResetRoundBtn');
  if (rstBtn) rstBtn.onclick = resetRound;

  // Socket.IO entegrasyonu
  if (typeof window.io === 'function') {
    var socket = window.io();
    socket.on('chat', function (d) {
      handleComment(d.nickname, d.comment || d.text);
    });
    socket.on('comment', function (d) {
      handleComment(d.nickname, d.comment || d.text);
    });
    socket.on('team_join', function (d) {
      handleComment(d.nickname, d.team || d.comment || d.text);
    });
    socket.on('tug_gift', function (d) {
      var atk = d.team === 'blue' ? 'right' : 'left';
      var def = d.targetTeam === 'red' ? 'left' : (d.targetTeam === 'blue' ? 'right' : (atk === 'left' ? 'right' : 'left'));
      var pwr = Math.max(5, Math.min(35, (Number(d.pullPower) || 10) * (Number(d.count) || 1)));
      attackTargetTeam(atk, def, pwr, d.nickname);
    });

    var connBtn = document.getElementById('bConnectBtn');
    if (connBtn) {
      connBtn.onclick = function () {
        var u = document.getElementById('bUsernameInput').value.trim();
        socket.emit('set_username', u);
        if (statusBadge) statusBadge.textContent = u ? '@' + u + ' bağlanıyor...' : 'Test modu';
      };
    }
  }

  function draw() {
    if (!ctx) return;
    var now = Date.now();

    if (roundOver && autoResetAt > 0 && now >= autoResetAt) {
      resetRound();
      now = Date.now();
    }

    var rem = Math.max(0, Math.ceil((roundEndAt - now) / 1000));
    if (!roundOver && rem <= 0) {
      roundOver = true;
      autoResetAt = now + 15000;
      winnerText = leftPixels > rightPixels
        ? '🏆 SOL TAKIM KAZANDI!'
        : (rightPixels > leftPixels ? '🏆 SAĞ TAKIM KAZANDI!' : '🤝 PİKSEL EŞİTLİĞİ!');
      pushEvent(winnerText, '');
    }

    shake = Math.max(0, shake - 0.8);

    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Arka plan
    ctx.fillStyle = '#070b14';
    ctx.fillRect(-20, -20, width + 40, height + 40);

    var board = getBoardRect();
    var cSize = board.cell;
    var innerSize = Math.max(2, cSize - 1);

    // Piksel Arena Çerçevesi
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(board.x - 4, board.y - 4, board.w + 8, board.h + 8);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(board.x - 4, board.y - 4, board.w + 8, board.h + 8);

    // 2D Piksel Izgarası Çizimi
    for (var r = 0; r < ROWS; r++) {
      var py = board.y + r * cSize;
      for (var c = 0; c < COLS; c++) {
        var idx = r * COLS + c;
        var cell = grid[idx];
        var px = board.x + c * cSize;

        if (cell.flash > 0.05) {
          ctx.fillStyle = '#ffffff';
          cell.flash *= 0.82;
        } else {
          ctx.fillStyle = cell.team === 0 ? LEFT_PALETTE[cell.shade] : RIGHT_PALETTE[cell.shade];
        }
        ctx.fillRect(px, py, innerSize, innerSize);
      }
    }

    // Üst Piksel Hakimiyet & Süre Paneli
    var cardW = Math.min(width - 24, 344);
    var cardX = (width - cardW) * 0.5;
    var cardY = 58;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.fillRect(cardX, cardY, cardW, 80);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cardX, cardY, cardW, 80);

    var mm = Math.floor(rem / 60);
    var ss = rem % 60;
    var clockStr = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;

    ctx.textAlign = 'center';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('⏱ ' + clockStr + '  •  PİKSEL SAVAŞI', width * 0.5, cardY + 20);

    var leftPct = ((leftPixels / TOTAL_PIXELS) * 100).toFixed(1);
    var rightPct = ((rightPixels / TOTAL_PIXELS) * 100).toFixed(1);

    ctx.font = '800 11.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText('SOL: ' + leftPixels + ' px (%' + leftPct + ')', cardX + 10, cardY + 42);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#93c5fd';
    ctx.fillText('(%' + rightPct + ') ' + rightPixels + ' px :SAĞ', cardX + cardW - 10, cardY + 42);

    // Piksel Oran Çubuğu
    var barX = cardX + 10;
    var barY = cardY + 50;
    var barW = cardW - 20;
    var barH = 10;
    var leftBarW = (leftPixels / TOTAL_PIXELS) * barW;
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(barX, barY, leftBarW, barH);

    ctx.textAlign = 'center';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Piksel atmak için "sol" veya "sağ" yazın', width * 0.5, cardY + 73);

    // Uçan Piksel Mermileri
    for (var p = projectiles.length - 1; p >= 0; p--) {
      var pr = projectiles[p];
      pr.frame += 1;
      var t = Math.min(1, pr.frame / pr.maxFrames);
      pr.x = pr.sx + (pr.tx - pr.sx) * t;
      pr.y = pr.sy + (pr.ty - pr.sy) * t - Math.sin(t * Math.PI) * (pr.isGift ? 28 : 12);

      var pSize = pr.isGift ? 10 : 6;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pr.x - pSize * 0.5 - 1, pr.y - pSize * 0.5 - 1, pSize + 2, pSize + 2);
      ctx.fillStyle = pr.attackerId === 0 ? '#ef4444' : '#3b82f6';
      ctx.fillRect(pr.x - pSize * 0.5, pr.y - pSize * 0.5, pSize, pSize);

      if (pr.frame >= pr.maxFrames) {
        projectiles.splice(p, 1);
        resolveProjectileImpact(pr);
      }
    }

    // Lazer Işınları
    for (var b = beams.length - 1; b >= 0; b--) {
      var bm = beams[b];
      bm.life -= 1;
      if (bm.life <= 0) { beams.splice(b, 1); continue; }
      ctx.save();
      ctx.globalAlpha = bm.life / 20;
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = cSize * 2.2;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      ctx.restore();
    }

    // Kare Piksel Kıvılcımları
    for (var s = sparks.length - 1; s >= 0; s--) {
      var sp = sparks[s];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life -= 1;
      if (sp.life <= 0) { sparks.splice(s, 1); continue; }
      ctx.fillStyle = sp.color;
      ctx.fillRect(sp.x - sp.size * 0.5, sp.y - sp.size * 0.5, sp.size, sp.size);
    }

    // Uçuşan Piksel Skor Yazıları
    for (var u = popups.length - 1; u >= 0; u--) {
      var pop = popups[u];
      pop.y -= 0.9;
      pop.life -= 1;
      if (pop.life <= 0) { popups.splice(u, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.min(1, pop.life / 20);
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#020617';
      ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // Tur Sonu Kartı
    if (roundOver && winnerText) {
      var boxW = Math.min(width - 28, 320);
      var boxX = (width - boxW) * 0.5;
      var boxY = height * 0.5 - 64;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.95)';
      ctx.fillRect(boxX, boxY, boxW, 128);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.strokeRect(boxX, boxY, boxW, 128);

      ctx.textAlign = 'center';
      ctx.font = '900 16px system-ui, sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(winnerText, width * 0.5, boxY + 30);

      ctx.font = '700 12px system-ui, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText('Skor: Sol ' + leftPixels + ' px  —  Sağ ' + rightPixels + ' px', width * 0.5, boxY + 54);

      ctx.font = '700 11.5px system-ui, sans-serif';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('🌟 En Çok Boyayan: ' + getTopPlayer(), width * 0.5, boxY + 76);

      var nextSec = Math.max(0, Math.ceil((autoResetAt - now) / 1000));
      ctx.font = '800 11.5px system-ui, sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText('⏳ Yeni piksel savaşı ' + nextSec + ' sn içinde...', width * 0.5, boxY + 104);
    }

    ctx.restore();
    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
})();
