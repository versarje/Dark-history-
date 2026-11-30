(function () {
  var canvas = document.getElementById('castleCanvas');
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  var statusBadge = document.getElementById('kStatusBadge');
  var liveEventsList = document.getElementById('kLiveEventsList');

  var width = window.innerWidth || 360;
  var height = window.innerHeight || 640;

  var MAX_HP = 100;
  var MAX_SHIELD = 60;
  var leftHp = MAX_HP;
  var rightHp = MAX_HP;
  var leftShield = 20;
  var rightShield = 20;

  var userTeams = {}; // userKey -> 'left' | 'right'

  var roundSec = 180;
  var roundEndAt = Date.now() + roundSec * 1000;
  var autoResetAt = 0;
  var roundOver = false;
  var winnerText = '';
  var soundOn = true;
  var shake = 0;

  var eventItems = [];
  var projectiles = [];
  var effects = [];
  var hitFlash = { left: 0, right: 0 };
  var healFlash = { left: 0, right: 0 };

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

  var audioCtx = null;
  function playTone(freqStart, freqEnd, dur, type) {
    if (!soundOn) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    try {
      var osc = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      osc.type = type || 'triangle';
      osc.frequency.setValueAtTime(freqStart, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(55, freqEnd || 60), audioCtx.currentTime + dur);
      g.gain.setValueAtTime(0.1, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + dur + 0.02);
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

  function getTowerPos(side, groundY) {
    return {
      x: side === 'left' ? Math.max(58, width * 0.16) : Math.min(width - 58, width * 0.84),
      y: groundY - 56
    };
  }

  function resolveUserTeam(userId, nickname, preferredSide) {
    if (preferredSide === 'left' || preferredSide === 'right') {
      var key = String(userId || nickname || '').toLowerCase();
      if (key) userTeams[key] = preferredSide;
      return preferredSide;
    }
    var uKey = String(userId || nickname || '').toLowerCase();
    if (uKey && userTeams[uKey]) return userTeams[uKey];
    var selAtk = document.getElementById('kAttackerSelect');
    return selAtk && selAtk.value === 'right' ? 'right' : 'left';
  }

  function repairCastle(targetSide, healAmount, shieldAmount, actorName) {
    if (roundOver) return;
    var side = targetSide === 'right' ? 'right' : 'left';
    var who = actorName || (side === 'left' ? 'SolTamirci' : 'SağTamirci');
    var hpGain = Math.max(3, Math.min(40, Number(healAmount) || 12));
    var shGain = Math.max(0, Math.min(30, Number(shieldAmount) || 6));
    var groundY = Math.min(height * 0.64, height - 165);
    var pos = getTowerPos(side, groundY);

    if (side === 'left') {
      leftHp = Math.min(MAX_HP, leftHp + hpGain);
      leftShield = Math.min(MAX_SHIELD, leftShield + shGain);
      healFlash.left = 1;
    } else {
      rightHp = Math.min(MAX_HP, rightHp + hpGain);
      rightShield = Math.min(MAX_SHIELD, rightShield + shGain);
      healFlash.right = 1;
    }

    playTone(420, 760, 0.14, 'sine');
    effects.push({
      x: pos.x,
      y: pos.y - 44,
      text: '+' + hpGain + ' HP' + (shGain > 0 ? ' / +' + shGain + '🛡️' : ''),
      color: '#34d399',
      life: 40
    });

    var label = side === 'left' ? 'Sol Kule' : 'Sağ Kule';
    var msg = '🔧 ' + who + ' → ' + label + ' tamir etti (+' + hpGain + ' HP)';
    pushEvent(msg, side);
    if (statusBadge) statusBadge.textContent = msg;
  }

  function checkEnd() {
    if (roundOver) return;
    if (leftHp <= 0) {
      leftHp = 0;
      roundOver = true;
      autoResetAt = Date.now() + 15000;
      winnerText = '🏆 SAĞ KULE KAZANDI!';
      pushEvent(winnerText, 'right');
    } else if (rightHp <= 0) {
      rightHp = 0;
      roundOver = true;
      autoResetAt = Date.now() + 15000;
      winnerText = '🏆 SOL KULE KAZANDI!';
      pushEvent(winnerText, 'left');
    }
  }

  function applyDamageToTarget(targetSide, rawDmg) {
    var dmg = Math.max(1, Number(rawDmg) || 10);
    if (targetSide === 'left') {
      var absorbed = Math.min(leftShield, dmg);
      leftShield -= absorbed;
      leftHp = Math.max(0, leftHp - (dmg - absorbed));
      hitFlash.left = 1;
    } else {
      var absorbedR = Math.min(rightShield, dmg);
      rightShield -= absorbedR;
      rightHp = Math.max(0, rightHp - (dmg - absorbedR));
      hitFlash.right = 1;
    }
    checkEnd();
  }

  function attackCastle(attacker, target, dmg, actorName, kind) {
    if (roundOver) return;
    var atk = attacker === 'right' ? 'right' : 'left';
    var def = target === 'left' ? 'left' : 'right';
    if (atk === def) def = atk === 'left' ? 'right' : 'left';

    var groundY = Math.min(height * 0.64, height - 165);
    var start = getTowerPos(atk, groundY);
    var end = getTowerPos(def, groundY);
    var who = actorName || (atk === 'left' ? 'SolSaldırgan' : 'SağSaldırgan');
    var damage = Math.max(6, Math.min(45, Number(dmg) || 18));
    var type = kind || (damage >= 28 ? 'lightning' : (damage >= 16 ? 'fire' : 'stone'));

    projectiles.push({
      sx: start.x,
      sy: start.y - 18,
      tx: end.x,
      ty: end.y,
      x: start.x,
      y: start.y - 18,
      target: def,
      attacker: atk,
      dmg: damage,
      kind: type,
      actorName: who,
      frame: 0,
      maxFrames: 16
    });
  }

  function handleComment(nickname, text, userId) {
    if (roundOver) return;
    var clean = String(text || '').trim().toLowerCase();
    var side = null;
    if (clean === 'sol' || clean === '1' || clean === 'left' || clean === 'kirmizi' || clean === 'kırmızı') side = 'left';
    else if (clean === 'sag' || clean === 'sağ' || clean === '2' || clean === 'right' || clean === 'mavi') side = 'right';
    if (!side) return;

    var name = (nickname || '').trim() || 'Savunmacı';
    resolveUserTeam(userId, name, side);

    if (side === 'left') {
      leftShield = Math.min(MAX_SHIELD, leftShield + 3);
    } else {
      rightShield = Math.min(MAX_SHIELD, rightShield + 3);
    }
    playTone(520, 680, 0.08, 'sine');
    pushEvent('🛡️ ' + name + ' (' + (side === 'left' ? 'Sol' : 'Sağ') + ') +3 Kalkan', side);

    var enemy = side === 'left' ? 'right' : 'left';
    attackCastle(side, enemy, 5, name, 'stone');
  }

  function isSmallHealGift(giftName, pullPower) {
    var g = String(giftName || '').toLowerCase();
    var pwr = Number(pullPower) || 0;
    if (
      g.indexOf('gül') !== -1 ||
      g.indexOf('gul') !== -1 ||
      g.indexOf('kalp') !== -1 ||
      g.indexOf('çay') !== -1 ||
      g.indexOf('cay') !== -1 ||
      g.indexOf('tamir') !== -1 ||
      g.indexOf('can') !== -1
    ) {
      return true;
    }
    return pwr > 0 && pwr <= 15;
  }

  function handleGiftEvent(d) {
    if (roundOver || !d) return;
    var name = (d.nickname || '').trim() || 'Destekçi';
    var giftLabel = String(d.giftName || 'Hediye').trim();
    var count = Math.max(1, Number(d.count) || 1);
    var pwr = Number(d.pullPower) || 10;

    var prefSide = d.team === 'blue' ? 'right' : (d.team === 'red' ? 'left' : null);
    var atkSide = resolveUserTeam(d.userId, name, prefSide);

    // Küçük hediyeler -> Tamir ve Can Basma
    if (d.action === 'repair' || isSmallHealGift(giftLabel, pwr)) {
      var healHp = Math.min(35, Math.max(6, Math.round((6 + pwr * 0.5) * count)));
      var healSh = Math.min(25, Math.max(3, 4 * count));
      repairCastle(atkSide, healHp, healSh, name + ' (' + giftLabel + ')');
      return;
    }

    // Büyük hediyeler -> Seçilen/Karşı Kuleye Saldırı
    var defSide = d.targetTeam === 'red' ? 'left' : (d.targetTeam === 'blue' ? 'right' : (atkSide === 'left' ? 'right' : 'left'));
    var selDef = document.getElementById('kTargetSelect');
    if (!d.targetTeam && selDef && (selDef.value === 'left' || selDef.value === 'right')) {
      defSide = selDef.value;
    }
    if (defSide === atkSide) {
      defSide = atkSide === 'left' ? 'right' : 'left';
    }

    var dmg = Math.max(14, Math.min(42, Math.round(pwr * 0.75 * count)));
    var kind = dmg >= 28 ? 'lightning' : 'fire';
    attackCastle(atkSide, defSide, dmg, name + ' (' + giftLabel + ')', kind);
  }

  function resetRound() {
    leftHp = MAX_HP;
    rightHp = MAX_HP;
    leftShield = 20;
    rightShield = 20;
    projectiles = [];
    effects = [];
    hitFlash = { left: 0, right: 0 };
    healFlash = { left: 0, right: 0 };
    roundOver = false;
    winnerText = '';
    autoResetAt = 0;
    roundEndAt = Date.now() + roundSec * 1000;
    eventItems = [];
    if (liveEventsList) liveEventsList.innerHTML = '<div class="live-event-item">Yeni kale turu başladı...</div>';
    if (statusBadge) statusBadge.textContent = 'Yeni kale turu başladı';
  }

  var cleanBtn = document.getElementById('kCleanBtn');
  if (cleanBtn) {
    cleanBtn.onclick = function () { document.body.classList.toggle('clean-mode'); };
  }
  var soundBtn = document.getElementById('kSoundBtn');
  if (soundBtn) {
    soundBtn.onclick = function () {
      soundOn = !soundOn;
      soundBtn.textContent = soundOn ? '🔊 Ses' : '🔇 Kapalı';
    };
  }
  var fireBtn = document.getElementById('kFireBtn');
  if (fireBtn) {
    fireBtn.onclick = function () {
      var atk = document.getElementById('kAttackerSelect').value;
      var def = document.getElementById('kTargetSelect').value;
      var dmg = Number(document.getElementById('kAttackSelect').value) || 18;
      var nm = document.getElementById('kSimNameInput').value.trim();
      attackCastle(atk, def, dmg, nm);
    };
  }
  var defL = document.getElementById('kDefLeftBtn');
  if (defL) {
    defL.onclick = function () {
      var nm = document.getElementById('kSimNameInput').value.trim() || 'SolTamir';
      repairCastle('left', 14, 6, nm);
    };
  }
  var defR = document.getElementById('kDefRightBtn');
  if (defR) {
    defR.onclick = function () {
      var nm = document.getElementById('kSimNameInput').value.trim() || 'SagTamir';
      repairCastle('right', 14, 6, nm);
    };
  }
  var rstBtn = document.getElementById('kResetBtn');
  if (rstBtn) rstBtn.onclick = resetRound;

  if (typeof window.io === 'function') {
    var socket = window.io();
    socket.on('chat', function (d) { handleComment(d.nickname, d.comment || d.text, d.userId); });
    socket.on('comment', function (d) { handleComment(d.nickname, d.comment || d.text, d.userId); });
    socket.on('team_join', function (d) { handleComment(d.nickname, d.team || d.comment || d.text, d.userId); });
    socket.on('tug_gift', function (d) { handleGiftEvent(d); });

    var connBtn = document.getElementById('kConnectBtn');
    if (connBtn) {
      connBtn.onclick = function () {
        var u = document.getElementById('kUsernameInput').value.trim();
        socket.emit('set_username', u);
        if (statusBadge) statusBadge.textContent = u ? '@' + u + ' bağlanıyor...' : 'Test modu';
      };
    }
  }

  function drawCenterGiftGuide(groundY) {
    var boxW = Math.min(width - 148, 224);
    var boxH = 84;
    var boxX = (width - boxW) * 0.5;
    var boxY = Math.max(108, groundY - 102);

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.6;
    drawBox(boxX, boxY, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 10px system-ui, sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('🎁 HEDİYE REHBERİ', width * 0.5, boxY + 14);

    ctx.font = '700 9.5px system-ui, sans-serif';
    ctx.fillStyle = '#34d399';
    ctx.fillText('🔧 Küçük (Gül/Kalp/Çay): Tamir + Can', width * 0.5, boxY + 31);

    ctx.fillStyle = '#f87171';
    ctx.fillText('🔥 Büyük (Taç/Aslan/Galaksi): Saldırı', width * 0.5, boxY + 48);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.fillText('Taraf seçmek için "sol" veya "sağ" yaz', width * 0.5, boxY + 67);
    ctx.restore();
  }

  function drawTower(side, hp, shield, pos, flashVal, healVal) {
    var isLeft = side === 'left';
    var mainColor = isLeft ? '#ef4444' : '#3b82f6';
    var w = 58;
    var h = 106;
    var tx = pos.x - w * 0.5;
    var ty = pos.y - h * 0.5;

    ctx.save();
    if (flashVal > 0.05) {
      ctx.translate((Math.random() - 0.5) * 6, 0);
    }

    ctx.fillStyle = flashVal > 0.3 ? '#ffffff' : (healVal > 0.25 ? '#10b981' : '#334155');
    ctx.fillRect(tx, ty, w, h);

    ctx.fillStyle = mainColor;
    ctx.fillRect(tx, ty + 14, w, 12);
    for (var m = 0; m < 3; m++) {
      ctx.fillRect(tx + 3 + m * 19, ty - 10, 10, 10);
    }

    if (hp < 65) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tx + 12, ty + 35);
      ctx.lineTo(tx + 28, ty + 52);
      ctx.lineTo(tx + 18, ty + 70);
      ctx.stroke();
    }
    if (hp <= 0) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.fillRect(tx - 6, ty - 12, w + 12, h + 16);
    }

    if (shield > 0) {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 48, 0, Math.PI * 2);
      ctx.stroke();
    }

    var barW = 74;
    var barX = pos.x - barW * 0.5;
    var barY = ty - 34;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(barX, barY, barW, 10);
    ctx.fillStyle = mainColor;
    ctx.fillRect(barX, barY, barW * (hp / MAX_HP), 10);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, 10);

    ctx.textAlign = 'center';
    ctx.font = '800 9.5px system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText((isLeft ? 'SOL ' : 'SAĞ ') + hp + ' HP | 🛡️' + shield, pos.x, barY - 4);

    ctx.restore();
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
      winnerText = leftHp > rightHp
        ? '🏆 SOL KULE KAZANDI!'
        : (rightHp > leftHp ? '🏆 SAĞ KULE KAZANDI!' : '🤝 BERABERE!');
      pushEvent(winnerText, '');
    }

    shake = Math.max(0, shake - 0.8);
    hitFlash.left = Math.max(0, hitFlash.left - 0.08);
    hitFlash.right = Math.max(0, hitFlash.right - 0.08);
    healFlash.left = Math.max(0, healFlash.left - 0.08);
    healFlash.right = Math.max(0, healFlash.right - 0.08);

    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    ctx.fillStyle = '#090e1a';
    ctx.fillRect(-20, -20, width + 40, height + 40);

    var groundY = Math.min(height * 0.64, height - 165);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-20, groundY, width + 40, height - groundY + 40);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-20, groundY, width + 40, 3);

    var mm = Math.floor(rem / 60);
    var ss = rem % 60;
    var clockStr = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(width * 0.5 - 88, 60, 176, 36);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(width * 0.5 - 88, 60, 176, 36);
    ctx.textAlign = 'center';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('⏱ ' + clockStr + ' • KALE SAVAŞI', width * 0.5, 83);

    drawCenterGiftGuide(groundY);

    var leftPos = getTowerPos('left', groundY);
    var rightPos = getTowerPos('right', groundY);
    drawTower('left', leftHp, leftShield, leftPos, hitFlash.left, healFlash.left);
    drawTower('right', rightHp, rightShield, rightPos, hitFlash.right, healFlash.right);

    for (var p = projectiles.length - 1; p >= 0; p--) {
      var pr = projectiles[p];
      pr.frame += 1;
      var t = Math.min(1, pr.frame / pr.maxFrames);
      pr.x = pr.sx + (pr.tx - pr.sx) * t;
      pr.y = pr.sy + (pr.ty - pr.sy) * t - Math.sin(t * Math.PI) * 44;

      var icon = pr.kind === 'lightning' ? '⚡' : (pr.kind === 'fire' ? '🔥' : '🪨');
      ctx.font = '18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(icon, pr.x, pr.y);

      if (pr.frame >= pr.maxFrames) {
        projectiles.splice(p, 1);
        applyDamageToTarget(pr.target, pr.dmg);
        shake = Math.min(15, 4 + pr.dmg * 0.35);
        playTone(pr.dmg >= 25 ? 140 : 250, 60, 0.16, 'sawtooth');
        effects.push({
          x: pr.tx,
          y: pr.ty,
          text: '-' + pr.dmg + ' HP',
          color: pr.dmg >= 25 ? '#fde047' : '#f87171',
          life: 36
        });
        var defLabel = pr.target === 'left' ? 'Sol Kule' : 'Sağ Kule';
        var ev = '🎯 ' + pr.actorName + ' → ' + defLabel + ' (-' + pr.dmg + ' HP)';
        pushEvent(ev, pr.attacker);
        if (statusBadge) statusBadge.textContent = ev;
      }
    }

    for (var e = effects.length - 1; e >= 0; e--) {
      var ef = effects[e];
      ef.y -= 1.1;
      ef.life -= 1;
      if (ef.life <= 0) { effects.splice(e, 1); continue; }
      ctx.save();
      ctx.globalAlpha = ef.life / 36;
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = ef.color;
      ctx.fillText(ef.text, ef.x, ef.y);
      ctx.restore();
    }

    if (roundOver && winnerText) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.95)';
      ctx.fillRect(width * 0.5 - 155, height * 0.5 - 46, 310, 92);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.strokeRect(width * 0.5 - 155, height * 0.5 - 46, 310, 92);
      ctx.textAlign = 'center';
      ctx.font = '900 17px system-ui, sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(winnerText, width * 0.5, height * 0.5 - 10);
      var secLeft = Math.max(0, Math.ceil((autoResetAt - now) / 1000));
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('Yeni tur ' + secLeft + ' sn içinde...', width * 0.5, height * 0.5 + 18);
    }

    ctx.restore();
    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
})();
