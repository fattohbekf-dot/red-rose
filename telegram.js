const API = process.env.TELEGRAM_API || "https://api.telegram.org";

function createBot(token) {
  async function call(method, data = {}) {
    const r = await fetch(`${API}/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    const json = await r.json();
    if (!json.ok) throw new Error(`${method}: ${json.description}`);
    return json.result;
  }

  async function download(fileId) {
    const file = await call("getFile", { file_id: fileId });
    const r = await fetch(`${API}/file/bot${token}/${file.file_path}`);
    if (!r.ok) throw new Error("Faylni yuklab bo'lmadi");
    return Buffer.from(await r.arrayBuffer());
  }

  // Internetdagi manzil bo'lmasa (kompyuterda sinash) long polling
  async function poll(handler) {
    await call("deleteWebhook");
    let offset = 0;
    for (;;) {
      try {
        const updates = await call("getUpdates", { offset, timeout: 30 });
        for (const u of updates) {
          offset = u.update_id + 1;
          await handler(u).catch((e) => console.error(e.message));
        }
      } catch (e) {
        console.error(e.message);
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  }

  return { call, download, poll };
}

module.exports = { createBot };
