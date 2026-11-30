const DATA_URL = "data/products.json";

const catalogStatus = document.querySelector("#catalog-status");
const produkGrid = document.querySelector("#produk-dinamis");
const produkRingkasan = document.querySelector("#produk-ringkasan");
const produkUnggulan = document.querySelector("#produk-unggulan");
const produkTabelBody = document.querySelector("#produk-tabel-body");
const tombolFilter = document.querySelectorAll("[data-filter]");

let products = [];
let activeCategory = "Semua";
let isLoaded = false; // true hanya jika fetch + validasi berhasil
const hiddenIds = new Set(); // produk yang disembunyikan pengguna

function formatRupiah(nilai) {
  const angka = Number(nilai);
  if (!Number.isFinite(angka)) return "Rp 0";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(angka);
}

function getFinalPrice(price, discountPercent = 0) {
  if (!Number.isFinite(discountPercent) || discountPercent <= 0) return price;
  return Math.round((price * (100 - discountPercent)) / 100);
}

// Membuat elemen harga: harga coret + harga akhir + badge -X% (jika ada diskon)
function createPriceElement(product, tagName = "p") {
  const finalPrice = getFinalPrice(product.price, product.discountPercent);
  const hasDiscount = finalPrice < product.price;

  const wrap = document.createElement(tagName);
  wrap.classList.add("price");

  if (hasDiscount) {
    const old = document.createElement("s");
    old.classList.add("price-old");
    old.textContent = formatRupiah(product.price);

    const now = document.createElement("span");
    now.classList.add("price-final");
    now.textContent = formatRupiah(finalPrice);

    const tag = document.createElement("span");
    tag.classList.add("discount-tag");
    tag.textContent = `-${product.discountPercent}%`;

    wrap.append(old, " ", now, " ", tag);
  } else {
    wrap.textContent = formatRupiah(product.price);
  }
  return wrap;
}

function statusStok(stok) {
  if (stok <= 0) return { label: "Habis", className: "empty" };
  if (stok <= 5) return { label: `Stok terbatas (${stok})`, className: "warning" };
  return { label: `Tersedia (${stok})`, className: "success" };
}

function setStatus(state, message) {
  if (!catalogStatus) return;
  catalogStatus.className = "catalog-status";
  if (state) catalogStatus.classList.add(state);
  catalogStatus.textContent = message;
}

function validateProducts(data) {
  if (!Array.isArray(data)) {
    throw new Error("Format data JSON harus berupa array.");
  }
  const seen = new Set();
  data.forEach((item, index) => {
    const valid =
      item !== null && typeof item === "object" && !Array.isArray(item) &&
      (typeof item.id === "string" || typeof item.id === "number") &&
      typeof item.name === "string" && item.name.trim() !== "" &&
      typeof item.category === "string" &&
      Number.isFinite(item.price) &&
      Number.isFinite(item.stock) &&
      (item.featured === undefined || typeof item.featured === "boolean") &&
      (item.discountPercent === undefined ||
        (Number.isFinite(item.discountPercent) &&
          item.discountPercent >= 0 && item.discountPercent <= 100));
    if (!valid) {
      throw new Error(`Data produk ke-${index + 1} tidak lengkap atau salah tipe.`);
    }
    if (seen.has(item.id)) {
      throw new Error(`ID produk "${item.id}" duplikat (produk ke-${index + 1}).`);
    }
    seen.add(item.id);
  });
  return data;
}

function createProductCard(product) {
  const card = document.createElement("article");
  card.classList.add("product-card", "featured-card", "js-product-card");
  card.dataset.id = product.id;

  if (product.featured) {
    const badge = document.createElement("span");
    badge.classList.add("product-badge");
    badge.textContent = "⭐ Unggulan";
    card.append(badge);
  }

  const title = document.createElement("h3");
  title.textContent = product.name;

  const parts = [title];

  if (product.description) {
    const desc = document.createElement("p");
    desc.classList.add("product-desc");
    desc.textContent = product.description;
    parts.push(desc);
  }

  const price = createPriceElement(product, "p");

  const info = statusStok(product.stock);
  const stock = document.createElement("span");
  stock.classList.add("stock-badge", info.className);
  stock.textContent = info.label;

  const cardActions = document.createElement("div");
  cardActions.classList.add("card-actions");

  const hideButton = document.createElement("button");
  hideButton.type = "button";
  hideButton.classList.add("ghost-button");
  hideButton.textContent = "Sembunyikan";
  hideButton.setAttribute("aria-label", `Sembunyikan ${product.name}`);
  hideButton.addEventListener("click", () => {
    hiddenIds.add(product.id);
    applyFilter(activeCategory);
  });
  cardActions.append(hideButton);

  card.append(...parts, price, stock, cardActions);
  return card;
}

function createEmptyState(message, withReset = false) {
  const wrap = document.createElement("div");
  wrap.classList.add("empty-state");

  const text = document.createElement("p");
  text.textContent = message;
  wrap.append(text);

  if (withReset) {
    const reset = document.createElement("button");
    reset.type = "button";
    reset.classList.add("ghost-button");
    reset.textContent = "Tampilkan kembali";
    reset.addEventListener("click", () => {
      hiddenIds.clear();
      applyFilter(activeCategory);
    });
    wrap.append(reset);
  }
  return wrap;
}

