(function () {
  var canvas = document.getElementById('arena');
  var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  var statusBadge = document.getElementById('bStatusBadge');
  var liveEventsList = document.getElementById('bLiveEventsList');

  var width = window.innerWidth || 360;
  var height = window.innerHeight || 640;

  // leftShare: 0..100 (50 = eşit bölge; 100 = sol takım tüm haritayı aldı)
  var leftShare = 50;
  var visualLeftShare = 50;
  var roundSec = 180;
  var roundEndAt = Date.now() + roundSec * 1000;
  var roundOver = false;
  var winnerText = '';
  var soundOn = true;
  var shake = 0;

  var scores = { left: 0, right: 0 };
  var eventItems = [];
  var beams = [];
  var sparks = [];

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
  function playHit(power) {
    if (!soundOn) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    try {
      var osc = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      osc.type = power >= 20 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(power >= 20 ? 190 : 340, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(65, audioCtx.currentTime + 0.16);
      g.gain.setValueAtTime(0.11, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.17);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.18);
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

  function addBeamAndSparks(fromX, fromY, toX, toY, color) {
    beams.push({ x1: fromX, y1: fromY, x2: toX, y2: toY, color: color, life: 22 });
    for (var i = 0; i < 18; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 1.5 + Math.random() * 4.5;
      sparks.push({
        x: toX,
        y: toY,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color: color,
        life: 28
      });
    }
  }

  function checkEnd() {
    if (roundOver) return;
    leftShare = Math.max(0, Math.min(100, leftShare));
    if (leftShare >= 100) {
      roundOver = true;
      winnerText = '🏆 SOL TAKIM BÖLGEYİ ALDI!';
      pushEvent(winnerText, 'left');
    } else if (leftShare <= 0) {
      roundOver = true;
      winnerText = '🏆 SAĞ TAKIM BÖLGEYİ ALDI!';
      pushEvent(winnerText, 'right');
    }
  }

  // Belirli hedef takıma saldırı: attacker ("left" | "right"), target ("left" | "right"), power (%)
  function attackTargetTeam(attacker, target, power, actorName) {
    if (roundOver) return;
    var atk = attacker === 'right' ? 'right' : 'left';
    var def = target === 'left' ? 'left' : 'right';
    if (atk === def) def = atk === 'left' ? 'right' : 'left';

    var pct = Math.max(1, Math.min(50, Number(power) || 10));
    var who = actorName || (atk === 'left' ? 'SolSaldırgan' : 'SağSaldırgan');
    var midY = height * 0.46;
    var startX = atk === 'left' ? width * 0.2 : width * 0.8;
    var targetX = def === 'left' ? width * 0.22 : width * 0.78;
    var atkColor = atk === 'left' ? '#ef4444' : '#3b82f6';

    if (atk === 'left' && def === 'right') {
      leftShare = Math.min(100, leftShare + pct);
      scores.left += pct;
    } else if (atk === 'right' && def === 'left') {
      leftShare = Math.max(0, leftShare - pct);
      scores.right += pct;
    }

    shake = Math.min(16, 4 + pct * 0.35);
    playHit(pct);
    addBeamAndSparks(startX, midY, targetX, midY, atkColor);

    var atkLabel = atk === 'left' ? 'Sol' : 'Sağ';
    var defLabel = def === 'left' ? 'Sol' : 'Sağ';
    var msg = '🎯 ' + who + ' (' + atkLabel + ' → ' + defLabel + ') -%' + pct;
    pushEvent(msg, atk);
    if (statusBadge) statusBadge.textContent = msg;
    checkEnd();
  }

  function handleComment(nickname, text) {
    if (roundOver) return;
    var clean = String(text || '').trim().toLowerCase();
    var side = null;
    if (clean === 'sol' || clean === '1' || clean === 'left' || clean === 'kirmizi' || clean === 'kırmızı') side = 'left';
    else if (clean === 'sag' || clean === 'sağ' || clean === '2' || clean === 'right' || clean === 'mavi') side = 'right';
    if (!side) return;

    var name = (nickname || '').trim() || 'İzleyici';
    var step = 1.5;
    if (side === 'left') {
      leftShare = Math.min(100, leftShare + step);
      scores.left = Number((scores.left + step).toFixed(1));
    } else {
      leftShare = Math.max(0, leftShare - step);
      scores.right = Number((scores.right + step).toFixed(1));
    }
    playHit(3);
    pushEvent(name + ' (' + (side === 'left' ? 'Sol' : 'Sağ') + ') +%1.5', side);
    checkEnd();
  }

  function resetRound() {
    leftShare = 50;
    visualLeftShare = 50;
    scores = { left: 0, right: 0 };
    roundOver = false;
    winnerText = '';
    roundEndAt = Date.now() + roundSec * 1000;
    eventItems = [];
    if (liveEventsList) liveEventsList.innerHTML = '<div class="live-event-item">Yeni tur başladı...</div>';
    if (statusBadge) statusBadge.textContent = 'Yeni tur başladı';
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
      var nm = document.getElementById('bSimNameInput').value.trim() || 'SolFan';
      handleComment(nm, 'sol');
    };
  }
  var jRight = document.getElementById('bJoinRightBtn');
  if (jRight) {
    jRight.onclick = function () {
      var nm = document.getElementById('bSimNameInput').value.trim() || 'SagFan';
      handleComment(nm, 'sağ');
    };
  }
  var rstBtn = document.getElementById('bResetRoundBtn');
  if (rstBtn) rstBtn.onclick = resetRound;

  // Socket.IO entegrasyonu (mevcut sunucu olaylarına uyumlu)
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
    var rem = Math.max(0, Math.ceil((roundEndAt - now) / 1000));
    if (!roundOver && rem <= 0) {
      roundOver = true;
      winnerText = leftShare > 50 ? '🏆 SOL TAKIM KAZANDI!' : (leftShare < 50 ? '🏆 SAĞ TAKIM KAZANDI!' : '🤝 BERABERE!');
      pushEvent(winnerText, '');
    }

    visualLeftShare += (leftShare - visualLeftShare) * 0.14;
    shake = Math.max(0, shake - 0.8);

    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    var splitX = (visualLeftShare / 100) * width;

    // Sol bölge ve Sağ bölge
    ctx.fillStyle = '#2a1017';
    ctx.fillRect(-20, -20, splitX + 20, height + 40);
    ctx.fillStyle = '#0f1f3d';
    ctx.fillRect(splitX, -20, width - splitX + 20, height + 40);

    // Bölge renk şeritleri
    ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
    ctx.fillRect(0, 0, splitX, height);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.24)';
    ctx.fillRect(splitX, 0, width - splitX, height);

    // Sınır çizgisi
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(splitX, 0);
    ctx.lineTo(splitX, height);
    ctx.stroke();

    // Üst skor ve süre kartı
    var cardW = Math.min(width - 24, 340);
    var cardX = (width - cardW) * 0.5;
    var cardY = 64;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(cardX, cardY, cardW, 74);

    var mm = Math.floor(rem / 60);
    var ss = rem % 60;
    var clockStr = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;

    ctx.textAlign = 'center';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('⏱ ' + clockStr, width * 0.5, cardY + 22);

    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillStyle = '#fca5a5';
    ctx.textAlign = 'left';
    ctx.fillText('SOL %' + Math.round(visualLeftShare) + ' (' + scores.left + ')', cardX + 12, cardY + 50);

    ctx.fillStyle = '#93c5fd';
    ctx.textAlign = 'right';
    ctx.fillText('(' + scores.right + ') %' + (100 - Math.round(visualLeftShare)) + ' SAĞ', cardX + cardW - 12, cardY + 50);

    // Saldırı ışınları ve kıvılcımlar
    for (var b = beams.length - 1; b >= 0; b--) {
      var bm = beams[b];
      bm.life -= 1;
      if (bm.life <= 0) { beams.splice(b, 1); continue; }
      ctx.save();
      ctx.globalAlpha = bm.life / 22;
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      ctx.restore();
    }

    for (var s = sparks.length - 1; s >= 0; s--) {
      var sp = sparks[s];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life -= 1;
      if (sp.life <= 0) { sparks.splice(s, 1); continue; }
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (roundOver && winnerText) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.94)';
      ctx.fillRect(width * 0.5 - 155, height * 0.5 - 45, 310, 90);
      ctx.textAlign = 'center';
      ctx.font = '900 17px system-ui, sans-serif';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(winnerText, width * 0.5, height * 0.5 - 6);
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('Yeni tur için Kontrol > Yeni Tur', width * 0.5, height * 0.5 + 22);
    }

    ctx.restore();
    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
})();
