# Red Rose 777: sayt va 2 ta Telegram bot

Hammasi bitta serverda ishlaydi. Qo'shimcha kutubxona kerak emas (Node.js 18+).

## 1. Botlarni yaratish
Telegramda @BotFather ga `/newbot` yozib, 2 ta bot oching: biri mahsulot qo'shish uchun,
biri buyurtmalar uchun. Ikkala tokenni saqlab oling va hech kimga bermang.

## 2. ID raqamni bilish
Server ishga tushgach, sayt egasi 1-botga `/start` yozadi. Bot uning ID raqamini ko'rsatadi.
Shu raqamni `ADMIN_IDS` ga yozib, serverni qayta ishga tushiring.
Keyin sayt egasi 2-botga ham `/start` bosishi SHART, aks holda bot unga xabar yubora olmaydi.
Buyurtmalar boshqa odamga borsa, uning ID raqamini `ORDER_CHAT_IDS` ga yozing
(guruh ham bo'ladi: botni guruhga qo'shing).

## 3. Kompyuterda sinash
`.env.example` nusxasini `.env` deb nomlang, to'ldiring va `npm start` yozing.
Sayt: http://localhost:3000
Diqqat: agar server internetda ishlab turgan bo'lsa, sinovda BOSHQA bot tokenlarini ishlating,
aks holda serverdagi botlar uzilib qoladi.

## 4. Mahsulotlar o'chib ketmasligi uchun (muhim)
Render kabi xizmatlarda server qayta ishga tushsa, diskdagi fayllar o'chadi.
1. Shu kodni GitHub repozitoriyga yuklang.
2. GitHub > Settings > Developer settings > Fine-grained tokens: faqat shu repozitoriy uchun
   "Contents: Read and write" ruxsatli token oching.
3. `GITHUB_TOKEN` va `GITHUB_REPO` (masalan `elyor/red-rose`) ni to'ldiring.
Rasm va videolar `data` nomli alohida branchga saqlanadi (o'zi yaratiladi).

## 5. Render'ga joylash
New > **Web Service** (Static Site EMAS), repozitoriyni tanlang.
- Build Command: `npm install`
- Start Command: `npm start`
- Environment bo'limiga `.env.example` dagi qiymatlarni kiriting.

Botlar manzilga o'zi ulanadi. Boshqa hostingda `PUBLIC_URL=https://sayt-manzili` qo'shing.
Bepul tarifda server bo'sh tursa uxlab qoladi va birinchi so'rov taxminan 1 daqiqa kechikadi.

## Foydalanish
1-botga rasm yoki video yuboring, izohiga yozing:

    350 000
    Qizil atirgullar
    15 dona, lenta bilan

1-qator narx (majburiy), 2-qator nom, 3-qator tavsif.
Bir nechta rasmni birga yuborsangiz, bitta mahsulot bo'ladi.
Yuklangach bo'limni tanlash yoki o'chirish tugmalari chiqadi. `/list` bilan ham o'chirish mumkin.
Video 20 MB gacha bo'lishi kerak (Telegram chegarasi).

Saytdagi eski mahsulotlar `public/data.js` da turadi, ular bot orqali o'chirilmaydi.
