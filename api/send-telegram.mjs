function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Juda oddiy email tekshiruvi (to'liq RFC emas — faqat aniq xatolarni ushlaydi)
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 3; 

function isRateLimited(ip) {
  const now = Date.now();
  const hits = (rateLimitMap.get(ip) || []).filter(
    (t) => now - t < RATE_LIMIT_WINDOW_MS
  );

  // Xotira cheksiz o'smasligi uchun eski yozuvlarni tozalab turamiz
  if (rateLimitMap.size > 500) rateLimitMap.clear();

  if (hits.length >= RATE_LIMIT_MAX) return true;
  hits.push(now);
  rateLimitMap.set(ip, hits);
  return false;
}

export default async function handler(req, res) {
  // 1) Faqat POST
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Faqat POST so'rovi qabul qilinadi." });
  }

  // 2) Env sozlamalari borligini tekshirish
  const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  const CHAT_ID = process.env.TELEGRAM_CHAT_ID;

  if (!BOT_TOKEN || !CHAT_ID) {
    // Diqqat: token qiymatini konsolga chiqarmaymiz, faqat yo'qligini aytamiz
    console.error("TELEGRAM_BOT_TOKEN yoki TELEGRAM_CHAT_ID sozlanmagan.");
    return res.status(500).json({
      ok: false,
      error: "Server sozlanmagan. Iltimos keyinroq urinib ko'ring.",
    });
  }

  // 3) Body'ni o'qish (Vercel JSON'ni avtomatik parse qiladi, lekin string kelsa ham ishlaydi)
  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, error: "Ma'lumot formati noto'g'ri." });
    }
  }
  body = body || {};

  const name = (body.name || "").toString().trim();
  const email = (body.email || "").toString().trim();
  const message = (body.message || "").toString().trim();
  const honeypot = (body.website || "").toString().trim(); // bot tuzog'i

  // 4) Honeypot — odam bu maydonni ko'rmaydi, bot esa to'ldiradi.
  //    Botga "muvaffaqiyatli" deb javob qaytaramiz (u qayta urinmasin).
  if (honeypot) {
    return res.status(200).json({ ok: true });
  }

  // 5) Validatsiya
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

  // 6) Rate limit
  const ip =
    (req.headers["x-forwarded-for"] || "").toString().split(",")[0].trim() ||
    "unknown";
  if (isRateLimited(ip)) {
    return res.status(429).json({
      ok: false,
      error: "Juda ko'p urinish. Bir daqiqadan keyin qayta urinib ko'ring.",
    });
  }

  // 7) Telegram uchun xabar matni
  const sentAt = new Date().toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent" });
  const text =
    `🔔 <b>Portfoliodan yangi xabar</b>\n\n` +
    `👤 <b>Ism:</b> ${escapeHtml(name)}\n` +
    `📧 <b>Email:</b> ${escapeHtml(email)}\n` +
    `🕒 <b>Vaqt:</b> ${escapeHtml(sentAt)}\n\n` +
    `💬 <b>Xabar:</b>\n${escapeHtml(message)}`;

  // 8) Telegramga yuborish
  try {
    const tgResponse = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: CHAT_ID,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      }
    );

    const data = await tgResponse.json();

    if (!tgResponse.ok || !data.ok) {
      // Telegram xatosini serverda log qilamiz, foydalanuvchiga umumiy xabar beramiz
      console.error("Telegram API xatosi:", data && data.description);
      return res.status(502).json({
        ok: false,
        error: "Xabar yuborilmadi. Iltimos keyinroq urinib ko'ring.",
      });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Telegramga ulanishda xato:", err && err.message);
    return res.status(500).json({
      ok: false,
      error: "Server xatosi. Iltimos keyinroq urinib ko'ring.",
    });
  }
}
