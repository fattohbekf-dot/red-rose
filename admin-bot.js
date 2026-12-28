// 1-BOT: sayt egasi rasm/video + narx yuboradi, mahsulot saytga chiqadi
const store = require("./storage");

const CATEGORIES = {
  bouquets: "Premium Buketlar",
  boxes: "Qutida & Ayiqchali",
  baskets: "Korzinka & Sovg'a",
  chrys: "Xrizantema & Gerbera",
  singles: "Dona Gullar & Mini"
};
const MAX_SIZE = 20 * 1024 * 1024; // Telegram bot API chegarasi

// "350000", "350 000", "350 ming", "1.1 mln", "1mln 100 ming"
function parsePrice(text = "") {
  const s = text.toLowerCase().replace(/so['’ʻ‘]?m|сум/g, "").trim();
  let m = s.match(/^(\d+(?:[.,]\d+)?)\s*(?:mln|million|млн)\.?(?:\s*(\d+)\s*(?:ming|минг)?)?$/);
  let n = 0;
  if (m) n = Number(m[1].replace(",", ".")) * 1e6 + Number(m[2] || 0) * 1000;
  else if ((m = s.match(/^(\d+)\s*(?:ming|минг|k)$/))) n = Number(m[1]) * 1000;
  else if (/^\d{1,3}([ .,]\d{3})+$|^\d+$/.test(s)) n = Number(s.replace(/\D/g, ""));
  n = Math.round(n);
  if (n > 0 && n < 1000) n *= 1000; // "350" = 350 000
  return n >= 1000 && n <= 100e6 ? n : null;
}

const fmt = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} so'm`;
const clean = (s) => s.replace(/[<>"`]/g, "").trim().slice(0, 100);

// 1-qator: narx, 2-qator: nomi (ixtiyoriy), qolgani: tavsif
function parseCaption(text = "") {
  const [first = "", title = "", ...rest] = text.trim().split("\n");
  return { price: parsePrice(first), title: clean(title), desc: clean(rest.join(" ")) };
}

function createAdminHandler(bot, adminIds) {
  const pending = new Map(); // narxi kutilayotgan media
  const albums = new Map(); // bir vaqtda yuborilgan bir nechta rasm

  const say = (chat_id, text, extra) => bot.call("sendMessage", { chat_id, text, ...extra });

  const keyboard = (id) => ({
    reply_markup: {
      inline_keyboard: [
        ...Object.entries(CATEGORIES).map(([key, name]) => [{ text: `📂 ${name}`, callback_data: `cat:${key}:${id}` }]),
        [{ text: "🗑 Saytdan o'chirish", callback_data: `del:${id}` }]
      ]
    }
  });

  async function publish(chat, media, info) {
    await say(chat, "⏳ Saytga yuklanmoqda...");
    const id = `bot-${Date.now().toString(36)}`;
    const images = [];
    let video = "";
    for (const [i, item] of media.entries()) {
      if (item.type === "video") {
        if (video) continue; // bitta mahsulotda bitta video
        video = `uploads/${id}.mp4`;
        await store.saveFile(`${id}.mp4`, await bot.download(item.fileId));
        if (item.thumbId) {
          await store.saveFile(`${id}-thumb.jpg`, await bot.download(item.thumbId));
          images.push(`uploads/${id}-thumb.jpg`);
        }
      } else {
        await store.saveFile(`${id}-${i}.jpg`, await bot.download(item.fileId));
        images.push(`uploads/${id}-${i}.jpg`);
      }
    }
    if (!images.length) images.push("assets/images/logo.jpg");

    const product = {
      id,
      category: "bouquets",
      catLabel: CATEGORIES.bouquets,
      badge: "Yangi",
      title: info.title || "Yangi guldasta",
      price: info.price,
      priceText: fmt(info.price),
      desc: info.desc || "",
      sourceNote: "",
      images,
      video
    };
    await store.update((list) => [product, ...list]);
    await say(chat, `✅ Saytga chiqdi!\n${product.title} — ${product.priceText}\n\nBo'limni tanlang (hozir: ${product.catLabel}):`, keyboard(id));
  }

  async function handleMedia(chat, media, caption) {
    const info = parseCaption(caption);
    if (info.price) return publish(chat, media, info);
    pending.set(chat, { media, caption });
    await say(chat, "Narxini yozing (masalan: 350 000 yoki 1.1 mln).\nNomini ham qo'shmoqchi bo'lsangiz, 2-qatorga yozing.\nBekor qilish: /bekor");
  }

  async function handleCallback(q) {
    const [action, a, b] = q.data.split(":");
    const id = action === "del" ? a : b;
    let text;
    if (!store.list().some((p) => p.id === id)) text = "Bu mahsulot allaqachon o'chirilgan";
    else if (action === "del") {
      await store.update((list) => list.filter((p) => p.id !== id));
      text = "🗑 Saytdan o'chirildi";
    } else if (CATEGORIES[a]) {
      await store.update((list) => list.map((p) => (p.id === id ? { ...p, category: a, catLabel: CATEGORIES[a] } : p)));
      text = `📂 Bo'lim: ${CATEGORIES[a]}`;
    }
    await bot.call("answerCallbackQuery", { callback_query_id: q.id, text });
    await say(q.message.chat.id, text);
  }

  return async function handle(update) {
    const msg = update.message;
    const from = (msg || update.callback_query)?.from;
    if (!from) return;
    const chat = msg ? msg.chat.id : update.callback_query.message.chat.id;

    if (!adminIds.includes(String(from.id))) {
      return say(chat, `⛔ Ruxsat yo'q. Sizning ID: ${from.id}\nSayt egasi bo'lsangiz, shu raqamni ADMIN_IDS ga qo'shing.`);
    }

    try {
      if (update.callback_query) return await handleCallback(update.callback_query);

      const isDoc = msg.document?.mime_type || "";
      let item = null;
      if (msg.photo) item = { type: "photo", fileId: msg.photo.at(-1).file_id, size: msg.photo.at(-1).file_size };
      else if (msg.video || isDoc === "video/mp4") {
        const v = msg.video || msg.document;
        item = { type: "video", fileId: v.file_id, size: v.file_size, thumbId: (v.thumbnail || v.thumb)?.file_id };
      }

      if (item) {
        if (item.size > MAX_SIZE) return await say(chat, "❗ Fayl 20 MB dan katta. Qisqaroq video yuboring yoki siqib yuboring.");
        const group = msg.media_group_id;
        if (!group) return await handleMedia(chat, [item], msg.caption);

        const album = albums.get(group) || { media: [], caption: "" };
        album.media.push(item);
        album.caption ||= msg.caption || "";
        clearTimeout(album.timer);
        album.timer = setTimeout(() => {
          albums.delete(group);
          handleMedia(chat, album.media, album.caption).catch((e) => say(chat, `❌ Xatolik: ${e.message}`));
        }, 2000);
        albums.set(group, album);
        return;
      }

      const text = msg.text || "";
      if (text === "/bekor") {
        pending.delete(chat);
        return await say(chat, "Bekor qilindi.");
      }
      if (text === "/list") {
        if (!store.list().length) return await say(chat, "Bot orqali qo'shilgan mahsulot hali yo'q.");
        for (const p of store.list().slice(0, 20)) await say(chat, `${p.title} — ${p.priceText}`, keyboard(p.id));
        return;
      }
      const waiting = pending.get(chat);
      if (waiting) {
        const info = parseCaption(text);
        if (!info.price) return await say(chat, "Narxni tushunmadim. Masalan: 350 000");
        const old = (waiting.caption || "").trim();
        if (!info.title && old) info.title = clean(old.split("\n")[0]);
        await publish(chat, waiting.media, info);
        pending.delete(chat);
        return;
      }
      await say(chat, "🌹 Rasm yoki video yuboring, izohiga narxini yozing:\n\n350 000\nQizil atirgullar (nomi, ixtiyoriy)\n\n/list — qo'shilgan mahsulotlar");
    } catch (e) {
      console.error(e.message);
      await say(chat, `❌ Xatolik: ${e.message}`);
    }
  };
}

module.exports = { createAdminHandler, parsePrice };
