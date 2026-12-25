const crypto = require('crypto');
const admin = require('firebase-admin');

// Firebase Admin SDK (Bir kez başlatılır)
if (!admin.apps.length) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: "https://chatango-45df4-default-rtdb.firebaseio.com"
  });
}

const db = admin.database();

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).send('Sadece POST kabul edilir');
  }

  try {
    const { res: shopierRes, hash } = req.body;
    const osbUsername = process.env.SHOPIER_OSB_USER; // Shopier OSB Kullanıcı Adı
    const osbKey = process.env.SHOPIER_OSB_KEY;       // Shopier OSB Şifre/Key

    // 1. Güvenlik: İstek gerçekten Shopier'den mi geliyor? (HMAC-SHA256)
    const expectedHash = crypto
      .createHmac('sha256', osbKey)
      .update(shopierRes + osbUsername)
      .digest('hex');

    if (hash !== expectedHash) {
      return res.status(403).send('Gecersiz imza');
    }

    // 2. Shopier verisini çöz (Base64 -> JSON)
    const data = JSON.parse(Buffer.from(shopierRes, 'base64').toString('utf8'));

    // 3. Kullanıcının Firebase UID bilgisini al
    // (Kullanıcıya siparişte not olarak UID'sini yazdırabilir veya custom field ile gönderebilirsin)
    const uid = (data.order_note || data.custom_field || '').trim();

    if (uid && uid.length > 10) {
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
      await db.ref(`users/${uid}`).update({
        plan: 'pro',
        proUntil: Date.now() + thirtyDaysMs, // 30 günlük otomatik abonelik
        lastOrderId: data.orderid || ''
      });
      console.log(`Otomatik PRO verildi: ${uid}`);
    }

    // Shopier'e "aldım, tekrar gönderme" cevabı
    return res.status(200).send('success');
  } catch (err) {
    console.error('Webhook hatası:', err);
    return res.status(500).send('error');
  }
};
