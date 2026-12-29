// 2-BOT: saytdagi buyurtmalar shu botga keladi
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const store = require("./storage");

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "public", "data.js"), "utf8"), sandbox);
const baseProducts = sandbox.window.RED_ROSE_DATA.products;

const fmt = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} so'm`;
const text = (v, max) => String(v ?? "").trim().slice(0, max);

// Mahsulot rasmini diskdan (bot yuklaganlari GitHub'dan ham) o'qiydi
async function readImage(src) {
  const file = src.startsWith("uploads/")
    ? await store.restore(path.basename(src))
    : path.join(__dirname, "public", src);
  return fs.promises.readFile(file);
}

function createOrderService(bot, chatIds) {
  const recent = new Map(); // IP bo'yicha spamdan himoya: 10 daqiqada 5 ta

  async function sendPhotos(ids, photos) {
    for (const photo of photos) {
      try {
        const image = await readImage(photo.src);
        for (const id of ids) await bot.sendPhoto(id, image, photo.caption);
      } catch (e) {
        console.error(e.message);
      }
    }
  }

  async function create(body, ip) {
    const now = Date.now();
    const times = (recent.get(ip) || []).filter((t) => now - t < 600000);
    if (times.length >= 5) return [429, { error: "Juda ko'p urinish. Birozdan keyin qayta yuboring." }];

    const name = text(body?.name, 60);
    const phone = text(body?.phone, 30);
    if (!name || phone.replace(/\D/g, "").length < 9) return [400, { error: "Ism va telefon raqamni to'g'ri kiriting" }];

    // Narxlar brauzerdan emas, serverdagi ro'yxatdan olinadi
    const all = [...store.list(), ...baseProducts];
    let total = 0;
    const lines = [];
    const photos = [];
    for (const item of (Array.isArray(body.items) ? body.items : []).slice(0, 30)) {
      const p = all.find((x) => x.id === item?.id);
      const qty = Math.min(Math.max(parseInt(item?.qty, 10) || 0, 0), 999);
      if (!p || !qty) continue;
      total += p.price * qty;
      lines.push(`${lines.length + 1}. ${p.title} x${qty} = ${fmt(p.price * qty)}`);
      photos.push({ src: p.images[0], caption: `💐 ${name} (${phone}) buyurtmasi\n${p.title} x${qty} = ${fmt(p.price * qty)}` });
    }

    const message = [
      "🌹 YANGI BUYURTMA — Red Rose 777",
      `👤 Mijoz: ${name}`,
      `📞 Telefon: ${phone}`,
      `🚚 Hudud: ${text(body.zone, 100)}`,
      `📍 Manzil: ${text(body.address, 300) || "Aniqlashtiriladi"}`,
      `⏰ Vaqt: ${text(body.time, 60)}`,
      `💳 To'lov: ${text(body.pay, 30)}`,
      "",
      "💐 Tanlangan gullar:",
      lines.join("\n") || "Individual buyurtma (izohda)",
      "",
      `📝 Izoh: ${text(body.note, 800) || "Yo'q"}`,
      `💰 Gullar: ${total ? fmt(total) : "Kelishiladi"} (dostavkasiz)`,
      `🧾 Saytdagi jami: ${text(body.total, 100)}`
    ].join("\n");

    times.push(now);
    recent.set(ip, times);

    const results = await Promise.allSettled(chatIds.map((chat_id) => bot.call("sendMessage", { chat_id, text: message })));
    results.filter((r) => r.status === "rejected").forEach((r) => console.error(r.reason.message));
    if (!results.some((r) => r.status === "fulfilled")) return [502, { error: "Buyurtma yuborilmadi" }];
    // Rasmlar orqada yuboriladi, mijoz kutib qolmaydi
    sendPhotos(chatIds.filter((_, i) => results[i].status === "fulfilled"), photos);
    return [200, { ok: true }];
  }

  async function handle(update) {
    const msg = update.message;
    if (!msg) return;
    const allowed = chatIds.includes(String(msg.chat.id));
    await bot.call("sendMessage", {
      chat_id: msg.chat.id,
      text: allowed
        ? "✅ Tayyor. Saytdagi buyurtmalar shu yerga keladi."
        : `Sizning chat ID: ${msg.chat.id}\nBuyurtmalarni olish uchun uni ORDER_CHAT_IDS ga qo'shing.`
    });
  }

  return { create, handle };
}

module.exports = { createOrderService };
