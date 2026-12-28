const fs = require("fs");
const http = require("http");
const path = require("path");
const crypto = require("crypto");

// .env faylini o'qish (Render'da kerak emas)
if (fs.existsSync(path.join(__dirname, ".env"))) {
  for (const line of fs.readFileSync(path.join(__dirname, ".env"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && m[2] && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const store = require("./storage");
const { createBot } = require("./telegram");
const { createAdminHandler } = require("./admin-bot");
const { createOrderService } = require("./order-bot");

const ids = (s = "") => s.split(",").map((x) => x.trim()).filter(Boolean);
const { ADMIN_BOT_TOKEN, ORDER_BOT_TOKEN, PORT = 3000 } = process.env;
if (!ADMIN_BOT_TOKEN || !ORDER_BOT_TOKEN) {
  console.error("ADMIN_BOT_TOKEN va ORDER_BOT_TOKEN kerak (.env.example ga qarang)");
  process.exit(1);
}
const adminIds = ids(process.env.ADMIN_IDS);
const orderIds = ids(process.env.ORDER_CHAT_IDS);

const adminBot = createBot(ADMIN_BOT_TOKEN);
const orderBot = createBot(ORDER_BOT_TOKEN);
const orders = createOrderService(orderBot, orderIds.length ? orderIds : adminIds);
const bots = [
  { name: "admin", bot: adminBot, handle: createAdminHandler(adminBot, adminIds), token: ADMIN_BOT_TOKEN },
  { name: "order", bot: orderBot, handle: orders.handle, token: ORDER_BOT_TOKEN }
];
for (const b of bots) b.secret = crypto.createHash("sha256").update(b.token).digest("hex");

const PUBLIC = path.join(__dirname, "public");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".mp4": "video/mp4"
};

function send(res, code, data) {
  res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > 1e6) return req.destroy();
      chunks.push(c);
    });
    req.on("end", () => {
      try { resolve(JSON.parse(Buffer.concat(chunks))); } catch (e) { reject(e); }
    });
    req.on("error", reject);
  });
}

// Range so'rovlari kerak: iPhone videoni shusiz ijro etmaydi
function sendFile(req, res, file) {
  const { size } = fs.statSync(file);
  const headers = { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Accept-Ranges": "bytes" };
  const m = (req.headers.range || "").match(/^bytes=(\d*)-(\d*)$/);
  let start = 0, end = size - 1, code = 200;
  if (m && (m[1] || m[2])) {
    start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    if (m[1] && m[2]) end = Math.min(Number(m[2]), size - 1);
    if (start > end) {
      res.writeHead(416, { "Content-Range": `bytes */${size}` });
      return res.end();
    }
    code = 206;
    headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
  }
  headers["Content-Length"] = end - start + 1;
  res.writeHead(code, headers);
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(file, { start, end }).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(req.url.split("?")[0]);

    const hook = bots.find((b) => url === `/telegram/${b.name}`);
    if (hook && req.method === "POST") {
      if (req.headers["x-telegram-bot-api-secret-token"] !== hook.secret) return send(res, 403, {});
      const update = await readJson(req);
      send(res, 200, {});
      hook.handle(update).catch((e) => console.error(e.message));
      return;
    }
    if (url === "/api/products") return send(res, 200, store.list());
    if (url === "/api/order" && req.method === "POST") {
      const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress).split(",").pop().trim();
      const [code, data] = await orders.create(await readJson(req), ip);
      return send(res, code, data);
    }

    const upload = url.match(/^\/uploads\/(bot-[\w-]+\.(?:jpg|mp4))$/);
    if (upload) {
      const file = await store.restore(upload[1]);
      return file ? sendFile(req, res, file) : send(res, 404, {});
    }

    const file = path.join(PUBLIC, url === "/" ? "index.html" : url);
    if (file.startsWith(PUBLIC + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      return sendFile(req, res, file);
    }
    send(res, 404, { error: "Topilmadi" });
  } catch (e) {
    console.error(e.message);
    if (!res.headersSent) send(res, 400, { error: "So'rov bajarilmadi" });
  }
});

(async () => {
  await store.init();
  await new Promise((r) => server.listen(PORT, r));
  console.log(`Sayt ishga tushdi: http://localhost:${PORT}`);

  const base = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL;
  for (const b of bots) {
    if (base) {
      await b.bot.call("setWebhook", { url: `${base.replace(/\/$/, "")}/telegram/${b.name}`, secret_token: b.secret });
    } else {
      b.bot.poll(b.handle).catch((e) => console.error(e.message));
    }
  }
  console.log("Botlar ulandi");
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