function updateFeaturedSummary(items) {
  if (!produkUnggulan) return;
  const names = items.filter((item) => item.featured).map((item) => item.name);
  produkUnggulan.textContent = names.length === 0
    ? "Tidak ada produk unggulan pada daftar ini."
    : `Produk unggulan: ${names.join(", ")}.`;
}

function renderProducts(items) {
  if (!produkGrid) return;
  produkGrid.replaceChildren();

  if (items.length === 0) {
    const allHidden = hiddenIds.size > 0 &&
      products.some((p) => hiddenIds.has(p.id) &&
        (activeCategory === "Semua" || p.category === activeCategory));

    let message;
    if (products.length === 0) message = "Belum ada produk pada data JSON.";
    else if (allHidden) message = "Semua produk pada tampilan ini sedang disembunyikan.";
    else message = `Belum ada produk pada kategori ${activeCategory}.`;

    produkGrid.append(createEmptyState(message, allHidden));
    if (produkRingkasan) produkRingkasan.textContent = "0 produk ditemukan.";
    return;
  }

  items.forEach((product) => produkGrid.append(createProductCard(product)));
  if (produkRingkasan) {
    produkRingkasan.textContent = `${items.length} produk ditampilkan.`;
  }
}

function renderPriceTable(items) {
  if (!produkTabelBody) return;
  produkTabelBody.replaceChildren();

  const addMessageRow = (message) => {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 4;
    cell.textContent = message;
    row.append(cell);
    produkTabelBody.append(row);
  };

  if (items.length === 0) {
    addMessageRow("Belum ada data harga.");
    return;
  }

  items.forEach((product) => {
    const row = document.createElement("tr");

    const nameCell = document.createElement("th");
    nameCell.scope = "row";
    nameCell.textContent = product.name;
    row.append(nameCell);

    [product.category, product.stock].forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.append(cell);
    });

    const priceCell = document.createElement("td");
    priceCell.classList.add("price-cell");
    priceCell.textContent = formatRupiah(
      getFinalPrice(product.price, product.discountPercent)
    );
    row.append(priceCell);
    produkTabelBody.append(row);
  });
}

function applyFilter(category) {
  activeCategory = category;
  if (!isLoaded) return; // kategori tersimpan, dipakai setelah data masuk

  const filtered = products.filter(
    (product) =>
      !hiddenIds.has(product.id) &&
      (category === "Semua" || product.category === category)
  );

  renderProducts(filtered);

  if (products.length === 0) {
    setStatus("empty", "Request berhasil, tetapi data produk kosong.");
  } else if (filtered.length === 0) {
    const hiddenCount = products.filter(
      (p) => hiddenIds.has(p.id) && (category === "Semua" || p.category === category)
    ).length;
    setStatus(
      "empty",
      hiddenCount > 0
        ? "Semua produk pada tampilan ini sedang disembunyikan."
        : `Belum ada produk pada kategori ${category}.`
    );
  } else if (category === "Semua") {
    setStatus("success", `${filtered.length} dari ${products.length} produk ditampilkan.`);
  } else {
    setStatus("success", `Kategori ${category}: ${filtered.length} produk ditampilkan.`);
  }
}

async function loadProducts() {
  if (!produkGrid) return;

  isLoaded = false;
  produkGrid.setAttribute("aria-busy", "true");
  setStatus("loading", "Memuat data produk...");

  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) {
      throw new Error(`HTTP status ${response.status} (${response.statusText || "Not Found"})`);
    }

    products = validateProducts(await response.json());
    isLoaded = true;

    renderPriceTable(products);
    updateFeaturedSummary(products);
    applyFilter(activeCategory);
  } catch (error) {
    products = [];
    isLoaded = false;

    produkGrid.replaceChildren();
    if (produkRingkasan) produkRingkasan.textContent = "Data produk gagal dimuat.";
    if (produkUnggulan) produkUnggulan.textContent = "-";
    if (produkTabelBody) {
      produkTabelBody.replaceChildren();
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 4;
      cell.textContent = "Data harga gagal dimuat.";
      row.append(cell);
      produkTabelBody.append(row);
    }

    const hint = location.protocol === "file:"
      ? " Buka lewat server lokal (misalnya Live Server), bukan file://."
      : "";
    setStatus("error", `Gagal memuat produk: ${error.message}.${hint}`);

    const retry = document.createElement("button");
    retry.type = "button";
    retry.classList.add("ghost-button");
    retry.textContent = "Coba lagi";
    retry.addEventListener("click", loadProducts);
    produkGrid.append(retry);
  } finally {
    produkGrid.setAttribute("aria-busy", "false");
  }
}

tombolFilter.forEach((button) => {
  button.addEventListener("click", (event) => {
    const activeBtn = event.currentTarget;
    tombolFilter.forEach((item) => {
      item.classList.remove("is-active");
      item.setAttribute("aria-pressed", "false");
    });
    activeBtn.classList.add("is-active");
    activeBtn.setAttribute("aria-pressed", "true");
    applyFilter(activeBtn.dataset.filter ?? "Semua");
  });
});

loadProducts();