(() => {
  const { heroSlides, products, reels } = window.RED_ROSE_DATA;

  const state = {
    category: "all",
    search: "",
    sort: "featured",
    cart: JSON.parse(localStorage.getItem("red_rose_777_cart") || "[]"),
    activeProduct: null,
    activePhotoIdx: 0,
    heroIdx: 0,
    reelTimer: null
  };

  const fmtSum = (n) => `${n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} so'm`;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  // ================= 1. INTRO SPLASH (Markazda katta logo aylanib yo'q bo'ladi) =================
  const introEl = $("#intro-splash");
  let introTimer1, introTimer2;

  function playIntro() {
    clearTimeout(introTimer1);
    clearTimeout(introTimer2);
    introEl.classList.remove("intro-vanish", "intro-spinning-out");
    document.body.style.overflow = "hidden";

    introTimer1 = setTimeout(() => {
      introEl.classList.add("intro-spinning-out");
    }, 1250);

    introTimer2 = setTimeout(() => {
      introEl.classList.add("intro-vanish");
      document.body.style.overflow = "";
    }, 2400);
  }

  function skipIntro() {
    clearTimeout(introTimer1);
    clearTimeout(introTimer2);
    introEl.classList.add("intro-spinning-out");
    setTimeout(() => {
      introEl.classList.add("intro-vanish");
      document.body.style.overflow = "";
    }, 550);
  }

  $("#skip-intro").addEventListener("click", skipIntro);
  $("#replay-intro-btn").addEventListener("click", playIntro);
  playIntro();

  // ================= 2. FALLING ROSE PETALS CANVAS =================
  const canvas = $("#petals-canvas");
  const ctx = canvas.getContext("2d");
  let petals = [];

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function createPetal() {
    const isGold = Math.random() < 0.22;
    return {
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.4,
      r: 6 + Math.random() * 8,
      speedY: 0.7 + Math.random() * 1.15,
      speedX: (Math.random() - 0.5) * 0.7,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.03,
      sway: Math.random() * Math.PI * 2,
      alpha: 0.22 + Math.random() * 0.32,
      color: isGold ? "214, 178, 94" : (Math.random() > 0.5 ? "166, 28, 50" : "122, 18, 34")
    };
  }

  for (let i = 0; i < 24; i++) {
    const p = createPetal();
    p.y = Math.random() * canvas.height;
    petals.push(p);
  }

  function animatePetals() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < petals.length; i++) {
      const p = petals[i];
      p.y += p.speedY;
      p.sway += 0.02;
      p.x += p.speedX + Math.sin(p.sway) * 0.45;
      p.rot += p.rotSpeed;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
      ctx.beginPath();
      ctx.moveTo(0, -p.r);
      ctx.bezierCurveTo(p.r, -p.r * 0.6, p.r, p.r * 0.8, 0, p.r);
      ctx.bezierCurveTo(-p.r, p.r * 0.8, -p.r, -p.r * 0.6, 0, -p.r);
      ctx.fill();
      ctx.restore();

      if (p.y > canvas.height + 24) {
        petals[i] = createPetal();
      }
    }
    requestAnimationFrame(animatePetals);
  }
  animatePetals();

  // ================= 3. HEADER & MOBILE MENU =================
  window.addEventListener("scroll", () => {
    $("#site-header").classList.toggle("scrolled", window.scrollY > 24);
  });

  const mobileDrawer = $("#mobile-drawer");
  $("#mobile-menu-btn").addEventListener("click", () => {
    mobileDrawer.classList.toggle("open");
  });
  $$(".mobile-link").forEach((link) => {
    link.addEventListener("click", () => mobileDrawer.classList.remove("open"));
  });

  // ================= 4. HERO SHOWCASE SLIDER =================
  const heroThumbsEl = $("#hero-thumbs");
  heroSlides.forEach((slide, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `hero-thumb-btn ${idx === 0 ? "active" : ""}`;
    btn.innerHTML = `<img src="${slide.img}" alt="${slide.title}" />`;
    btn.addEventListener("click", () => setHeroSlide(idx));
    heroThumbsEl.appendChild(btn);
  });

  function setHeroSlide(idx) {
    state.heroIdx = idx;
    const s = heroSlides[idx];
    const imgEl = $("#hero-slide-img");
    imgEl.style.opacity = "0.4";
    setTimeout(() => {
      imgEl.src = s.img;
      imgEl.alt = s.title;
      imgEl.style.opacity = "1";
    }, 150);
    $("#hero-slide-tag").textContent = s.tag;
    $("#hero-slide-title").textContent = s.title;
    $("#hero-slide-price").textContent = s.price;
    $$(".hero-thumb-btn").forEach((b, i) => b.classList.toggle("active", i === idx));
  }

  setInterval(() => {
    setHeroSlide((state.heroIdx + 1) % heroSlides.length);
  }, 4800);

  $("#hero-quick-order").addEventListener("click", () => {
    const s = heroSlides[state.heroIdx];
    addToCart(s.productId);
    openCart();
  });

  $("#hero-delivery-btn").addEventListener("click", () => {
    document.getElementById("delivery").scrollIntoView({ behavior: "smooth" });
  });

  // ================= 5. CATALOG RENDERING & 3-4 PHOTO SWITCHER =================
  const catalogGrid = $("#catalog-grid");
  const emptyState = $("#empty-state");

  function getFilteredProducts() {
    let list = products.filter((p) => {
      const catOk = state.category === "all" || p.category === state.category;
      const q = state.search.trim().toLowerCase();
      const searchOk = !q ||
        p.title.toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q) ||
        p.catLabel.toLowerCase().includes(q) ||
        p.priceText.toLowerCase().includes(q);
      return catOk && searchOk;
    });

    if (state.sort === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
    if (state.sort === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
    return list;
  }

  function renderCatalog() {
    const list = getFilteredProducts();
    catalogGrid.innerHTML = "";
    emptyState.classList.toggle("hidden", list.length > 0);

    list.forEach((p, idx) => {
      const card = document.createElement("article");
      card.className = "product-card reveal-up in-view";
      card.style.animationDelay = `${(idx % 6) * 60}ms`;

      const thumbsHtml = p.images.map((src, i) => `
        <button type="button" class="mini-thumb ${i === 0 ? "active" : ""}" data-img="${src}" aria-label="${p.title} rasm ${i + 1}">
          <img src="${src}" alt="" loading="lazy" />
        </button>
      `).join("");

      card.innerHTML = `
        <div class="product-media">
          <img class="card-main-img" src="${p.images[0]}" alt="${p.title}" loading="lazy" />
          ${p.video ? `<video class="card-video" src="${p.video}" poster="${p.images[0]}" controls playsinline preload="none" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"></video>` : ""}
          <span class="product-badge">${p.badge}</span>
          <span class="photo-count-pill">${p.video ? "🎬 Video" : `📷 ${p.images.length} rasm`}</span>
          ${p.video ? "" : `<div class="card-gallery-strip">${thumbsHtml}</div>`}
        </div>
        <div class="product-body">
          <span class="product-cat">${p.catLabel}</span>
          <h3 class="product-title">${p.title}</h3>
          <p class="product-desc">${p.desc}</p>
          <div class="product-price-row">
            <span class="product-price">${p.priceText}</span>
          </div>
          <div class="product-actions">
            <button type="button" class="btn-card-add" data-add="${p.id}">+ Savatga</button>
            <button type="button" class="btn-card-view" data-view="${p.id}">Batafsil</button>
          </div>
        </div>
      `;

      const mainImg = card.querySelector(".card-main-img");
      const miniBtns = card.querySelectorAll(".mini-thumb");
      miniBtns.forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          mainImg.src = btn.dataset.img;
          miniBtns.forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
        });
      });

      mainImg.addEventListener("click", () => openProductModal(p.id));
      card.querySelector(`[data-view="${p.id}"]`).addEventListener("click", () => openProductModal(p.id));
      card.querySelector(`[data-add="${p.id}"]`).addEventListener("click", () => addToCart(p.id));

      catalogGrid.appendChild(card);
    });
  }

  $$(".cat-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$(".cat-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      state.category = tab.dataset.cat;
      renderCatalog();
    });
  });

  $("#search-input").addEventListener("input", (e) => {
    state.search = e.target.value;
    renderCatalog();
  });

  $("#sort-select").addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderCatalog();
  });

  $("#reset-filters-btn").addEventListener("click", () => {
    state.category = "all";
    state.search = "";
    state.sort = "featured";
    $("#search-input").value = "";
    $("#sort-select").value = "featured";
    $$(".cat-tab").forEach((t) => t.classList.toggle("active", t.dataset.cat === "all"));
    renderCatalog();
  });

  renderCatalog();

  // ================= 6. PRODUCT LIGHTBOX MODAL =================
  const productModal = $("#product-modal");

  function openProductModal(id) {
    const p = products.find((item) => item.id === id);
    if (!p) return;
    state.activeProduct = p;
    state.activePhotoIdx = 0;

    $("#modal-cat").textContent = p.catLabel;
    $("#modal-title").textContent = p.title;
    $("#modal-price").textContent = p.priceText;
    $("#modal-desc").textContent = p.desc;
    $("#modal-source-note").textContent = p.sourceNote;

    const thumbsWrap = $("#modal-thumbs");
    thumbsWrap.innerHTML = "";
    p.images.forEach((src, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `modal-thumb ${i === 0 ? "active" : ""}`;
      btn.innerHTML = `<img src="${src}" alt="" />`;
      btn.addEventListener("click", () => updateModalImage(i));
      thumbsWrap.appendChild(btn);
    });

    updateModalImage(0);

    const mainImg = $("#modal-main-img");
    $("#modal-video")?.remove();
    mainImg.style.display = p.video ? "none" : "";
    if (p.video) {
      const video = document.createElement("video");
      Object.assign(video, { id: "modal-video", src: p.video, controls: true, playsInline: true });
      video.style.cssText = "width:100%;max-height:70vh";
      mainImg.after(video);
    }
    productModal.classList.add("open");
    productModal.setAttribute("aria-hidden", "false");
  }

  function updateModalImage(idx) {
    const p = state.activeProduct;
    if (!p) return;
    state.activePhotoIdx = (idx + p.images.length) % p.images.length;
    $("#modal-main-img").src = p.images[state.activePhotoIdx];
    $("#modal-img-counter").textContent = `${state.activePhotoIdx + 1} / ${p.images.length}`;
    $$(".modal-thumb").forEach((t, i) => t.classList.toggle("active", i === state.activePhotoIdx));
  }

  function closeProductModal() {
    $("#modal-video")?.pause();
    productModal.classList.remove("open");
    productModal.setAttribute("aria-hidden", "true");
  }

  $("#modal-prev-img").addEventListener("click", () => updateModalImage(state.activePhotoIdx - 1));
  $("#modal-next-img").addEventListener("click", () => updateModalImage(state.activePhotoIdx + 1));
  $("#modal-close").addEventListener("click", closeProductModal);
  $("#modal-backdrop").addEventListener("click", closeProductModal);

  $("#modal-add-cart").addEventListener("click", () => {
    if (state.activeProduct) addToCart(state.activeProduct.id);
  });

  $("#modal-order-now").addEventListener("click", () => {
    if (state.activeProduct) {
      addToCart(state.activeProduct.id);
      closeProductModal();
      document.getElementById("delivery").scrollIntoView({ behavior: "smooth" });
    }
  });

  // ================= 7. VIDEO / MOTION REELS SHOWCASE =================
  const videoGrid = $("#video-grid");
  const videoModal = $("#video-modal");

  reels.forEach((r) => {
    const card = document.createElement("div");
    card.className = "reel-card reveal-up in-view";
    card.innerHTML = `
      <img src="${r.cover}" alt="${r.title}" loading="lazy" />
      <div class="reel-overlay">
        <div class="reel-top">
          <span class="reel-tag">${r.tag}</span>
        </div>
        <div class="reel-play-btn" aria-hidden="true">▶</div>
        <div class="reel-meta">
          <h4>${r.title}</h4>
          <p>${r.desc}</p>
        </div>
      </div>
    `;
    card.addEventListener("click", () => openVideoModal(r));
    videoGrid.appendChild(card);
  });

  function openVideoModal(reel) {
    clearInterval(state.reelTimer);
    const realPlayer = $("#real-video-player");
    const motionStage = $("#motion-reel-stage");

    $("#reel-badge").textContent = reel.tag;
    $("#reel-title").textContent = reel.title;
    $("#reel-desc").textContent = reel.desc;
    $("#reel-external-link").href = reel.externalUrl;

    if (reel.videoFile) {
      realPlayer.src = reel.videoFile;
      realPlayer.classList.remove("hidden");
      motionStage.classList.add("hidden");
      realPlayer.play().catch(() => {});
    } else {
      realPlayer.pause();
      realPlayer.classList.add("hidden");
      motionStage.classList.remove("hidden");

      const bars = $("#reel-progress-bars");
      let frameIdx = 0;
      const showFrame = (i) => {
        frameIdx = i % reel.frames.length;
        $("#reel-slide-img").src = reel.frames[frameIdx];
        bars.innerHTML = reel.frames.map((_, idx) => `
          <div class="reel-bar ${idx === frameIdx ? "active" : ""}"><span></span></div>
        `).join("");
      };
      showFrame(0);
      state.reelTimer = setInterval(() => showFrame(frameIdx + 1), 3000);
    }

    videoModal.classList.add("open");
    videoModal.setAttribute("aria-hidden", "false");
  }

  function closeVideoModal() {
    clearInterval(state.reelTimer);
    const realPlayer = $("#real-video-player");
    realPlayer.pause();
    videoModal.classList.remove("open");
    videoModal.setAttribute("aria-hidden", "true");
  }

  $("#video-close").addEventListener("click", closeVideoModal);
  $("#video-backdrop").addEventListener("click", closeVideoModal);

  // ================= 8. CART & ONLINE DELIVERY =================
  const cartDrawer = $("#cart-drawer");

  function saveCart() {
    localStorage.setItem("red_rose_777_cart", JSON.stringify(state.cart));
    renderCart();
  }

  function addToCart(productId) {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    const existing = state.cart.find((c) => c.id === productId);
    if (existing) existing.qty += 1;
    else state.cart.push({ id: p.id, title: p.title, price: p.price, img: p.images[0], qty: 1 });
    saveCart();
    showToast(`🌹 «${p.title}» savatga qo'shildi`);
  }

  function changeQty(productId, delta) {
    const item = state.cart.find((c) => c.id === productId);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) state.cart = state.cart.filter((c) => c.id !== productId);
    saveCart();
  }

  function getCartSubtotal() {
    return state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  }

  function renderCart() {
    const totalCount = state.cart.reduce((s, i) => s + i.qty, 0);
    const subtotal = getCartSubtotal();
    $("#cart-count").textContent = totalCount;
    $("#form-cart-summary").textContent = `Savatda: ${totalCount} ta gul`;
    $("#cart-subtotal").textContent = fmtSum(subtotal);

    const listEl = $("#cart-items");
    if (state.cart.length === 0) {
      listEl.innerHTML = `<p style="color:var(--muted);text-align:center;margin-top:32px;">Savat hozircha bo'sh. Katalogdan o'zingizga yoqqan gulni tanlang 🌹</p>`;
    } else {
      listEl.innerHTML = state.cart.map((item) => `
        <div class="cart-item">
          <img src="${item.img}" alt="${item.title}" />
          <div>
            <h4>${item.title}</h4>
            <span>${fmtSum(item.price)}</span>
          </div>
          <div class="qty-controls">
            <button type="button" class="qty-btn" data-q="${item.id}" data-d="-1">−</button>
            <strong>${item.qty}</strong>
            <button type="button" class="qty-btn" data-q="${item.id}" data-d="1">+</button>
          </div>
        </div>
      `).join("");

      listEl.querySelectorAll(".qty-btn").forEach((b) => {
        b.addEventListener("click", () => changeQty(b.dataset.q, Number(b.dataset.d)));
      });
    }

    updateDeliveryTotal();
  }

  function updateDeliveryTotal() {
    const subtotal = getCartSubtotal();
    const sel = $("#delivery-zone");
    const fee = Number(sel.options[sel.selectedIndex].dataset.fee || 0);
    const total = subtotal + fee;
    $("#order-total-display").textContent = subtotal > 0 ? fmtSum(total) : (fee > 0 ? `Dostavka: ${fmtSum(fee)} + gul narxi` : "Kelishiladi");
  }

  $("#delivery-zone").addEventListener("change", updateDeliveryTotal);

  function openCart() {
    cartDrawer.classList.add("open");
    cartDrawer.setAttribute("aria-hidden", "false");
  }
  function closeCart() {
    cartDrawer.classList.remove("open");
    cartDrawer.setAttribute("aria-hidden", "true");
  }

  $("#cart-open-btn").addEventListener("click", openCart);
  $("#cart-close-btn").addEventListener("click", closeCart);
  $("#cart-backdrop").addEventListener("click", closeCart);
  $("#cart-checkout-btn").addEventListener("click", () => {
    closeCart();
    document.getElementById("delivery").scrollIntoView({ behavior: "smooth" });
  });

  function buildOrderMessage() {
    const name = $("#cust-name").value.trim() || "Ko'rsatilmadi";
    const phone = $("#cust-phone").value.trim() || "Ko'rsatilmadi";
    const zone = $("#delivery-zone").value;
    const time = $("#delivery-time").value;
    const address = $("#delivery-address").value.trim() || "Aniqlashtiriladi";
    const note = $("#delivery-note").value.trim() || "Yo'q";
    const pay = (document.querySelector('input[name="pay"]:checked') || {}).value || "Click / Payme";

    const itemsText = state.cart.length
      ? state.cart.map((i, idx) => `${idx + 1}. ${i.title} x${i.qty} = ${fmtSum(i.price * i.qty)}`).join("\n")
      : "Individual buyurtma (izohda ko'rsatilgan)";

    return [
      "🌹 YANGI BUYURTMA — Red Rose 777",
      `👤 Mijoz: ${name}`,
      `📞 Telefon: ${phone}`,
      `🚚 Hudud: ${zone}`,
      `📍 Manzil: ${address}`,
      `⏰ Vaqt: ${time}`,
      `💳 To'lov: ${pay}`,
      "",
      "💐 Tanlangan gullar:",
      itemsText,
      "",
      `📝 Izoh / Otkritka: ${note}`,
      `💰 Taxminiy jami: ${$("#order-total-display").textContent}`
    ].join("\n");
  }

  let sending = false;
  $("#delivery-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (sending) return;
    sending = true;
    showToast("⏳ Buyurtma yuborilmoqda...");
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: $("#cust-name").value,
          phone: $("#cust-phone").value,
          zone: $("#delivery-zone").value,
          time: $("#delivery-time").value,
          address: $("#delivery-address").value,
          note: $("#delivery-note").value,
          pay: (document.querySelector('input[name="pay"]:checked') || {}).value,
          total: $("#order-total-display").textContent,
          items: state.cart.map((i) => ({ id: i.id, qty: i.qty }))
        })
      });
      if (!res.ok) throw new Error((await res.json()).error);
      state.cart = [];
      saveCart();
      e.target.reset();
      updateDeliveryTotal();
      showToast("✅ Buyurtmangiz qabul qilindi! Tez orada bog'lanamiz.");
    } catch (err) {
      showToast("❌ Yuborilmadi. «Nusxalash» tugmasi orqali @Elyor7800 ga yuboring yoki qo'ng'iroq qiling.");
    } finally {
      sending = false;
    }
  });

  $("#copy-order-btn").addEventListener("click", () => {
    const msg = buildOrderMessage();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(msg).then(() => {
        showToast("📋 Buyurtma matni nusxalandi! Endi Telegramga yuborishingiz mumkin.");
      });
    }
  });

  renderCart();

  // Bot orqali qo'shilgan mahsulotlar
  fetch("/api/products")
    .then((r) => (r.ok ? r.json() : []))
    .then((list) => {
      products.unshift(...list);
      renderCatalog();
    })
    .catch(() => {});

  // ================= 9. SCROLL REVEAL & KEYBOARD =================
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("in-view");
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  $$(".reveal-up, .reveal-scale").forEach((el) => io.observe(el));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeProductModal();
      closeVideoModal();
      closeCart();
    }
    if (productModal.classList.contains("open")) {
      if (e.key === "ArrowLeft") updateModalImage(state.activePhotoIdx - 1);
      if (e.key === "ArrowRight") updateModalImage(state.activePhotoIdx + 1);
    }
  });

  let toastTimer;
  function showToast(text) {
    const t = $("#toast");
    t.textContent = text;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
  }
})();
