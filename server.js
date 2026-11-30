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

// Hediye eşleştirme tablosu (küçük harfle eşleştirilir)
const GIFT_TABLE = {
  'gül': 1,
  'gul': 1,
  'rose': 1,
  'kalp': 5,
  'çay': 10,
  'cay': 10,
  'parfüm': 20,
  'parfum': 20,
  'taç': 50,
  'tac': 50,
  'aslan': 299,
  'galaksi': 1000
};

function getGiftDiamonds(giftName, rawDiamondCount) {
  const cleanName = String(giftName || '').toLowerCase().trim();
  if (cleanName && Object.prototype.hasOwnProperty.call(GIFT_TABLE, cleanName)) {
    return GIFT_TABLE[cleanName];
  }
  const parsed = Number(rawDiamondCount);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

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

const userTeamMap = new Map();
let nextAutoTeam = 'red';

function resolveTeamForUser(userId) {
  if (userTeamMap.has(userId)) {
    return userTeamMap.get(userId);
  }
  const assigned = nextAutoTeam;
  nextAutoTeam = nextAutoTeam === 'red' ? 'blue' : 'red';
  userTeamMap.set(userId, assigned);
  return assigned;
}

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

  tiktokConnection.on('chat', (data) => {
    const comment = String(data?.comment || '').toLowerCase().trim();
    const userId = String(data?.userId || data?.uniqueId || '');
    const nickname = data?.nickname || data?.uniqueId || 'İzleyici';
    if (!userId) return;

    if (comment.includes('kırmızı') || comment.includes('kirmizi') || comment === 'red') {
      userTeamMap.set(userId, 'red');
      io.emit('team_join', { userId, nickname, team: 'red' });
    } else if (comment.includes('mavi') || comment === 'blue') {
      userTeamMap.set(userId, 'blue');
      io.emit('team_join', { userId, nickname, team: 'blue' });
    }
  });

  tiktokConnection.on('gift', (data) => {
    if (data?.giftType === 1 && !data?.repeatEnd) {
      return;
    }
    const userId = String(data?.userId || data?.uniqueId || Date.now());
    const nickname = data?.nickname || data?.uniqueId || 'İzleyici';
    const giftName = data?.giftName || 'Gül';
    const count = Math.max(1, Number(data?.repeatCount) || 1);
    const unitDiamonds = getGiftDiamonds(giftName, data?.diamondCount);
    const diamondCount = unitDiamonds * count;
    const team = resolveTeamForUser(userId);

    io.emit('tug_gift', {
      userId,
      nickname,
      team,
      giftName,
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
    const cleanTeam = team === 'blue' ? 'blue' : 'red';
    const name = (nickname || '').trim() || `Oyuncu_${Math.floor(Math.random() * 900 + 100)}`;
    const userId = `sim_${name.toLowerCase()}`;
    userTeamMap.set(userId, cleanTeam);
    io.emit('team_join', { userId, nickname: name, team: cleanTeam });
  });

  socket.on('sim_pull', ({ nickname, team, power, giftName }) => {
    const cleanTeam = team === 'blue' ? 'blue' : 'red';
    const name = (nickname || '').trim() || (cleanTeam === 'blue' ? 'MaviCekici' : 'KirmiziCekici');
    const userId = `sim_${name.toLowerCase()}`;
    const resolvedTeam = userTeamMap.get(userId) || cleanTeam;
    userTeamMap.set(userId, resolvedTeam);
    const chosenGift = giftName || 'Gül';
    const diamonds = getGiftDiamonds(chosenGift, power || 10);

    io.emit('tug_gift', {
      userId,
      nickname: name,
      team: resolvedTeam,
      giftName: chosenGift,
      count: 1,
      diamondCount: diamonds
    });
  });
});

server.listen(PORT, () => {
  console.log(`Sunucu ${PORT} portunda çalışıyor | Klasör: ${publicDir}`);
  if (TIKTOK_USERNAME) {
    startTikTokListener(TIKTOK_USERNAME);
  }
});
