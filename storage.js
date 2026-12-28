// Mahsulotlar va media fayllar: diskda saqlanadi, GITHUB_TOKEN berilsa GitHub'ga ham nusxalanadi.
const fs = require("fs");
const path = require("path");

const DIR = process.env.DATA_DIR || path.join(__dirname, "uploads");
fs.mkdirSync(DIR, { recursive: true });

const { GITHUB_TOKEN, GITHUB_REPO } = process.env;
const BRANCH = process.env.GITHUB_BRANCH || "data";
const useGit = Boolean(GITHUB_TOKEN && GITHUB_REPO);

async function gh(url, options = {}) {
  return fetch(`https://api.github.com/repos/${GITHUB_REPO}${url}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: options.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      "User-Agent": "red-rose-shop"
    }
  });
}

async function ensureBranch() {
  if ((await gh(`/git/ref/heads/${BRANCH}`)).ok) return;
  const repo = await (await gh("")).json();
  const main = await (await gh(`/git/ref/heads/${repo.default_branch}`)).json();
  const r = await gh("/git/refs", {
    method: "POST",
    body: JSON.stringify({ ref: `refs/heads/${BRANCH}`, sha: main.object.sha })
  });
  if (!r.ok) throw new Error(`GitHub branch yaratilmadi: ${r.status}`);
}

async function push(name, buffer) {
  if (!useGit) return;
  const url = `/contents/uploads/${name}`;
  const old = await gh(`${url}?ref=${BRANCH}`);
  const sha = old.ok ? (await old.json()).sha : undefined;
  const r = await gh(url, {
    method: "PUT",
    body: JSON.stringify({ message: `bot: ${name}`, branch: BRANCH, content: buffer.toString("base64"), sha })
  });
  if (!r.ok) throw new Error(`GitHub'ga saqlanmadi: ${r.status}`);
}

// Fayl diskda bo'lmasa (server qayta ishga tushgan bo'lsa) GitHub'dan tiklaydi
async function restore(name) {
  const file = path.join(DIR, name);
  if (fs.existsSync(file)) return file;
  if (!useGit) return null;
  const r = await gh(`/contents/uploads/${name}?ref=${BRANCH}`, { raw: true });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub'dan o'qilmadi: ${r.status}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  return file;
}

async function saveFile(name, buffer) {
  await push(name, buffer);
  fs.writeFileSync(path.join(DIR, name), buffer);
}

let products = [];
async function init() {
  if (useGit) await ensureBranch();
  const file = await restore("products.json");
  if (file) products = JSON.parse(fs.readFileSync(file, "utf8"));
}

// O'zgarishlar navbat bilan bajariladi; saqlash muvaffaqiyatsiz bo'lsa ro'yxat o'zgarmaydi
let queue = Promise.resolve();
function update(change) {
  const job = queue.then(async () => {
    const next = change(structuredClone(products));
    await saveFile("products.json", Buffer.from(JSON.stringify(next, null, 2)));
    products = next;
  });
  queue = job.catch(() => {});
  return job;
}

module.exports = { init, update, saveFile, restore, list: () => products };
