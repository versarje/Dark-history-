import {
  onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  ref, get, set, update, push, remove,
  onValue, onDisconnect, query, limitToLast, serverTimestamp, off
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { auth, db, $, sanitizeUser, sanitizeSlug, escapeHtml, userToEmail, MY_DEVICE_ID } from "./config.js";

// ==================== SÜPER ADMİN AYARI ====================
const SUPER_ADMIN_USERNAME = "versarje";
const SLOT_COUNT = 5;

let currentUser = null;
let currentUsername = "";
let isGuest = false;
let userProfile = null;
let ownedRooms = [];
let openTabs = [];
let currentRoom = null;
let currentRoomMeta = null;
let currentRoomRanks = {};
let currentIsOwner = false;
let currentIsMod = false;
let managingRoom = null;
let pmTarget = null;
let replyTarget = null;
let editingKey = null;
let searchTerm = "";
let cachedMessages = [];
let lastMsgCount = 0;
let initialMsgLoaded = false;
let lastDeletedMsg = null;
let undoTimer = null;
let typingTimer = null;
let activeListeners = [];
let activeDMPartner = null;
let soundOn = localStorage.getItem("ch_sound") !== "0";

let msgTimestamps = [];
let floodStrikes = 0;
let lastMsgText = "";

let cachedAdmChannels = [];
let cachedAdmUsers = [];

const isSuperAdmin = () => !isGuest && currentUsername === SUPER_ADMIN_USERNAME;
const emailToKey = (em) => (em || "").toLowerCase().replace(/\./g, ",").replace(/[#$[\]]/g, "_");

// Harici MP3 gerektirmeyen Web Audio API bildirim sesi
const playBeep = (isMention = false) => {
  if (!soundOn || userProfile?.dnd) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isMention ? "triangle" : "sine";
    osc.frequency.setValueAtTime(isMention ? 880 : 520, ctx.currentTime);
    if (isMention) osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  } catch {}
};

if (localStorage.getItem("ch_theme") === "light") document.body.classList.add("light-theme");
window.toggleTheme = () => {
  document.body.classList.toggle("light-theme");
  localStorage.setItem("ch_theme", document.body.classList.contains("light-theme") ? "light" : "dark");
};

const showView = (id) => { document.querySelectorAll(".view").forEach(v => v.classList.remove("active")); $(id).classList.add("active"); };
window.closeModal = (id) => $(id).classList.remove("open");

const renderAvatarHtml = (nick, color, avatarUrl, size = 28) => {
  if (avatarUrl && /^https?:\/\//i.test(avatarUrl)) return `<img class="avatar" src="${escapeHtml(avatarUrl)}" style="width:${size}px;height:${size}px;" alt="" onerror="this.style.display='none'" />`;
  return `<span class="avatar" style="width:${size}px;height:${size}px;background:${escapeHtml(color || '#ff5722')};">${escapeHtml((nick || "?").charAt(0).toUpperCase())}</span>`;
};

const logAudit = (roomSlug, action) => {
  push(ref(db, `rooms/${roomSlug}/audit`), { by: currentUsername, action, ts: serverTimestamp() });
};

const formatMessageText = (rawText) => {
  let out = escapeHtml(rawText || "");
  out = out.replace(/(^|\s)(@[a-zA-Z0-9_]+)/g, `$1<span style="background:rgba(255,152,0,0.22);color:#ffb74d;padding:0 4px;border-radius:4px;font-weight:600;">$2</span>`);
  const imgM = (rawText || "").match(/(https?:\/\/[^\s]+\.(?:jpg|jpeg|png|gif|webp)(?:\?[^\s]*)?)/i);
  if (imgM) out += `<img class="chat-img" src="${escapeHtml(imgM[0])}" loading="lazy" alt="görsel" />`;
  const ytM = (rawText || "").match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  if (ytM) {
    const vid = ytM[1];
    out += `<a class="media-card" href="https://www.youtube.com/watch?v=${vid}" target="_blank" rel="noopener"><img src="https://img.youtube.com/vi/${vid}/hqdefault.jpg" loading="lazy" /><div class="media-card-info">▶️ YouTube Videosunu Aç</div></a>`;
  }
  const ttM = (rawText || "").match(/(https?:\/\/(?:www\.|vm\.)?tiktok\.com\/[^\s]+)/i);
  if (ttM) {
    out += `<a class="media-card" href="${escapeHtml(ttM[1])}" target="_blank" rel="noopener"><div class="media-card-info">🎵 TikTok Videosunu Aç</div></a>`;
  }
  return out;
};

// Dinamik UI Yardımcıları (Pin çubuğu, Yazıyor göstergesi)
const ensurePinnedBar = () => {
  let bar = $("pinned-msg-bar");
  if (!bar && $("messages")) {
    bar = document.createElement("div");
    bar.id = "pinned-msg-bar";
    bar.style.cssText = "display:none;align-items:center;justify-content:space-between;gap:8px;padding:6px 12px;background:rgba(255,152,0,0.14);border-bottom:1px solid rgba(255,152,0,0.35);font-size:12px;";
    $("messages").parentNode.insertBefore(bar, $("messages"));
  }
  return bar;
};

const ensureTypingBar = () => {
  let bar = $("typing-indicator-bar");
  if (!bar && $("composer")) {
    bar = document.createElement("div");
    bar.id = "typing-indicator-bar";
    bar.style.cssText = "display:none;padding:2px 12px;font-size:11px;color:var(--muted,#aaa);font-style:italic;";
    $("composer").parentNode.insertBefore(bar, $("composer"));
  }
  return bar;
};

// EKSİK KULLANICI ALANLARINI OTOMATİK TAMAMLAMA
async function ensureCompleteUserProfile(uname, user, existingData) {
  const data = existingData || {};
  const patch = {};
  if (!data.username) patch.username = uname;
  if (!data.nick) patch.nick = uname;
  if (!data.color) patch.color = "#ff7043";
  if (data.avatar === undefined) patch.avatar = "";
  if (!data.uid && user?.uid) patch.uid = user.uid;
  if (!data.deviceId && MY_DEVICE_ID) patch.deviceId = MY_DEVICE_ID;
  if (!data.createdAt) patch.createdAt = serverTimestamp();

  const merged = { ...data, ...patch };
  if (Object.keys(patch).length > 0) {
    try {
      await update(ref(db, `users/${uname}`), patch);
    } catch (e) {
      console.warn("Profil otomatik tamamlama hatası:", e);
    }
  }
  try {
    const uRef = ref(db, `usernames/${uname}`);
    if (!(await get(uRef)).exists() && user?.uid) {
      await set(uRef, user.uid);
    }
  } catch (e) {
    console.warn("usernames tamamlama hatası:", e);
  }
  return merged;
}

// AUTH
let authMode = "login";
$("tabLogin").onclick = () => {
  authMode = "login"; $("tabLogin").classList.add("active"); $("tabRegister").classList.remove("active");
  $("nickField").style.display = "none"; $("emailField").style.display = "none";
  $("authEmail").required = false;
  $("authSubmit").textContent = "Giriş Yap"; $("authErr").textContent = "";
};
$("tabRegister").onclick = () => {
  authMode = "register"; $("tabRegister").classList.add("active"); $("tabLogin").classList.remove("active");
  $("nickField").style.display = "block"; $("emailField").style.display = "block";
  $("authEmail").required = true;
  $("authSubmit").textContent = "Üye Ol"; $("authErr").textContent = "";
};

$("authForm").onsubmit = async (e) => {
  e.preventDefault();
  $("authErr").textContent = "";
  const btn = $("authSubmit");
  const oldBtnText = btn.textContent;

  const uname = sanitizeUser($("authUsername").value);
  const pass = $("authPass").value;
  if (uname.length < 3) {
    $("authErr").textContent = "Kullanıcı adı en az 3 karakter olmalı.";
    return;
  }

  const email = userToEmail(uname);
  btn.disabled = true;
  btn.textContent = authMode === "register" ? "Kaydediliyor..." : "Giriş yapılıyor...";

  try {
    if (authMode === "register") {
      const realEmail = $("authEmail").value.trim().toLowerCase();
      if (!realEmail || !realEmail.includes("@")) {
        $("authErr").textContent = "Geçerli bir e-posta adresi gir.";
        return;
      }
      const emailKey = emailToKey(realEmail);
      const nick = $("authNick").value.trim().slice(0, 20) || uname;

      // Önce hesabı oluştur (böylece auth != null olur, Firebase kuralları engellemez)
      const cred = await createUserWithEmailAndPassword(auth, email, pass);

      // Kullanıcı adı / e-posta kaydını kontrol et ve kaydet
      const uExists = await get(ref(db, `usernames/${uname}`));
      const eExists = await get(ref(db, `contactEmails/${emailKey}`));
      if (uExists.exists() || eExists.exists()) {
        $("authErr").textContent = "Bu kullanıcı adı veya e-posta zaten kayıtlı.";
        return;
      }

      await set(ref(db, `usernames/${uname}`), cred.user.uid);
      await set(ref(db, `contactEmails/${emailKey}`), uname);
      await set(ref(db, `users/${uname}`), {
        username: uname, nick, contactEmail: realEmail, color: "#ff7043", avatar: "",
        uid: cred.user.uid, deviceId: MY_DEVICE_ID, createdAt: serverTimestamp()
      });

      alert(`Tebrikler @${uname}! Üyeliğiniz başarıyla oluşturuldu, hoş geldiniz.`);
    } else {
      await signInWithEmailAndPassword(auth, email, pass);
    }
  } catch (err) {
    console.error("Auth hatası:", err);
    if (err.code === "auth/email-already-in-use") {
      $("authErr").textContent = "Bu kullanıcı adı zaten alınmış.";
    } else if (err.code === "auth/weak-password") {
      $("authErr").textContent = "Şifre en az 6 karakter olmalı.";
    } else if (err.message && err.message.includes("invalid-credential")) {
      $("authErr").textContent = "Kullanıcı adı veya şifre hatalı.";
    } else {
      $("authErr").textContent = "Hata: " + (err.code || err.message);
    }
  } finally {
    btn.disabled = false;
    btn.textContent = oldBtnText;
  }
};

$("btnLogout").onclick = () => signOut(auth);

const urlParams = new URLSearchParams(window.location.search);
onAuthStateChanged(auth, async (user) => {
  try {
    const targetRoom = sanitizeSlug(urlParams.get("room"));
    if (!user) {
      if (targetRoom) {
        const mSnap = await get(ref(db, `rooms/${targetRoom}/meta`));
        if (mSnap.exists() && mSnap.val().allowGuest && !mSnap.val().globalBanned) {
          isGuest = true;
          currentUsername = "misafir_" + Math.floor(100 + Math.random() * 899);
          currentUser = { uid: currentUsername };
          userProfile = { username: currentUsername, nick: currentUsername, color: "#90caf9", avatar: "" };
          enterRoom(targetRoom); return;
        }
      }
      cleanupRoomListeners(); showView("view-landing"); return;
    }
    isGuest = false; currentUser = user; currentUsername = user.email.split("@")[0];
    const pSnap = await get(ref(db, `users/${currentUsername}`));
    const existing = pSnap.exists() ? pSnap.val() : null;
    userProfile = await ensureCompleteUserProfile(currentUsername, user, existing);

    if (userProfile.globalBanned && currentUsername !== SUPER_ADMIN_USERNAME) {
      alert("Hesabınız genel yönetici tarafından yasaklanmıştır.");
      await signOut(auth);
      return;
    }

    if (targetRoom) enterRoom(targetRoom); else goDashboard();
  } catch (err) {
    alert("Giriş hatası: " + err.message);
  }
});

// DASHBOARD
window.goDashboard = async () => {
  cleanupRoomListeners(); currentRoom = null; showView("view-dashboard");

  const admBtn = $("btnOpenAdmin");
  if (admBtn) admBtn.style.display = isSuperAdmin() ? "inline-flex" : "none";

  const ownedSnap = await get(ref(db, `users/${currentUsername}/ownedRooms`));
  const visitedSnap = await get(ref(db, `users/${currentUsername}/visitedRooms`));
  ownedRooms = ownedSnap.exists() ? Object.keys(ownedSnap.val()) : [];
  const visitedKeys = visitedSnap.exists() ? Object.keys(visitedSnap.val()) : [];

  if (ownedRooms.length > 0) {
    $("ownerSection").style.display = "block";
    if ($("btnCreateFirstChannel")) $("btnCreateFirstChannel").style.display = "none";
    const oList = $("ownedChannelsList"); oList.innerHTML = "";
    for (const slug of ownedRooms) {
      const meta = (await get(ref(db, `rooms/${slug}/meta`))).val() || { title: slug };
      const item = document.createElement("div"); item.className = "ch-item";
      item.innerHTML = `<div class="ch-meta"><h3>#${escapeHtml(slug)} <span class="tag owner">Sahip</span></h3><p>${escapeHtml(meta.title || slug)}</p></div><div style="display:flex;gap:5px;"><button class="btn btn-sec btn-sm" onclick="openManage('${slug}')">⚙️ Yönet</button><button class="btn btn-primary btn-sm" onclick="enterRoom('${slug}')">Gir</button></div>`;
      oList.appendChild(item);
    }
  } else {
    $("ownerSection").style.display = "none";
    if ($("btnCreateFirstChannel")) $("btnCreateFirstChannel").style.display = "none";
  }

  const vList = $("visitedChannelsList"); vList.innerHTML = "";
  const filtered = visitedKeys.filter(k => !ownedRooms.includes(k));
  if (!filtered.length) vList.innerHTML = `<div class="empty">Henüz ziyaret ettiğin kanal yok.</div>`;
  else {
    for (const slug of filtered) {
      const m = (await get(ref(db, `rooms/${slug}/meta`))).val();
      if (!m || m.globalBanned) continue;
      const item = document.createElement("div"); item.className = "ch-item";
      item.innerHTML = `<div class="ch-meta"><h3>#${escapeHtml(slug)}</h3><p>${escapeHtml(m.title)}</p></div><button class="btn btn-primary btn-sm" onclick="enterRoom('${slug}')">Gir</button>`;
      vList.appendChild(item);
    }
  }

  // KEŞFET (5'li Vitrin Slotu -> Kalanlar Otomatik Online Sayısına Göre)
  const dList = $("discoverChannelsList"); dList.innerHTML = "";
  let allSnap = null;
  let slotsObj = {};
  try {
    allSnap = await get(ref(db, "rooms"));
  } catch (e) {
    dList.innerHTML = `<div class="empty">Kanallar yüklenemedi: ${escapeHtml(e.message)}</div>`;
    return;
  }
  try {
    const slotSnap = await get(ref(db, "settings/discoverSlots"));
    if (slotSnap.exists()) slotsObj = slotSnap.val() || {};
  } catch (e) {
    console.warn("discoverSlots okunamadı:", e);
  }

  const slotSlugs = [];
  for (let i = 1; i <= SLOT_COUNT; i++) {
    const s = sanitizeSlug(slotsObj[`slot${i}`] || "");
    if (s && !slotSlugs.includes(s)) slotSlugs.push(s);
  }

  const pubMap = {};
  const rest = [];
  if (allSnap && allSnap.exists()) {
    Object.entries(allSnap.val()).forEach(([slug, r]) => {
      if (!r.meta || r.meta.password || r.meta.globalBanned) return;
      const obj = { slug, meta: r.meta, online: r.online ? Object.keys(r.online).length : 0 };
      pubMap[slug] = obj;
      if (!slotSlugs.includes(slug)) rest.push(obj);
    });
  }

  rest.sort((a, b) => b.online - a.online);
  const pinnedItems = slotSlugs.filter(s => pubMap[s]).map(s => pubMap[s]);
  const finalList = [...pinnedItems, ...rest].slice(0, 30);

  if (!finalList.length) {
    dList.innerHTML = `<div class="empty">Henüz herkese açık kanal yok.</div>`;
  } else {
    finalList.forEach(r => {
      const isPinned = slotSlugs.includes(r.slug);
      const item = document.createElement("div"); item.className = "ch-item";
      item.innerHTML = `<div class="ch-meta"><h3>${isPinned ? "📌 " : ""}#${escapeHtml(r.slug)} <span class="tag live">● ${r.online}</span></h3><p>${escapeHtml(r.meta.title)}</p></div><button class="btn btn-sec btn-sm" onclick="enterRoom('${r.slug}')">Katıl</button>`;
      dList.appendChild(item);
    });
  }
};

// ==================== GENEL YÖNETİCİ (SÜPER ADMIN) PANELİ ====================
window.openAdminPanel = async () => {
  if (!isSuperAdmin()) { alert("Yetkiniz yok."); return; }
  showView("view-admin");
  await Promise.all([renderAdmDiscover(), renderAdmChannels(), renderAdmUsers()]);
};

// 5'Lİ SABİT VİTRİN (SLOT) SİSTEMİ
async function renderAdmDiscover() {
  const box = $("admDiscoverList");
  if (!box) return;
  try {
    const slotSnap = await get(ref(db, "settings/discoverSlots"));
    const slots = slotSnap.exists() ? (slotSnap.val() || {}) : {};
    box.innerHTML = "";

    const hint = document.createElement("div");
    hint.style.cssText = "font-size:11px; color:var(--text-faint); margin-bottom:8px;";
    hint.textContent = "Keşfet'in en üstünde görünecek 5 sabit vitrin koltuğu. Kalan kanallar altta online sayısına göre otomatik dizilir.";
    box.appendChild(hint);

    for (let i = 1; i <= SLOT_COUNT; i++) {
      const key = `slot${i}`;
      const currentVal = slots[key] || "";

      const row = document.createElement("div");
      row.className = "list-row";
      row.style.gap = "8px";
      row.style.flexWrap = "wrap";

      const label = document.createElement("span");
      label.style.minWidth = "70px";
      label.innerHTML = `<b>Slot ${i}</b>`;

      const input = document.createElement("input");
      input.type = "text";
      input.value = currentVal;
      input.placeholder = "Kanal adı (ör: genel)";
      input.style.cssText = "flex:1; min-width:140px; padding:6px 8px; border-radius:6px; border:1px solid var(--border); background:var(--bg); color:var(--text);";

      const saveBtn = document.createElement("button");
      saveBtn.type = "button";
      saveBtn.className = "btn btn-primary btn-sm";
      saveBtn.textContent = "Kaydet";
      saveBtn.onclick = async () => {
        try {
          const slug = sanitizeSlug(input.value);
          if (!slug) {
            await remove(ref(db, `settings/discoverSlots/${key}`));
            alert(`İşlem başarılı! Slot ${i} temizlendi.`);
          } else {
            const mSnap = await get(ref(db, `rooms/${slug}/meta`));
            if (!mSnap.exists()) { alert(`#${slug} kanalı bulunamadı!`); return; }
            await set(ref(db, `settings/discoverSlots/${key}`), slug);
            alert(`İşlem başarılı! Slot ${i} → #${slug}`);
          }
          await renderAdmDiscover();
        } catch (e) { alert("Kaydetme hatası: " + e.message); }
      };

      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "btn btn-danger btn-sm";
      clearBtn.textContent = "Sil";
      clearBtn.onclick = async () => {
        try {
          await remove(ref(db, `settings/discoverSlots/${key}`));
          await renderAdmDiscover();
          alert(`İşlem başarılı! Slot ${i} boşaltıldı.`);
        } catch (e) { alert("Silme hatası: " + e.message); }
      };

      row.append(label, input, saveBtn, clearBtn);
      box.appendChild(row);
    }
  } catch (e) {
    box.innerHTML = `<div class="empty">Okuma hatası: ${escapeHtml(e.message)}</div>`;
  }
}

if ($("btnAdmDiscAdd")) {
  $("btnAdmDiscAdd").onclick = async () => {
    try {
      const slug = sanitizeSlug($("admDiscSlug").value);
      if (!slug) return;
      const mSnap = await get(ref(db, `rooms/${slug}/meta`));
      if (!mSnap.exists()) { alert(`#${slug} kanalı bulunamadı.`); return; }

      const slotSnap = await get(ref(db, "settings/discoverSlots"));
      const slots = slotSnap.exists() ? (slotSnap.val() || {}) : {};
      let targetKey = null;
      for (let i = 1; i <= SLOT_COUNT; i++) {
        if (slots[`slot${i}`] === slug) { alert(`#${slug} zaten Slot ${i} içinde.`); return; }
        if (!targetKey && !slots[`slot${i}`]) targetKey = `slot${i}`;
      }
      if (!targetKey) { alert("5 slotun tamamı dolu! Önce bir slotu değiştirin veya silin."); return; }
      await set(ref(db, `settings/discoverSlots/${targetKey}`), slug);
      $("admDiscSlug").value = "";
      await renderAdmDiscover();
      alert(`İşlem başarılı! #${slug} → ${targetKey.replace("slot", "Slot ")}`);
    } catch (e) { alert("Ekleme hatası: " + e.message); }
  };
}

if ($("btnAdmDiscClear")) {
  $("btnAdmDiscClear").onclick = async () => {
    if (!confirm("5 vitrin slotunun tamamı temizlensin mi?")) return;
    try {
      await remove(ref(db, "settings/discoverSlots"));
      await renderAdmDiscover();
      alert("İşlem başarılı! Tüm slotlar temizlendi.");
    } catch (e) { alert("Temizleme hatası: " + e.message); }
  };
}

// ADMIN KANALLAR + ANLIK ARAMA
const drawAdmChannels = (filter = "") => {
  const box = $("admChannelsList");
  if (!box) return;
  const q = filter.toLowerCase().trim();
  const filtered = cachedAdmChannels.filter(c =>
    !q || c.slug.includes(q) || c.title.toLowerCase().includes(q) || c.owner.toLowerCase().includes(q)
  );
  if (!filtered.length) {
    box.innerHTML = `<div class="empty">Eşleşen kanal bulunamadı.</div>`;
    return;
  }
  box.innerHTML = filtered.map(c => `
    <div class="list-row" style="flex-wrap:wrap;">
      <div>
        <b>#${escapeHtml(c.slug)}</b> ${c.banned ? `<span class="tag" style="color:#f87171;">YASAKLI</span>` : ""}
        <div style="font-size:11px; color:var(--text-faint);">${escapeHtml(c.title)} • Kurucu: @${escapeHtml(c.owner)}</div>
      </div>
      <div style="display:flex; gap:4px; flex-wrap:wrap;">
        <button class="btn btn-sec btn-sm" onclick="admToggleRoomBan('${escapeHtml(c.slug)}', ${!c.banned})">${c.banned ? "Yasağı Kaldır" : "Yasakla"}</button>
        <button class="btn btn-sec btn-sm" onclick="admClearRoomMsgs('${escapeHtml(c.slug)}')">Mesajları Sil</button>
        <button class="btn btn-danger btn-sm" onclick="admDeleteRoom('${escapeHtml(c.slug)}')">Kanalı Sil</button>
      </div>
    </div>
  `).join("");
};

async function renderAdmChannels() {
  const box = $("admChannelsList");
  if (!box) return;
  if (!$("admChSearchInput")) {
    const inp = document.createElement("input");
    inp.id = "admChSearchInput";
    inp.type = "search";
    inp.placeholder = "Kanal adı, başlık veya kurucu ara...";
    inp.style.cssText = "width:100%;margin-bottom:8px;padding:7px 10px;border-radius:6px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-size:12px;";
    inp.oninput = (e) => drawAdmChannels(e.target.value);
    box.parentNode.insertBefore(inp, box);
  }
  const snap = await get(ref(db, "rooms"));
  if (!snap.exists()) { cachedAdmChannels = []; drawAdmChannels(); return; }
  const rooms = snap.val();
  cachedAdmChannels = Object.keys(rooms).map(slug => {
    const m = (rooms[slug] || {}).meta || {};
    return { slug, title: m.title || slug, owner: m.ownerUser || "?", banned: !!m.globalBanned };
  });
  drawAdmChannels($("admChSearchInput")?.value || "");
}

window.admToggleRoomBan = async (slug, banState) => {
  try { await update(ref(db, `rooms/${slug}/meta`), { globalBanned: banState }); renderAdmChannels(); }
  catch (e) { alert("İşlem hatası: " + e.message); }
};
window.admClearRoomMsgs = async (slug) => {
  if (!confirm(`#${slug} kanalındaki tüm mesajlar silinsin mi?`)) return;
  try { await remove(ref(db, `rooms/${slug}/messages`)); alert("Mesajlar temizlendi."); }
  catch (e) { alert("Silme hatası: " + e.message); }
};
window.admDeleteRoom = async (slug) => {
  if (!confirm(`#${slug} kanalı ve tüm mesajları kalıcı olarak silinsin mi?`)) return;
  try {
    const mSnap = await get(ref(db, `rooms/${slug}/meta`));
    const owner = mSnap.val()?.ownerUser;
    await remove(ref(db, `rooms/${slug}`));
    if (owner) await remove(ref(db, `users/${owner}/ownedRooms/${slug}`));
    renderAdmChannels(); renderAdmDiscover();
  } catch (e) { alert("Silme hatası: " + e.message); }
};

// ADMIN KULLANICILAR + ANLIK ARAMA
const drawAdmUsers = (filter = "") => {
  const box = $("admUsersList");
  if (!box) return;
  const q = filter.toLowerCase().trim();
  const filtered = cachedAdmUsers.filter(item =>
    !q || item.uname.includes(q) || (item.u.nick || "").toLowerCase().includes(q) || (item.u.contactEmail || "").toLowerCase().includes(q)
  );
  if (!filtered.length) {
    box.innerHTML = `<div class="empty">Eşleşen kullanıcı bulunamadı.</div>`;
    return;
  }
  box.innerHTML = filtered.map(({ uname, u }) => {
    const banned = !!u.globalBanned;
    const isMe = uname === SUPER_ADMIN_USERNAME;
    const createdStr = u.createdAt ? new Date(u.createdAt).toLocaleString("tr-TR") : "Bilinmiyor";
    const ownedList = u.ownedRooms ? Object.keys(u.ownedRooms).map(s => "#" + s).join(", ") : "Yok";
    const friendCnt = u.friends ? Object.keys(u.friends).length : 0;
    const curRoom = u.currentRoom ? `#${escapeHtml(u.currentRoom)}` : "Çevrimdışı";
    return `
      <div class="list-row" style="flex-direction:column; align-items:stretch; gap:8px;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:6px;">
          <div>
            <b>@${escapeHtml(uname)}</b>
            ${isMe ? `<span class="tag owner">Süper Admin</span>` : ""}
            ${banned ? `<span class="tag" style="color:#f87171;">BANLI</span>` : ""}
            ${u.dnd ? `<span class="tag">DND</span>` : ""}
          </div>
          ${isMe ? "" : `
            <div style="display:flex; gap:4px;">
              <button class="btn btn-sec btn-sm" onclick="admToggleUserBan('${escapeHtml(uname)}', ${!banned})">${banned ? "Ban Kaldır" : "Banla"}</button>
              <button class="btn btn-danger btn-sm" onclick="admDeleteUser('${escapeHtml(uname)}')">Sil</button>
            </div>
          `}
        </div>
        <div style="font-size:11px; color:var(--text-soft); line-height:1.55; display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:4px 12px;">
          <div><b>Nick:</b> ${escapeHtml(u.nick || uname)}</div>
          <div><b>E-posta:</b> ${escapeHtml(u.contactEmail || "Yok")}</div>
          <div><b>Durum / Oda:</b> ${curRoom}</div>
          <div><b>Kayıt:</b> ${escapeHtml(createdStr)}</div>
          <div><b>Sahip Olduğu Odalar:</b> ${escapeHtml(ownedList)}</div>
          <div><b>Arkadaş Sayısı:</b> ${friendCnt}</div>
          <div style="word-break:break-all;"><b>Cihaz ID:</b> ${escapeHtml(u.deviceId || "Yok")}</div>
          <div style="word-break:break-all;"><b>UID:</b> ${escapeHtml(u.uid || "Yok")}</div>
        </div>
      </div>
    `;
  }).join("");
};

async function renderAdmUsers() {
  const box = $("admUsersList");
  if (!box) return;
  if (!$("admUsrSearchInput")) {
    const inp = document.createElement("input");
    inp.id = "admUsrSearchInput";
    inp.type = "search";
    inp.placeholder = "Kullanıcı adı, nick veya e-posta ara...";
    inp.style.cssText = "width:100%;margin-bottom:8px;padding:7px 10px;border-radius:6px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-size:12px;";
    inp.oninput = (e) => drawAdmUsers(e.target.value);
    box.parentNode.insertBefore(inp, box);
  }
  const snap = await get(ref(db, "users"));
  if (!snap.exists()) { cachedAdmUsers = []; drawAdmUsers(); return; }
  const users = snap.val();
  cachedAdmUsers = Object.keys(users).map(uname => ({ uname, u: users[uname] || {} }));
  drawAdmUsers($("admUsrSearchInput")?.value || "");
}

window.admToggleUserBan = async (uname, banState) => {
  try { await update(ref(db, `users/${uname}`), { globalBanned: banState }); renderAdmUsers(); }
  catch (e) { alert("İşlem hatası: " + e.message); }
};
window.admDeleteUser = async (uname) => {
  if (!confirm(`@${uname} kullanıcısı kalıcı olarak silinsin mi?`)) return;
  try {
    const uSnap = await get(ref(db, `users/${uname}`));
    const cEmail = uSnap.val()?.contactEmail;
    if (cEmail) await remove(ref(db, `contactEmails/${emailToKey(cEmail)}`));
    await remove(ref(db, `users/${uname}`));
    await remove(ref(db, `usernames/${uname}`));
    renderAdmUsers();
  } catch (e) { alert("Silme hatası: " + e.message); }
};

// DM & ARKADAŞLAR (limitToLast(100) ile hızlı yükleme)
$("btnNavDM").onclick = async () => {
  showView("view-dm");
  const box = $("dmThreadsList"); box.innerHTML = "";
  const snap = await get(ref(db, `dm/${currentUsername}`));
  if (!snap.exists()) { box.innerHTML = `<div class="empty">Mesaj yok.</div>`; return; }
  Object.entries(snap.val()).forEach(([partner, thread]) => {
    const msgs = Object.values(thread.messages || {});
    const last = msgs[msgs.length - 1];
    const row = document.createElement("div"); row.className = "dm-thread";
    row.innerHTML = `<div><b>@${escapeHtml(partner)}</b><div style="font-size:11px;color:var(--muted);">${escapeHtml(last?.text || "")}</div></div><button class="btn btn-primary btn-sm">Aç</button>`;
    row.onclick = () => openDMChat(partner);
    box.appendChild(row);
  });
};
$("btnNewDM").onclick = () => { const uname = sanitizeUser(prompt("Mesaj atacağın kullanıcı adı:")); if (uname) openDMChat(uname); };
window.openDMChat = (partner) => {
  activeDMPartner = partner; $("dmChatTitle").textContent = "DM: @" + partner; $("dmChatModal").classList.add("open");
  const dmQ = query(ref(db, `dm/${currentUsername}/${partner}/messages`), limitToLast(100));
  onValue(dmQ, (snap) => {
    const box = $("dmMessagesBox"); box.innerHTML = "";
    Object.entries(snap.val() || {}).forEach(([k, m]) => {
      const d = document.createElement("div"); d.className = "dm-msg" + (m.from === currentUsername ? " mine" : "");
      const tick = m.from === currentUsername ? ` <span style="font-size:10px;color:${m.seen ? '#4fc3f7' : 'var(--muted)'};">${m.seen ? '✓✓' : '✓'}</span>` : "";
      d.innerHTML = `${escapeHtml(m.text)}${tick}`; box.appendChild(d);
      if (m.from === partner && !m.seen) {
        update(ref(db, `dm/${partner}/${currentUsername}/messages/${k}`), { seen: true });
        update(ref(db, `dm/${currentUsername}/${partner}/messages/${k}`), { seen: true });
      }
    });
    box.scrollTop = box.scrollHeight;
  });
};
$("dmSendForm").onsubmit = async (e) => {
  e.preventDefault(); const text = $("dmMsgInput").value.trim(); if (!text || !activeDMPartner) return;
  const obj = { from: currentUsername, text, ts: serverTimestamp(), seen: false };
  await push(ref(db, `dm/${currentUsername}/${activeDMPartner}/messages`), obj);
  await push(ref(db, `dm/${activeDMPartner}/${currentUsername}/messages`), obj);
  $("dmMsgInput").value = "";
};

$("btnNavFriends").onclick = async () => {
  showView("view-friends");
  const list = $("friendsList"); list.innerHTML = "";
  const snap = await get(ref(db, `users/${currentUsername}/friends`));
  if (!snap.exists()) { list.innerHTML = `<div class="empty">Henüz arkadaş eklemedin.</div>`; return; }
  for (const f of Object.keys(snap.val())) {
    const fu = (await get(ref(db, `users/${f}`))).val() || {};
    const row = document.createElement("div"); row.className = "list-row";
    row.innerHTML = `<span><b>@${escapeHtml(f)}</b> ${fu.currentRoom ? `<span class="tag live">#${escapeHtml(fu.currentRoom)}</span>` : '<span class="tag">Çevrimdışı</span>'}</span><div style="display:flex;gap:4px;">${fu.currentRoom ? `<button class="btn btn-primary btn-sm" onclick="enterRoom('${escapeHtml(fu.currentRoom)}')">Git</button>` : ''}<button class="btn btn-sec btn-sm" onclick="openDMChat('${escapeHtml(f)}')">DM</button></div>`;
    list.appendChild(row);
  }
};
$("btnAddFriend").onclick = async () => {
  const f = sanitizeUser($("friendAddUser").value); if (!f) return;
  await set(ref(db, `users/${currentUsername}/friends/${f}`), true);
  $("friendAddUser").value = ""; $("btnNavFriends").click();
};

// PROFİL
$("btnNavProfile").onclick = () => {
  $("profUsernameShow").textContent = currentUsername;
  $("profNick").value = userProfile.nick || currentUsername;
  $("profColor").value = userProfile.color || "#ff7043";
  $("profAvatar").value = userProfile.avatar || "";
  $("profBubbleStyle").value = userProfile.bubbleStyle || "default";
  $("profBubbleBorder").value = userProfile.bubbleBorder || "#2f2f38";
  $("profDND").checked = !!userProfile.dnd;
  $("profAvatarPreview").innerHTML = renderAvatarHtml(userProfile.nick, userProfile.color, userProfile.avatar, 42);
  showView("view-profile");
};
$("btnSaveProfile").onclick = async () => {
  const p = {
    nick: $("profNick").value.trim().slice(0, 20) || currentUsername,
    color: $("profColor").value, avatar: $("profAvatar").value.trim(),
    bubbleStyle: $("profBubbleStyle").value, bubbleBorder: $("profBubbleBorder").value, dnd: $("profDND").checked
  };
  Object.assign(userProfile, p);
  await update(ref(db, `users/${currentUsername}`), p);
  $("profMsg").textContent = "Kaydedildi!";
};

// KANAL OLUŞTURMA & YÖNETİM
$("btnOpenCreateChannel").onclick = () => $("createModal").classList.add("open");
if ($("btnCreateFirstChannel")) $("btnCreateFirstChannel").onclick = () => $("createModal").classList.add("open");
$("btnJoinBySlug").onclick = () => $("joinModal").classList.add("open");
$("btnConfirmCreate").onclick = async () => {
  const slug = sanitizeSlug($("newRoomSlug").value);
  const title = $("newRoomTitle").value.trim() || slug;
  if (slug.length < 2) { $("createErr").textContent = "En az 2 karakter gir."; return; }
  if ((await get(ref(db, `rooms/${slug}/meta`))).exists()) { $("createErr").textContent = "Bu ad alınmış."; return; }
  await set(ref(db, `rooms/${slug}/meta`), {
    title, ticker: "", password: $("newRoomPass").value.trim(), ownerUser: currentUsername,
    allowGuest: false, rookieGuard: true, blockLinks: false, openTime: "", closeTime: "",
    badWords: "", templates: "", faq: "", globalBanned: false, createdAt: serverTimestamp()
  });
  await set(ref(db, `users/${currentUsername}/ownedRooms/${slug}`), true);
  closeModal("createModal"); goDashboard();
};
$("btnConfirmJoin").onclick = () => { const s = sanitizeSlug($("joinSlug").value); if (s) { closeModal("joinModal"); enterRoom(s); } };

window.openManage = async (slug) => {
  const meta = (await get(ref(db, `rooms/${slug}/meta`))).val();
  if (!meta || (meta.ownerUser !== currentUsername && !isSuperAdmin())) { alert("Yetkin yok."); return; }
  managingRoom = slug;
  $("mngRoomTitle").textContent = "#" + slug;
  $("mngTitle").value = meta.title || slug;
  $("mngPassword").value = meta.password || "";
  $("mngTicker").value = meta.ticker || "";
  $("mngAllowGuest").checked = !!meta.allowGuest;
  $("mngRookieGuard").checked = !!meta.rookieGuard;
  $("mngBlockLinks").checked = !!meta.blockLinks;
  $("mngOpenTime").value = meta.openTime || "";
  $("mngCloseTime").value = meta.closeTime || "";
  $("mngBadWords").value = meta.badWords || "";
  $("mngTemplates").value = meta.templates || "";
  $("mngFaq").value = meta.faq || "";
  $("btnManageEnterChat").onclick = () => enterRoom(slug);

  const rList = $("mngRankList"); rList.innerHTML = "";
  Object.entries((await get(ref(db, `rooms/${slug}/ranks`))).val() || {}).forEach(([u, rk]) => {
    const row = document.createElement("div"); row.className = "list-row";
    row.innerHTML = `<span><b>@${escapeHtml(u)}</b> <span class="msg-rank" style="background:${escapeHtml(rk.color)}">${escapeHtml(rk.label)}</span></span><button class="btn btn-sec btn-sm">Sil</button>`;
    row.querySelector("button").onclick = async () => { await remove(ref(db, `rooms/${slug}/ranks/${u}`)); openManage(slug); };
    rList.appendChild(row);
  });

  const mList = $("mngModList"); mList.innerHTML = "";
  Object.keys((await get(ref(db, `rooms/${slug}/mods`))).val() || {}).forEach(u => {
    const row = document.createElement("div"); row.className = "list-row";
    row.innerHTML = `<span>@${escapeHtml(u)}</span><button class="btn btn-sec btn-sm">Çıkar</button>`;
    row.querySelector("button").onclick = async () => { await remove(ref(db, `rooms/${slug}/mods/${u}`)); logAudit(slug, `@${u} modluktan çıkarıldı`); openManage(slug); };
    mList.appendChild(row);
  });

  const aList = $("mngAuditList"); aList.innerHTML = "";
  const audits = Object.values((await get(ref(db, `rooms/${slug}/audit`))).val() || {}).reverse().slice(0, 30);
  if (!audits.length) aList.innerHTML = `<span style="font-size:11px;color:var(--muted);">Henüz işlem kaydı yok.</span>`;
  audits.forEach(a => {
    const row = document.createElement("div"); row.className = "list-row";
    row.innerHTML = `<span><b>@${escapeHtml(a.by)}:</b> ${escapeHtml(a.action)}</span><span style="color:var(--muted);font-size:10px;">${new Date(a.ts || 0).toLocaleTimeString("tr-TR")}</span>`;
    aList.appendChild(row);
  });

  const bList = $("mngBanList"); bList.innerHTML = "";
  Object.entries((await get(ref(db, `rooms/${slug}/bans`))).val() || {}).forEach(([u, dev]) => {
    const row = document.createElement("div"); row.className = "list-row";
    row.innerHTML = `<span>@${escapeHtml(u)}</span><button class="btn btn-sec btn-sm">Banı Kaldır</button>`;
    row.querySelector("button").onclick = async () => {
      await remove(ref(db, `rooms/${slug}/bans/${u}`));
      if (typeof dev === "string") await remove(ref(db, `rooms/${slug}/bannedDevices/${dev}`));
      openManage(slug);
    };
    bList.appendChild(row);
  });
  showView("view-manage");
};

$("btnAddRank").onclick = async () => {
  const u = sanitizeUser($("rankUser").value), l = $("rankLabel").value.trim(); if (!u || !l) return;
  await set(ref(db, `rooms/${managingRoom}/ranks/${u}`), { label: l, color: $("rankColor").value });
  logAudit(managingRoom, `@${u} kullanıcısına "${l}" rütbesi verildi`);
  $("rankUser").value = ""; $("rankLabel").value = ""; openManage(managingRoom);
};
$("btnAddMod").onclick = async () => {
  const u = sanitizeUser($("mngNewModUser").value); if (!u) return;
  await set(ref(db, `rooms/${managingRoom}/mods/${u}`), true);
  logAudit(managingRoom, `@${u} moderatör yapıldı`);
  $("mngNewModUser").value = ""; openManage(managingRoom);
};
$("btnSaveChannel").onclick = async () => {
  await update(ref(db, `rooms/${managingRoom}/meta`), {
    title: $("mngTitle").value.trim() || managingRoom, password: $("mngPassword").value.trim(),
    ticker: $("mngTicker").value.trim(), allowGuest: $("mngAllowGuest").checked,
    rookieGuard: $("mngRookieGuard").checked, blockLinks: $("mngBlockLinks").checked,
    openTime: $("mngOpenTime").value, closeTime: $("mngCloseTime").value,
    badWords: $("mngBadWords").value.trim(), templates: $("mngTemplates").value.trim(), faq: $("mngFaq").value.trim()
  });
  $("mngMsg").textContent = "Ayarlar kaydedildi!";
};
$("btnExportTxt").onclick = async () => {
  const s = await get(ref(db, `rooms/${managingRoom}/messages`));
  const lines = Object.values(s.val() || {}).map(m => `[${new Date(m.ts || 0).toLocaleString("tr-TR")}] @${m.username}: ${m.text}`);
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain" }));
  a.download = `${managingRoom}.txt`; a.click();
};
$("btnClearMsgs").onclick = async () => { if (confirm("Tüm mesajlar silinsin mi?")) { await remove(ref(db, `rooms/${managingRoom}/messages`)); logAudit(managingRoom, "Tüm mesajları temizledi"); } };
$("btnDeleteChannel").onclick = async () => { if (confirm("Kanal silinsin mi?")) { await remove(ref(db, `rooms/${managingRoom}`)); await remove(ref(db, `users/${currentUsername}/ownedRooms/${managingRoom}`)); goDashboard(); } };

// SOHBET ODASI
function cleanupRoomListeners() {
  activeListeners.forEach(r => off(r)); activeListeners = [];
  if (currentRoom && currentUsername) {
    remove(ref(db, `rooms/${currentRoom}/online/${currentUsername}`));
    remove(ref(db, `rooms/${currentRoom}/typing/${currentUsername}`));
    if (!isGuest) update(ref(db, `users/${currentUsername}`), { currentRoom: null });
  }
  const pb = $("pinned-msg-bar"); if (pb) pb.style.display = "none";
  const tb = $("typing-indicator-bar"); if (tb) tb.style.display = "none";
  $("messages").innerHTML = "";
  initialMsgLoaded = false;
  lastMsgCount = 0;
}
window.leaveRoom = () => { history.replaceState(null, "", window.location.pathname); goDashboard(); };

const isRoomOpenBySchedule = (meta) => {
  if (!meta.openTime || !meta.closeTime) return true;
  const now = new Date();
  const cur = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  if (meta.openTime <= meta.closeTime) return cur >= meta.openTime && cur <= meta.closeTime;
  return cur >= meta.openTime || cur <= meta.closeTime;
};

window.enterRoom = async (slug) => {
  slug = sanitizeSlug(slug); if (!slug) return;
  const meta = (await get(ref(db, `rooms/${slug}/meta`))).val();
  if (!meta) { alert(`#${slug} bulunamadı.`); return; }
  if (meta.globalBanned && !isSuperAdmin()) { alert("Bu kanal genel yönetici tarafından yasaklanmıştır."); return; }

  const isOwner = meta.ownerUser === currentUsername || isSuperAdmin();
  const isMod = isOwner || (await get(ref(db, `rooms/${slug}/mods/${currentUsername}`))).exists();

  const userBanned = (await get(ref(db, `rooms/${slug}/bans/${currentUsername}`))).exists();
  const devBanned = (await get(ref(db, `rooms/${slug}/bannedDevices/${MY_DEVICE_ID}`))).exists();
  if ((userBanned || devBanned) && !isOwner) { alert("Bu kanaldan banlandınız (Cihaz/Kullanıcı koruması)."); return; }
  if (meta.password && !isMod && prompt(`#${slug} şifreli:`) !== meta.password) { alert("Hatalı şifre."); return; }

  if (!openTabs.includes(slug)) openTabs.push(slug);
  cleanupRoomListeners();
  currentRoom = slug; currentRoomMeta = meta; currentIsOwner = isOwner; currentIsMod = isMod;
  sessionStorage.setItem("joinTime_" + slug, Date.now());
  if (!isGuest) {
    set(ref(db, `users/${currentUsername}/visitedRooms/${slug}`), serverTimestamp());
    update(ref(db, `users/${currentUsername}`), { currentRoom: slug });
  }
  showView("view-chat");

  $("chatRoomTitle").textContent = `${meta.title} (#${slug})`;
  $("chatTicker").classList.toggle("show", !!meta.ticker);
  $("chatTickerText").textContent = meta.ticker || "";
  $("btnChatManage").style.display = isOwner ? "inline-flex" : "none";
  $("btnChatManage").onclick = () => openManage(slug);
  document.body.classList.toggle("can-mod", isMod);
  document.body.classList.toggle("is-owner", isOwner);

  currentRoomRanks = (await get(ref(db, `rooms/${slug}/ranks`))).val() || {};

  // Sabitlenmiş mesaj (Pin) dinleyicisi
  const pinRef = ref(db, `rooms/${slug}/pinned`);
  activeListeners.push(pinRef);
  onValue(pinRef, (snap) => {
    const bar = ensurePinnedBar();
    if (!bar) return;
    if (!snap.exists()) { bar.style.display = "none"; return; }
    const p = snap.val();
    bar.style.display = "flex";
    bar.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">📌 <b>@${escapeHtml(p.user)}:</b> ${escapeHtml(p.text)}</span>` +
      (currentIsMod ? `<button type="button" class="btn btn-sec btn-sm" id="btnUnpinMsg" style="padding:1px 6px;font-size:10px;">✕</button>` : "");
    if (currentIsMod && $("btnUnpinMsg")) {
      $("btnUnpinMsg").onclick = () => remove(ref(db, `rooms/${slug}/pinned`));
    }
  });

  // Yazıyor... göstergesi dinleyicisi
  const typRef = ref(db, `rooms/${slug}/typing`);
  activeListeners.push(typRef);
  onValue(typRef, (snap) => {
    const bar = ensureTypingBar();
    if (!bar) return;
    const now = Date.now();
    const who = Object.entries(snap.val() || {})
      .filter(([u, ts]) => u !== currentUsername && typeof ts === "number" && now - ts < 5000)
      .map(([u]) => "@" + u);
    if (!who.length) { bar.style.display = "none"; }
    else {
      bar.style.display = "block";
      bar.textContent = who.join(", ") + " yazıyor...";
    }
  });

  const myP = ref(db, `rooms/${slug}/online/${currentUsername}`);
  const oRef = ref(db, `rooms/${slug}/online`);
  onDisconnect(myP).remove();
  set(myP, { nick: userProfile.nick, color: userProfile.color, hasSpoken: false, ts: serverTimestamp() });
  activeListeners.push(oRef);
  onValue(oRef, (snap) => {
    const entries = Object.entries(snap.val() || {});
    $("onlineCount").textContent = entries.length;
    const activeCnt = entries.filter(([, u]) => u.hasSpoken).length;
    $("lurkerStats").textContent = `${activeCnt} aktif • ${entries.length - activeCnt} sessiz izleyici`;

    const uList = $("users-list"); uList.innerHTML = "";
    entries.forEach(([uname, u]) => {
      const rk = currentRoomRanks[uname];
      const rkHtml = rk ? `<span class="msg-rank" style="background:${escapeHtml(rk.color)}">${escapeHtml(rk.label)}</span>` : "";
      const div = document.createElement("div"); div.className = "user-item";
      div.innerHTML = `<div class="user-top"><span><span class="dot ${u.hasSpoken ? '' : 'lurk'}"></span> <b style="color:${escapeHtml(u.color)}">@${escapeHtml(uname)}</b>${rkHtml}</span></div>` +
        (isMod && uname !== currentUsername ? `<div class="user-mod-btns"><button class="btn btn-sec btn-sm m5" style="padding:1px 4px;font-size:9px;">5dk Mute</button><button class="btn btn-danger btn-sm banb" style="padding:1px 4px;font-size:9px;">Ban</button></div>` : "");
      div.querySelector(".user-top").onclick = () => { if (uname !== currentUsername) startPM(uname); };
      if (isMod && uname !== currentUsername) {
        div.querySelector(".m5").onclick = () => { set(ref(db, `rooms/${slug}/mutes/${uname}`), Date.now() + 5 * 60000); logAudit(slug, `@${uname} 5 dk mute`); };
        div.querySelector(".banb").onclick = async () => {
          if (confirm(`@${uname} banlansın mı?`)) {
            const uData = (await get(ref(db, `users/${uname}`))).val();
            const dev = uData?.deviceId || "unknown";
            await set(ref(db, `rooms/${slug}/bans/${uname}`), dev);
            if (uData?.deviceId) await set(ref(db, `rooms/${slug}/bannedDevices/${dev}`), true);
            await remove(ref(db, `rooms/${slug}/online/${uname}`));
            logAudit(slug, `@${uname} banlandı`);
          }
        };
      }
      uList.appendChild(div);
    });
  });

  const msgQ = query(ref(db, `rooms/${slug}/messages`), limitToLast(100));
  activeListeners.push(msgQ);
  onValue(msgQ, (snap) => {
    const arr = Object.entries(snap.val() || {});
    if (initialMsgLoaded && arr.length > lastMsgCount) {
      const last = arr[arr.length - 1]?.[1];
      if (last && last.username !== currentUsername) {
        const isMention = (last.text || "").toLowerCase().includes("@" + currentUsername.toLowerCase());
        playBeep(isMention);
      }
    }
    initialMsgLoaded = true;
    lastMsgCount = arr.length;
    cachedMessages = arr;
    renderMessages();
  });
};

const renderMessages = () => {
  const box = $("messages"); box.innerHTML = "";
  const now = Date.now(); let lastMin = 0;
  cachedMessages.forEach(([key, m]) => {
    if (!m) return;
    if (m.toUser && m.toUser !== currentUsername && m.username !== currentUsername && !currentIsOwner) return;
    if (searchTerm && !`${m.username} ${m.text}`.toLowerCase().includes(searchTerm)) return;
    if (m.ts && now - m.ts < 60000) lastMin++;

    const isMine = m.username === currentUsername;
    const isMentioned = !isMine && (m.text || "").toLowerCase().includes("@" + currentUsername.toLowerCase());
    const rk = currentRoomRanks[m.username];
    const rkHtml = rk ? `<span class="msg-rank" style="background:${escapeHtml(rk.color)}">${escapeHtml(rk.label)}</span>` : "";
    const div = document.createElement("div");
    div.className = "msg" + (isMine ? " mine" : "") + (m.toUser ? " pm" : "") + (m.bubbleStyle === "grad" ? " bubble-grad" : "");
    if (isMentioned) div.style.background = "rgba(255, 152, 0, 0.12)";
    if (m.bubbleBorder) div.style.borderColor = m.bubbleBorder;

    div.innerHTML = `
      ${renderAvatarHtml(m.nick, m.color, m.avatar, 28)}
      <div class="msg-body">
        <div class="msg-head">
          <div><span class="msg-user" style="color:${escapeHtml(m.color)}">${escapeHtml(m.nick)} <small style="opacity:.6;">@${escapeHtml(m.username)}</small></span>${rkHtml}<span class="msg-time">${m.ts ? new Date(m.ts).toLocaleTimeString("tr-TR", { hour:"2-digit", minute:"2-digit" }) : ""}</span></div>
          <div class="msg-actions">
            <button class="act-btn reply-btn" title="Yanıtla">↩️</button>
            <button class="act-btn edit-btn" title="Düzenle">✏️</button>
            <button class="act-btn pin-btn" title="Sabitle">📌</button>
            <button class="act-btn del-btn" title="Sil" style="color:var(--danger);">🗑️</button>
          </div>
        </div>
        ${m.replyTo ? `<div class="reply-quote"><b>@${escapeHtml(m.replyTo.user)}:</b> ${escapeHtml(m.replyTo.text)}</div>` : ""}
        <div>${formatMessageText(m.text)}${m.edited ? ' <small style="color:var(--muted);">(düzenlendi)</small>' : ''}</div>
      </div>`;

    div.querySelector(".msg-user").onclick = () => { if (!isMine) startPM(m.username); };
    div.querySelector(".reply-btn").onclick = () => { replyTarget = { user: m.username, text: m.text.slice(0, 60) }; $("reply-label").textContent = `Yanıt: @${m.username}`; $("reply-banner").style.display = "flex"; };
    div.querySelector(".edit-btn").onclick = () => {
      if (!isMine && !currentIsMod) { alert("Sadece kendi mesajınızı düzenleyebilirsiniz."); return; }
      editingKey = key; $("msgInput").value = m.text; $("msgInput").focus();
    };
    div.querySelector(".pin-btn").onclick = async () => {
      if (!currentIsMod) { alert("Mesaj sabitlemek için moderatör veya oda sahibi olmalısınız."); return; }
      await set(ref(db, `rooms/${currentRoom}/pinned`), { user: m.username, text: m.text.slice(0, 140), by: currentUsername, ts: serverTimestamp() });
      logAudit(currentRoom, `@${m.username} adlı kişinin mesajını sabitledi`);
    };
    div.querySelector(".del-btn").onclick = async () => {
      if (!currentIsMod) return;
      lastDeletedMsg = { key, data: m };
      await remove(ref(db, `rooms/${currentRoom}/messages/${key}`));
      logAudit(currentRoom, `@${m.username} adlı kişinin mesajını sildi`);
      $("undo-bar").classList.add("show");
      clearTimeout(undoTimer);
      undoTimer = setTimeout(() => $("undo-bar").classList.remove("show"), 5000);
    };
    box.appendChild(div);
  });
  $("chatStats").textContent = lastMin >= 10 ? `🔥 ${lastMin}/dk` : `❄️ ${lastMin}/dk`;
  box.scrollTop = box.scrollHeight;
};

$("btnUndoDelete").onclick = async () => {
  if (!lastDeletedMsg || !currentRoom) return;
  await set(ref(db, `rooms/${currentRoom}/messages/${lastDeletedMsg.key}`), lastDeletedMsg.data);
  logAudit(currentRoom, `Sildiği mesajı geri aldı`);
  lastDeletedMsg = null; $("undo-bar").classList.remove("show");
};

$("btnSearchToggle").onclick = () => $("search-bar").classList.toggle("open");
$("searchInput").oninput = (e) => { searchTerm = e.target.value.toLowerCase(); renderMessages(); };
$("btnSearchClear").onclick = () => { $("searchInput").value = ""; searchTerm = ""; renderMessages(); $("search-bar").classList.remove("open"); };
function startPM(u) { pmTarget = u; $("pm-label").textContent = `Özel: @${u}`; $("pm-banner").style.display = "flex"; $("msgInput").focus(); }
$("pm-cancel").onclick = () => { pmTarget = null; $("pm-banner").style.display = "none"; };
$("reply-cancel").onclick = () => { replyTarget = null; $("reply-banner").style.display = "none"; };

// Yazıyor... bildirimi gönderme
if ($("msgInput")) {
  $("msgInput").addEventListener("input", () => {
    if (!currentRoom || !currentUser) return;
    set(ref(db, `rooms/${currentRoom}/typing/${currentUsername}`), Date.now());
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      if (currentRoom) remove(ref(db, `rooms/${currentRoom}/typing/${currentUsername}`));
    }, 3000);
  });
}

$("composer").onsubmit = async (e) => {
  e.preventDefault(); if (!currentRoom || !currentUser) return;
  const text = $("msgInput").value.trim(); if (!text) return;

  if (!currentIsMod && !isRoomOpenBySchedule(currentRoomMeta)) {
    alert(`Bu oda şu an kilitli. Açık saatler: ${currentRoomMeta.openTime} - ${currentRoomMeta.closeTime}`); return;
  }
  if (!currentIsMod) {
    const mSnap = await get(ref(db, `rooms/${currentRoom}/mutes/${currentUsername}`));
    if (mSnap.exists() && mSnap.val() > Date.now()) { alert(`Susturuldunuz!`); return; }
  }
  // Kötü kelime filtresi (badWords)
  if (!currentIsMod && currentRoomMeta.badWords) {
    const bannedList = currentRoomMeta.badWords.split(",").map(w => w.trim().toLowerCase()).filter(Boolean);
    const lowerText = text.toLowerCase();
    const hit = bannedList.find(w => lowerText.includes(w));
    if (hit) { alert("Mesajınız kanalda yasaklı bir kelime içeriyor."); return; }
  }
  // Link engeli (blockLinks)
  if (!currentIsMod && currentRoomMeta.blockLinks && /(https?:\/\/|www\.)/i.test(text)) {
    alert("Bu kanalda link paylaşımı kapalıdır."); return;
  }
  const joinTime = Number(sessionStorage.getItem("joinTime_" + currentRoom) || Date.now());
  if (!currentIsMod && currentRoomMeta.rookieGuard && (Date.now() - joinTime < 5 * 60000) && /(https?:\/\/|www\.)/i.test(text)) {
    alert("Çaylak Koruması: İlk 5 dakika link/görsel paylaşamazsın."); return;
  }
  if (!currentIsMod && (text.toLowerCase() === lastMsgText.toLowerCase() || /(.)\1{7,}/.test(text))) {
    alert("Spam/tekrar engeli."); return;
  }
  if (!currentIsMod) {
    const now = Date.now();
    msgTimestamps = msgTimestamps.filter(t => now - t < 3000);
    msgTimestamps.push(now);
    if (msgTimestamps.length >= 4) {
      floodStrikes++;
      const muteSec = floodStrikes === 1 ? 30 : 300;
      await set(ref(db, `rooms/${currentRoom}/mutes/${currentUsername}`), now + muteSec * 1000);
      logAudit(currentRoom, `Anti-Flood: @${currentUsername} ${muteSec} sn susturuldu`);
      alert(`Çok hızlı yazıyorsun! ${muteSec} sn susturuldun.`); return;
    }
  }
  if (editingKey) {
    await update(ref(db, `rooms/${currentRoom}/messages/${editingKey}`), { text, edited: true });
    editingKey = null; $("msgInput").value = ""; return;
  }

  await push(ref(db, `rooms/${currentRoom}/messages`), {
    username: currentUsername, nick: userProfile.nick, color: userProfile.color,
    avatar: userProfile.avatar || "", bubbleStyle: userProfile.bubbleStyle || "default",
    bubbleBorder: userProfile.bubbleBorder || "#2f2f38", text: text.slice(0, 300),
    replyTo: replyTarget, toUser: pmTarget || null, ts: serverTimestamp()
  });
  remove(ref(db, `rooms/${currentRoom}/typing/${currentUsername}`));
  update(ref(db, `rooms/${currentRoom}/online/${currentUsername}`), { hasSpoken: true });
  lastMsgText = text;
  $("msgInput").value = ""; replyTarget = null; $("reply-banner").style.display = "none";
};

$("btnSound").textContent = soundOn ? "🔊" : "🔇";
$("btnSound").onclick = () => { soundOn = !soundOn; localStorage.setItem("ch_sound", soundOn ? "1" : "0"); $("btnSound").textContent = soundOn ? "🔊" : "🔇"; };
$("btnUsers").onclick = () => $("users-panel").classList.toggle("open");
