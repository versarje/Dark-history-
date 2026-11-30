const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');
const TikTokConnector = require('tiktok-live-connector');

const TikTokClient =
  TikTokConnector.WebcastPushConnection ||
  TikTokConnector.TikTokLiveConnection ||
  TikTokConnector;

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const TIKTOK_USERNAME = process.env.TIKTOK_USERNAME || '';

const publicDir = fs.existsSync(path.join(__dirname, 'Public'))
  ? path.join(__dirname, 'Public')
  : path.join(__dirname, 'public');

app.use(express.static(publicDir));

app.get('*', (req, res) => {
  const indexCandidates = [
    path.join(publicDir, 'index.html'),
    path.join(__dirname, 'Public', 'index.html'),
    path.join(__dirname, 'public', 'index.html'),
    path.join(__dirname, 'index.html')
  ];
  const found = indexCandidates.find((p) => fs.existsSync(p));
  if (found) {
    return res.sendFile(found);
  }
  res.status(404).send(`index.html bulunamadi. Kontrol edilen klasor: ${publicDir}`);
});

let tiktokConnection = null;
let currentStatus = {
  connected: false,
  username: TIKTOK_USERNAME,
  message: TIKTOK_USERNAME
    ? 'TikTok bağlantısı bekleniyor...'
    : 'Kullanıcı adı ayarlanmadı (Test modu aktif)'
};

function startTikTokListener(username) {
  if (!username) return;

  if (tiktokConnection) {
    try {
      tiktokConnection.disconnect();
    } catch (e) {}
  }

  try {
    tiktokConnection = new TikTokClient(username, {
      enableExtendedGiftInfo: true
    });
  } catch (err) {
    currentStatus = {
      connected: false,
      username,
      message: `İstemci başlatılamadı: ${err.message}`
    };
    io.emit('status', currentStatus);
    return;
  }

  tiktokConnection
    .connect()
    .then((state) => {
      currentStatus = {
        connected: true,
        username,
        message: `Bağlandı: @${username} (Oda: ${state?.roomId || 'Aktif'})`
      };
      io.emit('status', currentStatus);
    })
    .catch((err) => {
      currentStatus = {
        connected: false,
        username,
        message: `Bağlantı kurulamadı: ${err?.message || err}`
      };
      io.emit('status', currentStatus);
    });

  // Sadece "kırmızı" veya "mavi" yazanlar takıma girer
  tiktokConnection.on('chat', (data) => {
    const comment = String(data?.comment || '').toLowerCase().trim();
    const userId = String(data?.userId || data?.uniqueId || '');
    const nickname = data?.nickname || data?.uniqueId || 'İzleyici';

    if (!userId) return;

    if (comment.includes('kırmızı') || comment.includes('kirmizi') || comment === 'red') {
      io.emit('team_join', { userId, nickname, team: 'red' });
    } else if (comment.includes('mavi') || comment === 'blue') {
      io.emit('team_join', { userId, nickname, team: 'blue' });
    }
  });

  // Hediye ile halat çekme
  tiktokConnection.on('gift', (data) => {
    if (data?.giftType === 1 && !data?.repeatEnd) {
      return;
    }
    const count = data?.repeatCount || 1;
    const diamondCount = (data?.diamondCount || 1) * count;

    io.emit('tug_gift', {
      userId: String(data?.userId || data?.uniqueId || Date.now()),
      nickname: data?.nickname || data?.uniqueId || 'İzleyici',
      giftName: data?.giftName || 'Hediye',
      count,
      diamondCount
    });
  });

  tiktokConnection.on('disconnected', () => {
    currentStatus = {
      connected: false,
      username,
      message: 'TikTok bağlantısı koptu, yeniden deneniyor...'
    };
    io.emit('status', currentStatus);
    setTimeout(() => startTikTokListener(username), 5000);
  });
}

io.on('connection', (socket) => {
  socket.emit('status', currentStatus);

  socket.on('set_username', (rawUsername) => {
    const clean = String(rawUsername || '').replace(/^@/, '').trim();
    currentStatus.username = clean;
    if (!clean) {
      currentStatus.connected = false;
      currentStatus.message = 'Kullanıcı adı temizlendi (Test modu aktif)';
      io.emit('status', currentStatus);
      return;
    }
    currentStatus.message = `@${clean} aranıyor...`;
    io.emit('status', currentStatus);
    startTikTokListener(clean);
  });

  socket.on('sim_team', ({ nickname, team }) => {
    const name =
      (nickname || '').trim() || `Oyuncu_${Math.floor(Math.random() * 900 + 100)}`;
    io.emit('team_join', {
      userId: `sim_${name.toLowerCase()}`,
      nickname: name,
      team: team === 'blue' ? 'blue' : 'red'
    });
  });

  socket.on('sim_pull', ({ nickname, team, power }) => {
    const name =
      (nickname || '').trim() || (team === 'blue' ? 'MaviCekici' : 'KirmiziCekici');
    io.emit('tug_gift', {
      userId: `sim_${name.toLowerCase()}`,
      nickname: name,
      team: team === 'blue' ? 'blue' : 'red',
      giftName: 'Güç Hediyesi',
      count: 1,
      diamondCount: Number(power) || 10
    });
  });
});

server.listen(PORT, () => {
  console.log(`Sunucu ${PORT} portunda çalışıyor | Klasör: ${publicDir}`);
  if (TIKTOK_USERNAME) {
    startTikTokListener(TIKTOK_USERNAME);
  }
});
