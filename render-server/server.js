/**
 * ZAXIRA VARIANT — alohida Node.js server (Render, Railway, VPS uchun).
 *
 * Vercel ishlatsangiz bu papka KERAK EMAS — /api/send-telegram.js yetarli.
 * Bu fayl faqat alohida server kerak bo'lib qolgan holat uchun.
 *
 * Ishga tushirish:
 *   cd render-server
 *   npm install
 *   npm start
 *
 * Environment Variables:
 *   TELEGRAM_BOT_TOKEN   — BotFather tokeni
 *   TELEGRAM_CHAT_ID     — sizning chat ID
 *   ALLOWED_ORIGIN       — sayt manzili, masalan: https://ziyodbek.vercel.app
 *   PORT                 — Render buni avtomatik beradi
 */

const express = require("express");

const app = express();

app.use(express.json({ limit: "100kb" }));

// Ishonch bilan IP olish uchun (Render proxy orqasida ishlaydi)
app.set("trust proxy", 1);

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
// Faqat o'z saytingizdan so'rov qabul qilish uchun. Bo'sh qolsa — hammasiga ruxsat.
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";

// --- CORS ---
// Sayt Vercelda, server Renderda bo'lgani uchun bu SHART.
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Vary", "Origin");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Oddiy rate-limit (IP bo'yicha)
const rateLimitMap = new Map();
const WINDOW_MS = 60 * 1000;
const MAX_HITS = 3;

function isRateLimited(ip) {
  const now = Date.now();
  const hits = (rateLimitMap.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (rateLimitMap.size > 500) rateLimitMap.clear();
  if (hits.length >= MAX_HITS) return true;
  hits.push(now);
  rateLimitMap.set(ip, hits);
  return false;
}

// Render "health check" uchun
app.get("/", (_req, res) => {
  res.json({ ok: true, service: "portfolio-telegram-api" });
});

app.post("/api/send-telegram", async (req, res) => {
  if (!BOT_TOKEN || !CHAT_ID) {
    console.error("TELEGRAM_BOT_TOKEN yoki TELEGRAM_CHAT_ID sozlanmagan.");
    return res.status(500).json({ ok: false, error: "Server sozlanmagan." });
  }

  const body = req.body || {};
  const name = (body.name || "").toString().trim();
  const email = (body.email || "").toString().trim();
  const message = (body.message || "").toString().trim();
  const honeypot = (body.website || "").toString().trim();

  // Bot tuzog'i — odam bu maydonni ko'rmaydi
  if (honeypot) return res.status(200).json({ ok: true });

  if (!name || !email || !message) {
    return res.status(400).json({ ok: false, error: "Barcha maydonlarni to'ldiring." });
  }
  if (name.length > 100) {
    return res.status(400).json({ ok: false, error: "Ism juda uzun." });
  }
  if (!isValidEmail(email) || email.length > 150) {
    return res.status(400).json({ ok: false, error: "Email manzili noto'g'ri." });
  }
  if (message.length > 3000) {
    return res.status(400).json({ ok: false, error: "Xabar juda uzun (maks. 3000 belgi)." });
  }

  if (isRateLimited(req.ip)) {
    return res
      .status(429)
      .json({ ok: false, error: "Juda ko'p urinish. Birozdan keyin urinib ko'ring." });
  }

  const sentAt = new Date().toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent" });
  const text =
    `🔔 <b>Portfoliodan yangi xabar</b>\n\n` +
    `👤 <b>Ism:</b> ${escapeHtml(name)}\n` +
    `📧 <b>Email:</b> ${escapeHtml(email)}\n` +
    `🕒 <b>Vaqt:</b> ${escapeHtml(sentAt)}\n\n` +
    `💬 <b>Xabar:</b>\n${escapeHtml(message)}`;

  try {
    // Node 18+ da fetch global mavjud
    const tg = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });

    const data = await tg.json();
    if (!tg.ok || !data.ok) {
      console.error("Telegram API xatosi:", data && data.description);
      return res.status(502).json({ ok: false, error: "Xabar yuborilmadi." });
    }

    res.json({ ok: true });
  } catch (err) {
    console.error("Telegramga ulanishda xato:", err && err.message);
    res.status(500).json({ ok: false, error: "Server xatosi." });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server ishga tushdi: port ${PORT}`);
});
