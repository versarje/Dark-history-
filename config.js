import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

export const firebaseConfig = {
  apiKey: "AIzaSyA8ZzYli2-PknNs7K93DSAGfqCocBxtfQQ",
  authDomain: "chatango-45df4.firebaseapp.com",
  databaseURL: "https://chatango-45df4-default-rtdb.firebaseio.com",
  projectId: "chatango-45df4",
  storageBucket: "chatango-45df4.firebasestorage.app",
  messagingSenderId: "1009850990929",
  appId: "11:1009850990929:web:0e0218a673657febb71370"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);

export const $ = (id) => document.getElementById(id);
export const sanitizeUser = (s) => (s || "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20);
export const sanitizeSlug = (s) => (s || "").toLowerCase().replace(/[^a-z0-9-_]/g, "").slice(0, 24);
export const escapeHtml = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
export const userToEmail = (uname) => `${uname}@minichatango.app`;

export const getDeviceId = () => {
  let did = localStorage.getItem("mc_device_id");
  if (!did) {
    const raw = [navigator.userAgent, screen.width, screen.height, Intl.DateTimeFormat().resolvedOptions().timeZone].join("|");
    let h = 0; for (let i = 0; i < raw.length; i++) h = ((h << 5) - h) + raw.charCodeAt(i) | 0;
    did = "dev_" + Math.abs(h).toString(36) + "_" + Math.random().toString(36).slice(2, 7);
    localStorage.setItem("mc_device_id", did);
  }
  return did;
};
export const MY_DEVICE_ID = getDeviceId();
