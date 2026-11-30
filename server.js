const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);

let io = null;
try {
  const { Server } = require('socket.io');
  io = new Server(server);
} catch (err) {
  console.error('socket.io yüklenemedi:', err.message);
}

let TikTokClient = null;
try {
  const TikTokConnector = require('tiktok-live-connector');
  TikTokClient =
    TikTokConnector.WebcastPushConnection ||
    TikTokConnector.TikTokLiveConnection ||
    TikTokConnector;
} catch (err) {
  console.error('tiktok-live-connector yüklenemedi:', err.message);
}

const PORT = process.env.PORT || 3000;
const TIKTOK_USERNAME = process.env.TIKTOK_USERNAME || '';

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
  const candidates = [
    path.join(publicDir, 'index.html'),
    path.join(__dirname, 'Public', 'index.html'),
    path.join(__dirname, 'public', 'index.html'),
    path.join(__dirname, 'index.html')
  ];
  const found = candidates.find((p) => fs.existsSync(p));
  if (found) {
    return res.sendFile(found);
  }
  res.status(404).send('index.html bulunamadi');
});

const userTeamMap = new Map();
let nextAutoTeam = 'red';

function resolveTeamForUser(userId) {
  if (userTeamMap.has(userId)) return userTeamMap.get(userId);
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
    : 'Test modu aktif'
};

function emitAll(eventName, data) {
  if (io) io.emit(eventName, data);
}

function startTikTokListener(username) {
  if (!username || !TikTokClient) {
    currentStatus = {
      connected: false,
      username,
      message: TikTokClient ? 'Kullanıcı adı yok' : 'TikTok modülü bulunamadı (Test modu)'
    };
    emitAll('status', currentStatus);
    return;
  }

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
      message: `İstemci hatası: ${err.message}`
    };
    emitAll('status', currentStatus);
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
      emitAll('status', currentStatus);
    })
    .catch((err) => {
      currentStatus = {
        connected: false,
        username,
        message: `Bağlantı hatası: ${err?.message || err}`
      };
      emitAll('status', currentStatus);
    });

  tiktokConnection.on('chat', (data) => {
    const comment = String(data?.comment || '').toLowerCase().trim();
    const userId = String(data?.userId || data?.uniqueId || '');
    const nickname = data?.nickname || data?.uniqueId || 'İzleyici';
    if (!userId) return;

    if (comment.includes('kırmızı') || comment.includes('kirmizi') || comment === 'red') {
      userTeamMap.set(userId, 'red');
      emitAll('team_join', { userId, nickname, team: 'red' });
    } else if (comment.includes('mavi') || comment === 'blue') {
      userTeamMap.set(userId, 'blue');
      emitAll('team_join', { userId, nickname, team: 'blue' });
    }
  });

  tiktokConnection.on('gift', (data) => {
    if (data?.giftType === 1 && !data?.repeatEnd) return;
    const userId = String(data?.userId || data?.uniqueId || Date.now());
    const nickname = data?.nickname || data?.uniqueId || 'İzleyici';
    const giftName = data?.giftName || 'Gül';
    const count = Math.max(1, Number(data?.repeatCount) || 1);
    const unitDiamonds = getGiftDiamonds(giftName, data?.diamondCount);
    const diamondCount = unitDiamonds * count;
    const team = resolveTeamForUser(userId);

    emitAll('tug_gift', {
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
      message: 'Bağlantı koptu, yeniden deneniyor...'
    };
    emitAll('status', currentStatus);
    setTimeout(() => startTikTokListener(username), 5000);
  });
}

if (io) {
  io.on('connection', (socket) => {
    socket.emit('status', currentStatus);

    socket.on('set_username', (rawUsername) => {
      const clean = String(rawUsername || '').replace(/^@/, '').trim();
      currentStatus.username = clean;
      if (!clean) {
        currentStatus.connected = false;
        currentStatus.message = 'Test modu aktif';
        emitAll('status', currentStatus);
        return;
      }
      currentStatus.message = `@${clean} aranıyor...`;
      emitAll('status', currentStatus);
      startTikTokListener(clean);
    });

    socket.on('sim_team', ({ nickname, team }) => {
      const cleanTeam = team === 'blue' ? 'blue' : 'red';
      const name = (nickname || '').trim() || `Oyuncu_${Math.floor(Math.random() * 900 + 100)}`;
      const userId = `sim_${name.toLowerCase()}`;
      userTeamMap.set(userId, cleanTeam);
      emitAll('team_join', { userId, nickname: name, team: cleanTeam });
    });

    socket.on('sim_pull', ({ nickname, team, power, giftName }) => {
      const cleanTeam = team === 'blue' ? 'blue' : 'red';
      const name = (nickname || '').trim() || (cleanTeam === 'blue' ? 'MaviCekici' : 'KirmiziCekici');
      const userId = `sim_${name.toLowerCase()}`;
      const resolvedTeam = userTeamMap.get(userId) || cleanTeam;
      userTeamMap.set(userId, resolvedTeam);
      const chosenGift = giftName || 'Gül';
      const diamonds = getGiftDiamonds(chosenGift, power || 10);

      emitAll('tug_gift', {
        userId,
        nickname: name,
        team: resolvedTeam,
        giftName: chosenGift,
        count: 1,
        diamondCount: diamonds
      });
    });
  });
}

server.listen(PORT, () => {
  console.log(`Sunucu ${PORT} portunda çalışıyor | Klasör: ${publicDir}`);
  if (TIKTOK_USERNAME) {
    startTikTokListener(TIKTOK_USERNAME);
  }
});
                      
