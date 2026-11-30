(function () {
  var game = window.HalatGame;
  if (!game) return;

  var statusBadge = document.getElementById('statusBadge');
  var socket = null;

  function connectSocket() {
    if (typeof window.io !== 'function') return;
    socket = window.io();

    socket.on('connect', function () {
      if (statusBadge && !game.isRoundLocked()) {
        statusBadge.textContent = 'Sunucuya bağlı (v20)';
      }
    });

    socket.on('disconnect', function () {
      if (statusBadge) statusBadge.textContent = '⚠️ Bağlantı koptu, deneniyor...';
      game.pushEventLog('Socket bağlantısı koptu.');
    });

    socket.on('status', function (st) {
      if (statusBadge) statusBadge.textContent = st.message || 'Aktif (v20)';
      var uInput = document.getElementById('usernameInput');
      if (uInput && st.username && !uInput.value) uInput.value = st.username;
    });

    socket.on('team_join', function (d) {
      game.handleTeamJoin(d.userId, d.nickname, d.team || d.comment || d.text);
    });

    socket.on('chat', function (d) {
      game.handleTeamJoin(d.userId, d.nickname, d.comment || d.text);
    });

    socket.on('comment', function (d) {
      game.handleTeamJoin(d.userId, d.nickname, d.comment || d.text);
    });

    socket.on('tug_gift', function (d) {
      game.handleGiftPull(d);
    });

    socket.on('tug_like', function (d) {
      game.handleLikeSupport(d);
    });
  }

  connectSocket();

  var connectBtn = document.getElementById('connectBtn');
  if (connectBtn) {
    connectBtn.onclick = function () {
      if (!socket) connectSocket();
      var uInput = document.getElementById('usernameInput');
      var val = uInput ? uInput.value.trim() : '';
      if (socket) socket.emit('set_username', val);
      if (statusBadge) statusBadge.textContent = val ? '@' + val + ' bağlanıyor...' : 'Test modu aktif';
      game.pushEventLog(val ? '@' + val + ' bağlantısı istendi.' : 'Test modu aktif.');
    };
  }
})();
