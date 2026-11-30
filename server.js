const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { WebcastPushConnection } = require('tiktok-live-connector');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const TIKTOK_USERNAME = process.env.TIKTOK_USERNAME || '';

app.use(express.static(path.join(__dirname, 'public')));

let tiktokConnection = null;
let currentStatus = {
  connected: false,
  username: TIKTOK_USERNAME,
  message: TIKTOK_USERNAME ? 'TikTok bağlantısı bekleniyor...' : 'Kullanıcı adı ayarlanmadı (Test modu aktif)'
};

function startTikTokListener(username) {
  if (!username) return;

  if (tiktokConnection) {
    try {
      tiktokConnection.disconnect();
    } catch (e) {}
  }

  tiktokConnection = new WebcastPushConnection(username, {
    enableExtendedGiftInfo: true
  });

  tiktokConnection
    .connect()
    .then((state) => {
      currentStatus = {
        connected: true,
        username,
        message: `Bağlandı: @${username} (Oda ID: ${state.roomId})`
      };
      io.emit('status', currentStatus);
    })
    .catch((err) => {
      currentStatus = {
        connected: false,
        username,
        message: `Bağlantı kurulamadı: ${err.message || err}`
      };
      io.emit('status', currentStatus);
    });

  tiktokConnection.on('member', (data) => {
    io.emit('fish_join', {
      userId: data.userId || data.uniqueId,
      nickname: data.nickname || data.uniqueId
    });
  });

  tiktokConnection.on('gift', (data) => {
    // Seri hediyelerde (streak) yalnızca tamamlandığında veya her adımda işlemek için:
    if (data.giftType === 1 && !data.repeatEnd) {
      return;
    }
    const count = data.repeatCount || 1;
    const diamondCount = (data.diamondCount || 1) * count;

    io.emit('fish_gift', {
      userId: data.userId || data.uniqueId,
      nickname: data.nickname || data.uniqueId,
      giftName: data.giftName || 'Hediye',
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

  // Canlı yayından kullanıcı adı değiştirmek için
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

  // Yayın açmadan test etmek için simülasyon olayları
  socket.on('sim_join', (nickname) => {
    const name = (nickname || '').trim() || `Izleyici_${Math.floor(Math.random() * 900 + 100)}`;
    io.emit('fish_join', {
      userId: `sim_${name.toLowerCase()}`,
      nickname: name
    });
  });

  socket.on('sim_gift', ({ nickname, diamondCount, giftName }) => {
    const name = (nickname || '').trim() || 'TestKullanici';
    io.emit('fish_gift', {
      userId: `sim_${name.toLowerCase()}`,
      nickname: name,
      giftName: giftName || 'Gül',
      count: 1,
      diamondCount: Number(diamondCount) || 1
    });
  });
});

server.listen(PORT, () => {
  console.log(`Sunucu ${PORT} portunda çalışıyor`);
  if (TIKTOK_USERNAME) {
    startTikTokListener(TIKTOK_USERNAME);
  }
});
