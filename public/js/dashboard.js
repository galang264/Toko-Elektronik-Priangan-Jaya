/* Frontend Toko Elektronik Priangan Jaya
 * Berkomunikasi dengan Express REST API yang tersedia di prefix /api.
 * Tidak ada kredensial Supabase di browser; koneksi database tetap berada di backend.
 */
const token = localStorage.getItem('token');
let currentUser = null;

try {
  currentUser = JSON.parse(localStorage.getItem('user') || 'null');
} catch {
  currentUser = null;
}

if (!token || !currentUser) window.location.replace('/login.html');

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const pageContent = $('#pageContent');
const formDialog = $('#formDialog');
const receiptDialog = $('#receiptDialog');
const dialogForm = $('#dialogForm');

let dialogHandler = null;
let activeView = 'dashboard';
let productCache = [];
let supplierCache = [];
let transactionCache = [];
let purchaseItems = [];
let cart = [];
let pendingTransactionId = sessionStorage.getItem('pendingPaymentId') || null;
let pendingTransactionTotal = Number(sessionStorage.getItem('pendingPaymentTotal') || 0);

const iconPaths = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="5" rx="1.3"/><rect x="14" y="12" width="7" height="9" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/>',
  box: '<path d="m12 3 8.5 4.5v9L12 21l-8.5-4.5v-9L12 3Z"/><path d="m3.8 7.7 8.2 4.5 8.2-4.5M12 12.2V21M7.5 5.4l8.6 4.7"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  truck: '<path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z"/><circle cx="7.5" cy="18.5" r="1.5"/><circle cx="17.5" cy="18.5" r="1.5"/>',
  'shopping-cart': '<circle cx="9" cy="20" r="1"/><circle cx="19" cy="20" r="1"/><path d="M2 3h2l2.6 12.2a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 1.9-1.4L22 9H5"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-5 5"/>',
  headphones: '<path d="M3 14v-3a9 9 0 0 1 18 0v3"/><path d="M5 14h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3v-2a2 2 0 0 1 2-2ZM19 14h-2a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1a3 3 0 0 0 3-3v-2a2 2 0 0 0-2-2Z"/>',
  logout: '<path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m18 6-12 12M6 6l12 12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  package: '<path d="m12 3 8 4v10l-8 4-8-4V7l8-4Z"/><path d="m4 7 8 4 8-4M12 11v10"/>',
  wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18M16 15h2"/><path d="M6 5V3h12v2"/>',
  alert: '<path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20h15.8a2 2 0 0 0 1.7-2.5L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  printer: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6zM18 12h.01"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  receipt: '<path d="M4 3h16v18l-3-2-3 2-3-2-3 2-4-2V3Z"/><path d="M8 8h8M8 12h8M8 16h4"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${iconPaths[name] || iconPaths.box}</svg>`;
}

$$('[data-icon]').forEach((el) => {
  el.innerHTML = icon(el.dataset.icon);
});

const rupiah = (value) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const number = (value) => new Intl.NumberFormat('id-ID').format(Number(value || 0));

const safe = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));

const initials = (value) =>
  String(value || 'PJ')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'PJ';

const dateText = (value) =>
  value
    ? new Date(value).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const monthNow = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

async function api(path, options = {}) {
  if (window.PJ_CONFIG?.demoMode === true) {
    return window.PJDemoStore.request(path, options);
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (response.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.replace('/login.html');
    throw new Error('Sesi berakhir. Silakan masuk kembali.');
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => ({}))
    : await response.text();

  if (!response.ok) {
    throw new Error(data?.message || data || 'Permintaan gagal.');
  }

  return data;
}


async function apiUpload(path, formData, method = 'POST') {
    const response = await fetch(`/api${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${token}`
        },
        body: formData
    });

    if (response.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.replace('/login.html');
        throw new Error('Sesi berakhir. Silakan masuk kembali.');
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.message || 'Upload produk gagal.');
    }

    return data;
}


async function loadWarrantyImage(garansiId) {
  const response = await fetch(`/api/garansi/${garansiId}/bukti`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (response.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.replace('/login.html');
    throw new Error('Sesi berakhir. Silakan masuk kembali.');
  }

  if (!response.ok) {
    throw new Error('Foto bukti kerusakan gagal dimuat.');
  }

  const blob = await response.blob();

  return URL.createObjectURL(blob);
}

function toast(message, type = 'success') {
  const region = $('#toastRegion');
  const item = document.createElement('div');
  item.className = `toast ${type === 'error' ? 'error' : 'success'}`;
  item.textContent = message;
  region.appendChild(item);
  window.setTimeout(() => item.remove(), 3800);
}

function setLoading(message = 'Memuat data...') {
  pageContent.innerHTML = `<div class="page-loading"><span class="spinner"></span><span>${safe(message)}</span></div>`;
}

function pageTitle(title, description, action = '') {
  return `
    <div class="page-heading">
      <div>
        <span class="eyebrow">TOKO ELEKTRONIK PRIANGAN JAYA</span>
        <h1>${title}</h1>
        <p>${description}</p>
      </div>
      ${action ? `<div class="heading-actions">${action}</div>` : ''}
    </div>
  `;
}

function emptyState(title, description) {
  return `
    <div class="empty-state">
      <strong>${safe(title)}</strong>
      <p>${safe(description)}</p>
    </div>
  `;
}

function statusBadge(status) {
  const value = String(status || '').toLowerCase();
  const type = ['lunas', 'aktif', 'berhasil'].includes(value)
    ? 'status-success'
    : ['pending'].includes(value)
      ? 'status-warning'
      : ['batal', 'diklaim', 'kadaluarsa'].includes(value)
        ? 'status-danger'
        : 'status-neutral';

  return `<span class="status-pill ${type}">${safe(status || '—')}</span>`;
}

function setUserHeader() {
  $('#userName').textContent = currentUser?.nama || 'Pengguna';
  $('#userRole').textContent = currentUser?.role || 'akun';
  $('#userAvatar').textContent = initials(currentUser?.nama);
  $('#todayDate').textContent = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  $('#currentYear').textContent = new Date().getFullYear();

  $$('.nav-link').forEach((link) => {
    const roles = link.dataset.roles;
    if (roles && !roles.split(',').includes(currentUser?.role)) {
      link.hidden = true;
    }
  });
}

function openDialog({ title, eyebrow = 'FORM DATA', fields, submitText = 'Simpan data', onSubmit }) {
  $('#dialogTitle').textContent = title;
  $('#dialogEyebrow').textContent = eyebrow;
  $('#dialogFields').innerHTML = fields;
  $('#dialogSubmit').textContent = submitText;
  dialogHandler = onSubmit;
  formDialog.showModal();
}

$$('[data-close-dialog]').forEach((button) =>
  button.addEventListener('click', () => button.closest('dialog')?.close())
);

dialogForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!dialogHandler) return;
  const button = $('#dialogSubmit');
  button.disabled = true;

  try {
    await dialogHandler(Object.fromEntries(new FormData(dialogForm)));
    formDialog.close();
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    button.disabled = false;
  }
});

function updateNavigation(view) {
  $$('.nav-link').forEach((link) => link.classList.toggle('active', link.dataset.view === view));
  const active = $(`.nav-link[data-view="${view}"]`);
  $('#pageCrumb').textContent = active?.querySelector('span:last-child')?.textContent || 'Ringkasan';
  activeView = view;
}

async function showView(view) {
  const link = $(`.nav-link[data-view="${view}"]`);
  if (!link || link.hidden) view = 'dashboard';
  updateNavigation(view);
  $('#sidebar').classList.remove('open');
  $('.mobile-backdrop')?.classList.remove('show');
  setLoading();

  try {
    const renderers = {
      dashboard: renderDashboard,
      produk: renderProduk,
      supplier: renderSupplier,
      pengadaan: renderPengadaan,
      karyawan: renderKaryawan,
      kasir: renderKasir,
      riwayat: renderRiwayat,
      garansi: renderGaransi,
      laporan: renderLaporan,
    };
    await renderers[view]();
  } catch (error) {
    pageContent.innerHTML = `
      <div class="panel">
        <div class="panel-body">
          ${emptyState('Data belum dapat ditampilkan', error.message)}
          <button class="button button-soft" id="retryButton">Coba lagi</button>
        </div>
      </div>
    `;
    $('#retryButton')?.addEventListener('click', () => showView(activeView));
  }
}

async function renderDashboard() {
  const products = await api('/produk');
  productCache = Array.isArray(products) ? products : [];

  const stockUnits = productCache.reduce((total, item) => total + Number(item.stok || 0), 0);
  const lowStock = productCache.filter((item) => Number(item.stok || 0) <= 5);
  const outOfStock = productCache.filter((item) => Number(item.stok || 0) === 0).length;


  const stockRows = productCache
    .slice()
    .sort((a, b) => Number(a.stok) - Number(b.stok))
    .slice(0, 6);

  pageContent.innerHTML = `
    
    ${pageTitle(`Selamat datang, ${safe(currentUser.nama || 'Pengguna')}!`, 'Berikut ringkasan inventaris dan kondisi persediaan toko hari ini.')}
    <div class="stats-grid">
      <article class="stat-card">
        <div class="stat-top"><span>Total jenis produk</span><span class="stat-icon blue">${icon('box')}</span></div>
        <strong class="stat-value">${number(productCache.length)}</strong>
        <span class="stat-note">Produk tercatat dalam katalog</span>
      </article>
      <article class="stat-card">
        <div class="stat-top"><span>Total unit persediaan</span><span class="stat-icon green">${icon('package')}</span></div>
        <strong class="stat-value">${number(stockUnits)}</strong>
        <span class="stat-note">Akumulasi stok seluruh produk</span>
      </article>
      <article class="stat-card">
        <div class="stat-top"><span>Stok perlu perhatian</span><span class="stat-icon orange">${icon('alert')}</span></div>
        <strong class="stat-value">${number(lowStock.length)}</strong>
        <span class="stat-note">Produk dengan stok 5 unit atau kurang</span>
      </article>
      <article class="stat-card">
        <div class="stat-top"><span>Produk habis</span><span class="stat-icon red">${icon('alert')}</span></div>
        <strong class="stat-value">${number(outOfStock)}</strong>
        <span class="stat-note">Produk dengan stok 0 unit</span>
      </article>
    </div>
    <div class="dashboard-grid" style="grid-template-columns: 1fr;">
      <section class="panel">
        <div class="panel-head">
          <div><h2>Perhatian persediaan</h2><p>Produk dengan jumlah stok terendah</p></div>
          <button class="text-link" data-go="produk">Lihat semua produk →</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Produk</th>
                <th>Kategori</th>
                <th>Harga</th>
                <th>Stok</th>
                <th>Kondisi</th>
              </tr>
            </thead>
            <tbody>
              ${
                stockRows.length
                  ? stockRows
                      .map(
                        (item) => `
                          <tr>
                            <td class="product-name">${safe(item.nama_produk)}<span class="product-sub">ID #${safe(item.ID_produk)}</span></td>
                            <td>${safe(item.kategori || '—')}</td>
                            <td>${rupiah(item.harga)}</td>
                            <td class="stock-cell ${Number(item.stok) <= 5 ? 'stock-low' : 'stock-ok'}">${number(item.stok)}</td>
                            <td>${Number(item.stok) === 0 ? statusBadge('Habis') : Number(item.stok) <= 5 ? statusBadge('Menipis') : statusBadge('Aman')}</td>
                          </tr>
                        `
                      )
                      .join('')
                  : `<tr><td colspan="5" class="table-empty">Belum ada data produk.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
    <div class="notice" style="margin-top:17px">
      ${window.PJ_CONFIG?.demoMode ? 'Mode pratinjau aktif. Data contoh dan perubahan tersimpan di browser ini saja, bukan di database Supabase.' : 'Ringkasan menggunakan data dari REST API backend.'}
    </div>
  `;
}

async function loadProducts() {
  const data = await api('/produk');
  productCache = Array.isArray(data) ? data : [];
  return productCache;
}

async function renderProduk() {
    const products = await loadProducts();

    const canManage = ['owner', 'karyawan'].includes(currentUser.role);
    const canBuy = currentUser.role === 'pelanggan';

    const orders = canBuy ? await api('/transaksi') : [];

    const action = canManage
        ? `<button class="button button-primary" id="addProductButton">
              ${icon('plus')} Tambah produk
           </button>`
        : '';

    pageContent.innerHTML = `
        ${pageTitle(
            'Katalog Produk',
            'Temukan berbagai produk elektronik pilihan.',
            action
        )}

        <div class="toolbar">
            <label class="search-box">
                ${icon('search')}
                <input
                    id="productSearch"
                    type="search"
                    placeholder="Cari produk..."
                >
            </label>

            <span class="toolbar-meta" id="productCount">
                ${number(products.length)} produk
            </span>
        </div>

        <div id="productCardGrid" style="
            display:grid;
            grid-template-columns:repeat(auto-fill,minmax(230px,1fr));
            gap:22px;
        ">
            ${productCards(products, canManage, canBuy)}
        </div>

        ${canBuy ? `
            <section class="panel" style="margin-top:24px">
                <div class="panel-head">
                    <div>
                        <h2>Keranjang Belanja</h2>
                        <p id="customerCartCount">0 item</p>
                    </div>
                </div>

                <div class="panel-body" id="customerCartLines"></div>

                <div class="panel-body">
                    <div class="cart-total">
                        <span>Total belanja</span>
                        <strong id="customerCartTotal">${rupiah(0)}</strong>
                    </div>

<<<<<<< HEAD
                    <button
                        class="button button-primary"
                        id="customerCheckoutButton"
                        disabled>
=======
                    <button class="button button-primary"
                        id="customerCheckoutButton" disabled>
>>>>>>> ca7dbe3 (Update checkout pelanggan dan metode pembayaran)
                        Checkout
                    </button>
                </div>
            </section>

            <section class="panel" style="margin-top:20px">
                <div class="panel-head">
                    <div>
                        <h2>Pesanan Saya</h2>
                        <p>Riwayat pembelian Anda</p>
                    </div>
                </div>

                <div class="table-wrap">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>ID Pesanan</th>
                                <th>Total</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${orders.length
                                ? orders.map(order => `
                                    <tr>
                                        <td>#${safe(order.ID_transaksi)}</td>
                                        <td>${rupiah(order.total_harga)}</td>
                                        <td>${statusBadge(order.status)}</td>
                                    </tr>
                                `).join('')
                                : `<tr><td colspan="3">Belum ada pesanan.</td></tr>`
                            }
                        </tbody>
                    </table>
                </div>
            </section>
        ` : ''}
    `;

    $('#productSearch').addEventListener('input', (event) => {
        const keyword = event.target.value.toLowerCase();

        const filtered = productCache.filter(item =>
            `${item.nama_produk} ${item.kategori || ''}`
                .toLowerCase()
                .includes(keyword)
        );

        $('#productCardGrid').innerHTML =
            productCards(filtered, canManage, canBuy);

        $('#productCount').textContent =
            `${number(filtered.length)} produk`;
    });

    $('#addProductButton')?.addEventListener('click', () => productDialog());

    if (canBuy) {
        renderCustomerCart();

        $('#customerCheckoutButton').addEventListener(
            'click',
            placeCustomerOrder
        );
    }
}


function getCartQuantity(produkId) {
    const item = cart.find(
        x => Number(x.produkId) === Number(produkId)
    );

    return item ? Number(item.jumlah) : 0;
}

function renderProductCartControl(item) {
    const id = Number(item.ID_produk);
    const stok = Number(item.stok);
    const jumlah = getCartQuantity(id);

    if (stok <= 0) {
        return `
            <button class="button button-primary" disabled
                style="opacity:.45;cursor:not-allowed">
                Stok Habis
            </button>
        `;
    }

    if (jumlah === 0) {
        return `
            <button type="button"
                class="button button-primary"
                data-action="add-cart"
                data-id="${id}">
                Tambah ke Keranjang
            </button>
        `;
    }

    return `
        <div style="
            display:flex;
            align-items:center;
            justify-content:space-between;
            width:100%;
            gap:10px;
        ">
            <span style="font-size:12px;color:#64748b;font-weight:600">
                Jumlah
            </span>

            <div style="
                display:flex;
                align-items:center;
                gap:14px;
                border:1px solid #e2e8f0;
                border-radius:9px;
                padding:5px 10px;
            ">
                <button type="button"
                    class="mini-button"
                    data-action="decrease-cart"
                    data-id="${id}"
                    style="font-size:18px">
                    −
                </button>

                <strong style="min-width:18px;text-align:center">
                    ${jumlah}
                </strong>

                <button type="button"
                    class="mini-button"
                    data-action="add-cart"
                    data-id="${id}"
                    ${jumlah >= stok ? 'disabled' : ''}
                    style="font-size:18px">
                    +
                </button>
            </div>
        </div>
    `;
}

function syncProductQuantityUI(produkId) {
    const product = productCache.find(
        item => Number(item.ID_produk) === Number(produkId)
    );

    if (!product) return;

    document.querySelectorAll('article[data-id]').forEach(card => {
        if (Number(card.dataset.id) !== Number(produkId)) return;

        const control = card.querySelector('.product-cart-control');

        if (control) {
            control.innerHTML = renderProductCartControl(product);
        }
    });

    const qtyValue = document.querySelector('#qtyValue');

    if (
        qtyValue &&
        Number(document.querySelector('#productDetailModal')?.dataset.id)
            === Number(produkId)
    ) {
        qtyValue.textContent = getCartQuantity(produkId);
    }
}

async function changeCartQuantity(produkId, perubahan) {
    const product = productCache.find(
        item => Number(item.ID_produk) === Number(produkId)
    );

    if (!product) return;

    if (
        pendingTransactionId &&
        currentUser.role !== 'pelanggan'
    ) {
        toast(
            `Selesaikan pembayaran transaksi #${pendingTransactionId} terlebih dahulu.`,
            'error'
        );
        return;
    }

    const existing = cart.find(
        item => Number(item.produkId) === Number(produkId)
    );

    const jumlahSekarang = existing ? Number(existing.jumlah) : 0;
    const jumlahBaru = jumlahSekarang + perubahan;

    if (jumlahBaru > Number(product.stok)) {
        toast(`Stok ${product.nama_produk} tidak mencukupi.`, 'error');
        return;
    }

    if (jumlahBaru <= 0) {
        if (existing) {
            const index = cart.indexOf(existing);
            cart.splice(index, 1);
        }
    } else if (existing) {
        existing.jumlah = jumlahBaru;
    } else {
        cart.push({
            produkId: Number(produkId),
            nama_produk: product.nama_produk,
            harga: Number(product.harga),
            jumlah: jumlahBaru
        });
    }

    if (currentUser.role === 'pelanggan') {
        renderCustomerCart();
    } else {
        renderCart();
    }

    syncProductQuantityUI(produkId);
}



function productCards(items, canManage = true, canBuy = false) {
    if (!items.length) {
        return `
            <div class="empty-state">
                <strong>Produk tidak ditemukan</strong>
                <p>Coba gunakan kata kunci lain.</p>
            </div>
        `;
    }

    const tersedia = items.filter(item => Number(item.stok) > 0);
    const habis = items.filter(item => Number(item.stok) <= 0);

    const renderCard = (item, soldOut = false) => {
        return `
            <article
                onclick="if (!event.target.closest('button')) openProductDetail(this)"
                data-id="${safe(item.ID_produk)}"
                data-name="${safe(item.nama_produk)}"
                data-category="${safe(item.kategori || 'Elektronik')}"
                data-description="${safe(item.deskripsi || 'Belum ada deskripsi produk.')}"
                data-price="${safe(rupiah(item.harga))}"
                data-stock="${safe(number(item.stok))}"
                data-image="${safe(item.gambar || '')}"
                data-soldout="${soldOut}"
                data-canbuy="${canBuy}"
                style="
                    background:white;
                    border:1px solid #e8eaf0;
                    border-radius:14px;
                    overflow:hidden;
                    box-shadow:0 4px 14px rgba(0,0,0,.05);
                    display:flex;
                    flex-direction:column;
                    width:100%;
                    min-width:0;
                    box-sizing:border-box;
                    cursor:pointer;
                    transition:transform .2s,box-shadow .2s;
                "
                onmouseover="this.style.transform='translateY(-4px)';this.style.boxShadow='0 10px 25px rgba(0,0,0,.10)'"
                onmouseout="this.style.transform='';this.style.boxShadow='0 4px 14px rgba(0,0,0,.05)'"
            >
                <div style="
                    height:190px;
                    background:#f6f7fa;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    padding:15px;
                    position:relative;
                    overflow:hidden;
                    box-sizing:border-box;
                ">
                    ${item.gambar ? `
                        <img
                            src="${safe(item.gambar)}"
                            alt="${safe(item.nama_produk)}"
                            style="
                                width:100%;
                                height:100%;
                                object-fit:contain;
                                ${soldOut ? 'filter:grayscale(100%);opacity:.4;' : ''}
                            "
                        >
                    ` : `
                        <div style="text-align:center;color:#9ca3af">
                            ${icon('package')}
                            <p style="font-size:12px">Foto belum tersedia</p>
                        </div>
                    `}

                    ${soldOut ? `
                        <div style="
                            position:absolute;
                            inset:0;
                            background:rgba(15,23,42,.38);
                            display:flex;
                            align-items:center;
                            justify-content:center;
                        ">
                            <span style="
                                background:#dc2626;
                                color:white;
                                font-size:17px;
                                font-weight:800;
                                letter-spacing:2px;
                                padding:11px 23px;
                                border:2px solid white;
                                border-radius:5px;
                                transform:rotate(-8deg);
                            ">SOLD OUT</span>
                        </div>
                    ` : ''}
                </div>

                <div style="
                    padding:16px;
                    display:flex;
                    flex-direction:column;
                    flex:1;
                    gap:9px;
                    box-sizing:border-box;
                ">
                    <span style="font-size:12px;color:#64748b">
                        ${safe(item.kategori || 'Elektronik')}
                    </span>

                    <strong style="font-size:16px;color:#1e293b">
                        ${safe(item.nama_produk)}
                    </strong>

                    <p style="
                        font-size:12px;
                        color:#64748b;
                        line-height:1.6;
                        height:38px;
                        margin:0;
                        overflow:hidden;
                        display:-webkit-box;
                        -webkit-line-clamp:2;
                        -webkit-box-orient:vertical;
                        text-overflow:ellipsis;
                    ">${safe(item.deskripsi || 'Belum ada deskripsi produk.')}</p>

                    <strong style="
                        font-size:19px;
                        color:${soldOut ? '#94a3b8' : '#1d4ed8'};
                    ">${rupiah(item.harga)}</strong>

                    <span style="
                        font-size:12px;
                        color:${soldOut ? '#dd5d5d' : '#64748b'};
                        font-weight:${soldOut ? '700' : '400'};
                    ">
                        ${soldOut ? 'Stok habis' : `Stok: ${number(item.stok)} unit`}
                    </span>

                    <div style="
                        display:flex;
                        gap:8px;
                        align-items:center;
                        margin-top:auto;
                        padding-top:8px;
                        flex-wrap:wrap;
                    ">
                        ${canManage ? `
                            <button class="mini-button"
                                data-action="edit-product"
                                data-id="${safe(item.ID_produk)}">
                                Ubah
                            </button>

                            <button class="mini-button danger"
                                data-action="delete-product"
                                data-id="${safe(item.ID_produk)}">
                                Hapus
                            </button>
                        ` : ''}

                        ${canBuy ? `
                            <div class="product-cart-control" style="width:100%">
                                ${renderProductCartControl(item)}
                            </div>
                        ` : ''}
                    </div>
                </div>
            </article>
        `;
    };

    const renderGrid = (data, soldOut = false) => `
        <div style="
            display:grid;
            grid-template-columns:repeat(auto-fill,minmax(min(260px,100%),1fr));
            gap:20px;
            width:100%;
            min-width:0;
        ">
            ${data.map(item => renderCard(item, soldOut)).join('')}
        </div>
    `;

    return `
        <div style="
            display:flex;
            flex-direction:column;
            gap:28px;
            width:100%;
            min-width:0;
            grid-column:1 / -1;
        ">
            ${tersedia.length ? `
                <section style="width:100%;min-width:0">
                    <h3 style="
                        font-size:18px;
                        color:#1e293b;
                        margin:0 0 15px;
                    ">
                        Produk Tersedia
                        <span style="font-size:13px;color:#64748b;font-weight:400">
                            (${tersedia.length})
                        </span>
                    </h3>
                    ${renderGrid(tersedia)}
                </section>
            ` : ''}

            ${habis.length ? `
                <section style="width:100%;min-width:0">
                    <h3 style="
                        font-size:18px;
                        color:#dc2626;
                        margin:0 0 15px;
                    ">
                        Produk Habis
                        <span style="font-size:13px;color:#64748b;font-weight:400">
                            (${habis.length})
                        </span>
                    </h3>
                    ${renderGrid(habis, true)}
                </section>
            ` : ''}
        </div>
    `;
}


function openProductDetail(card) {
    document.getElementById('productDetailModal')?.remove();

    const id = Number(card.dataset.id);
    const name = card.dataset.name;
    const category = card.dataset.category;
    const description = card.dataset.description;
    const price = card.dataset.price;
    const stock = Number(card.dataset.stock);
    const image = card.dataset.image;
    const soldOut = card.dataset.soldout === 'true';
    const canBuy = card.dataset.canbuy === 'true';

    const modal = document.createElement('div');
    modal.id = 'productDetailModal';
    modal.dataset.id = id;

    modal.style.cssText = `
        position:fixed;
        inset:0;
        z-index:99999;
        background:rgba(15,23,42,.65);
        display:flex;
        align-items:center;
        justify-content:center;
        padding:20px;
        backdrop-filter:blur(5px);
    `;

    modal.innerHTML = `
        <div style="
            background:white;
            width:100%;
            max-width:800px;
            max-height:90vh;
            overflow-y:auto;
            border-radius:20px;
            position:relative;
            box-shadow:0 25px 70px rgba(0,0,0,.25);
        ">
            <button id="closeProductDetail" style="
                position:absolute;
                right:18px;
                top:18px;
                z-index:2;
                width:38px;
                height:38px;
                border:none;
                border-radius:50%;
                background:white;
                color:#334155;
                font-size:23px;
                cursor:pointer;
                box-shadow:0 2px 10px rgba(0,0,0,.12);
            ">&times;</button>

            <div style="
                display:grid;
                grid-template-columns:1fr 1fr;
                gap:26px;
                padding:32px;
            ">
                <div style="
                    min-height:300px;
                    background:#f6f7fa;
                    border-radius:15px;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    overflow:hidden;
                    position:relative;
                ">
                    ${image ? `
                        <img src="${image}" alt="${name}" style="
                            width:100%;
                            height:300px;
                            object-fit:contain;
                            padding:15px;
                            box-sizing:border-box;
                            ${soldOut ? 'filter:grayscale(100%);opacity:.45;' : ''}
                        ">
                    ` : `
                        <div style="color:#94a3b8;text-align:center">
                            ${icon('package')}
                            <p>Foto belum tersedia</p>
                        </div>
                    `}

                    ${soldOut ? `
                        <span style="
                            position:absolute;
                            background:#dc2626;
                            color:white;
                            padding:9px 18px;
                            font-weight:800;
                            letter-spacing:2px;
                            transform:rotate(-8deg);
                        ">SOLD OUT</span>
                    ` : ''}
                </div>

                <div style="
                    display:flex;
                    flex-direction:column;
                    justify-content:center;
                    gap:14px;
                ">
                    <span style="color:#64748b;font-size:13px">
                        ${category}
                    </span>

                    <h2 style="
                        color:#1e293b;
                        font-size:25px;
                        line-height:1.4;
                        margin:0;
                    ">${name}</h2>

                    <p style="
                        color:#64748b;
                        font-size:13px;
                        line-height:1.8;
                        margin:0;
                        white-space:pre-line;
                    ">${description}</p>

                    <div style="
                        font-size:26px;
                        font-weight:800;
                        color:#1d4ed8;
                    ">${price}</div>

                    <div style="
                        font-size:13px;
                        color:${soldOut ? '#dc2626' : '#64748b'};
                        font-weight:600;
                    ">
                        ${soldOut ? 'Stok sedang habis' : `Stok tersedia: ${stock} unit`}
                    </div>

                    ${canBuy && !soldOut ? `
                        <div style="
                            display:flex;
                            align-items:center;
                            justify-content:space-between;
                            margin-top:5px;
                        ">
                            <strong style="font-size:14px;color:#334155">
                                Jumlah
                            </strong>

                            <div style="
                                display:flex;
                                align-items:center;
                                gap:15px;
                                border:1px solid #e2e8f0;
                                border-radius:9px;
                                padding:5px 10px;
                            ">
                                <button id="qtyMinus" type="button"
                                    style="
                                        border:none;
                                        background:none;
                                        font-size:21px;
                                        cursor:pointer;
                                        color:#334155;
                                    ">−</button>

                                <strong id="qtyValue" style="
                                    min-width:20px;
                                    text-align:center;
                                ">${getCartQuantity(id)}</strong>

                                <button id="qtyPlus" type="button"
                                    style="
                                        border:none;
                                        background:none;
                                        font-size:21px;
                                        cursor:pointer;
                                        color:#334155;
                                    ">+</button>
                            </div>
                        </div>
                    ` : ''}
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const closeModal = () => modal.remove();

    modal.querySelector('#closeProductDetail').onclick = closeModal;

    modal.addEventListener('click', event => {
        if (event.target === modal) closeModal();
    });

    const minus = modal.querySelector('#qtyMinus');
    const plus = modal.querySelector('#qtyPlus');

    if (minus && plus) {
        minus.onclick = async () => {
            await changeCartQuantity(id, -1);
        };

        plus.onclick = async () => {
            await changeCartQuantity(id, 1);
        };

        syncProductQuantityUI(id);
    }

    const escapeHandler = event => {
        if (event.key === 'Escape') {
            closeModal();
            document.removeEventListener('keydown', escapeHandler);
        }
    };

    document.addEventListener('keydown', escapeHandler);
}


function canBuyProductButton(card) {
    return Boolean(card.querySelector('[data-action="add-cart"]'));
}


function renderCustomerCart() {

    const container = $('#customerCartLines');

    if (!container) return;

    container.innerHTML = cart.length

        ? cart.map((item) => `

            <div class="cart-line">

                <div>
                    <strong>${safe(item.nama_produk)}</strong>

                    <small>
                        ${number(item.jumlah)} × ${rupiah(item.harga)}
                    </small>
                </div>

                <div>
                    <b>
                        ${rupiah(item.jumlah * item.harga)}
                    </b>

                    <button
                        type="button"
                        class="mini-button danger"
                        data-action="remove-cart"
                        data-id="${safe(item.produkId)}">
                        Hapus
                    </button>
                </div>

            </div>

        `).join('')

        : `
            <div class="cart-empty">
                ${icon('shopping-cart')}
                <p>Keranjang masih kosong.</p>
                Pilih produk untuk memulai pesanan.
            </div>
        `;

    const total = cart.reduce(
        (sum, item) => sum + item.jumlah * item.harga,
        0
    );

    const jumlahItem = cart.reduce(
        (sum, item) => sum + item.jumlah,
        0
    );

    $('#customerCartTotal').textContent = rupiah(total);

    $('#customerCartCount').textContent =
        `${number(jumlahItem)} item`;

    $('#customerCheckoutButton').disabled = cart.length === 0;

}


// Membuat pesanan pelanggan

function placeCustomerOrder() {
    if (!cart.length) return;

    const total = cart.reduce(
        (sum, item) => sum + item.jumlah * item.harga,
        0
    );

    openDialog({
        title: 'Checkout Pesanan',
        eyebrow: 'CHECKOUT ONLINE',
        submitText: 'Konfirmasi Pesanan',
        fields: `
            <div class="notice" style="margin-bottom:16px">
                Total belanja:
                <strong>${rupiah(total)}</strong>
            </div>

            <div class="field">
<<<<<<< HEAD
                <label for="nama_penerima">Nama penerima</label>
                <input
                    id="nama_penerima"
                    name="nama_penerima"
                    required
                    minlength="3"
=======
                <label>Nama penerima</label>
                <input name="nama_penerima" required minlength="3"
>>>>>>> ca7dbe3 (Update checkout pelanggan dan metode pembayaran)
                    placeholder="Nama lengkap penerima">
            </div>

            <div class="field">
<<<<<<< HEAD
                <label for="no_hp">Nomor HP</label>
                <input
                    id="no_hp"
                    name="no_hp"
                    type="tel"
                    required
                    minlength="8"
                    maxlength="20"
                    placeholder="Contoh: 081234567890">
            </div>

            <div class="field">
                <label for="alamat_pengiriman">Alamat lengkap</label>
                <textarea
                    id="alamat_pengiriman"
                    name="alamat_pengiriman"
                    required
                    minlength="10"
                    rows="3"
                    placeholder="Jalan, nomor rumah, kecamatan, kota, kode pos"></textarea>
            </div>

            <div class="field">
                <label for="metode_pembayaran">Metode pembayaran</label>
                <select
                    id="metode_pembayaran"
                    name="metode_pembayaran"
                    required>
=======
                <label>Nomor HP</label>
                <input name="no_hp" type="tel" required minlength="8"
                    maxlength="20" placeholder="081234567890">
            </div>

            <div class="field">
                <label>Alamat lengkap</label>
                <textarea name="alamat_pengiriman" required
                    minlength="10" rows="3"
                    placeholder="Jalan, nomor rumah, kecamatan, kota"></textarea>
            </div>

            <div class="field">
                <label>Metode pembayaran</label>
                <select name="metode_pembayaran" required>
>>>>>>> ca7dbe3 (Update checkout pelanggan dan metode pembayaran)
                    <option value="BCA">BCA</option>
                    <option value="BRI">BRI</option>
                    <option value="DANA">DANA</option>
                    <option value="OVO">OVO</option>
                    <option value="QRIS">QRIS</option>
                    <option value="COD">COD (Bayar di tempat)</option>
                </select>
            </div>

            <div class="cart-total">
                <span>Total pembayaran</span>
                <strong>${rupiah(total)}</strong>
            </div>
        `,

        onSubmit: async (data) => {
<<<<<<< HEAD
=======
            const metode = data.metode_pembayaran;

>>>>>>> ca7dbe3 (Update checkout pelanggan dan metode pembayaran)
            const order = await api('/transaksi', {
                method: 'POST',
                body: {
                    items: cart.map((item) => ({
                        produkId: item.produkId,
                        jumlah: item.jumlah
                    })),
<<<<<<< HEAD

                    nama_penerima: data.nama_penerima.trim(),
                    no_hp: data.no_hp.trim(),
                    alamat_pengiriman: data.alamat_pengiriman.trim(),
                    metode_pembayaran: data.metode_pembayaran
=======
                    nama_penerima: data.nama_penerima.trim(),
                    no_hp: data.no_hp.trim(),
                    alamat_pengiriman: data.alamat_pengiriman.trim(),
                    metode_pembayaran: metode
>>>>>>> ca7dbe3 (Update checkout pelanggan dan metode pembayaran)
                }
            });

            const orderId = order.ID_transaksi || order.id;

            if (!orderId) {
                throw new Error('ID pesanan tidak ditemukan.');
            }

            cart = [];

            toast(
<<<<<<< HEAD
                `Pesanan #${orderId} berhasil dibuat. Status pembayaran: pending.`
            );

            await showView('produk');
        }
    });
}

function productDialog(item = null) {
  const editing = Boolean(item);

  openDialog({
    title: editing ? 'Ubah produk' : 'Tambah produk baru',
    eyebrow: 'DATA INVENTARIS',
    submitText: editing ? 'Simpan perubahan' : 'Tambah produk',
    fields: `
      <div class="field">
        <label for="nama_produk">Nama produk</label>
        <input id="nama_produk" name="nama_produk" value="${safe(item?.nama_produk || '')}" required maxlength="120" placeholder="Contoh: Televisi LED 32 inci">
      </div>
      <div class="form-grid">
        <div class="field">
          <label for="kategori">Kategori</label>
          <input id="kategori" name="kategori" value="${safe(item?.kategori || '')}" placeholder="Contoh: Televisi">
        </div>
        <div class="field">
          <label for="harga">Harga jual (Rp)</label>
          <input id="harga" name="harga" type="number" min="0" step="1" value="${safe(item?.harga ?? '')}" required>
        </div>
      </div>
      <div class="field">
        <label for="stok">Jumlah stok</label>
        <input id="stok" name="stok" type="number" min="0" step="1" value="${safe(item?.stok ?? 0)}" required>
      </div>
    `,
    onSubmit: async (data) => {
      const body = {
        nama_produk: data.nama_produk.trim(),
        kategori: data.kategori.trim() || null,
        harga: Number(data.harga),
        stok: Number(data.stok),
      };

      if (
        !body.nama_produk ||
        !Number.isFinite(body.harga) ||
        body.harga < 0 ||
        !Number.isInteger(body.stok) ||
        body.stok < 0
      ) {
        throw new Error('Periksa kembali nama, harga, dan stok produk.');
      }

      await api(editing ? `/produk/${item.ID_produk}` : '/produk', {
        method: editing ? 'PUT' : 'POST',
        body,
      });

      toast(editing ? 'Produk berhasil diperbarui.' : 'Produk berhasil ditambahkan.');
      await showView('produk');
    },
  });
=======
                `Pesanan #${orderId} berhasil dibuat. Status: pending.`
            );

            await showView('produk');

            // Tampilkan QRIS simulasi setelah dialog checkout ditutup.
            if (metode === 'QRIS') {
                window.setTimeout(() => {
                    openDialog({
                        title: 'Pembayaran QRIS',
                        eyebrow: 'QRIS SIMULASI',
                        submitText: 'Tutup',
                        fields: `
                            <div style="text-align:center;padding:10px">
                                <p>Pesanan #${safe(orderId)}</p>

                                <h2 style="margin:12px 0">
                                    ${rupiah(total)}
                                </h2>

                                <div style="
                                    width:210px;
                                    height:210px;
                                    margin:16px auto;
                                    padding:12px;
                                    background:white;
                                    border:1px solid #ddd;
                                    border-radius:10px;
                                    display:grid;
                                    grid-template-columns:repeat(11,1fr);
                                    gap:3px;
                                ">
                                    ${Array.from({length:121}, (_, i) => {
                                        const x = i % 11;
                                        const y = Math.floor(i / 11);

                                        const finder =
                                            (x < 3 && y < 3) ||
                                            (x > 7 && y < 3) ||
                                            (x < 3 && y > 7);

                                        const dark = finder ||
                                            ((x * 7 + y * 11 + x * y) % 5 < 2);

                                        return `
                                            <span style="
                                                background:${dark ? '#111' : '#fff'};
                                                border-radius:1px;
                                            "></span>
                                        `;
                                    }).join('')}
                                </div>

                                <strong style="color:#d97706">
                                    QRIS DEMO / SIMULASI
                                </strong>

                                <p style="font-size:13px;color:#999;margin-top:10px">
                                    Gambar ini bukan kode QR pembayaran aktif
                                    dan tidak dapat dipindai untuk membayar.
                                </p>

                                <p style="font-size:13px;margin-top:12px">
                                    Status pesanan:
                                    <strong>MENUNGGU PEMBAYARAN</strong>
                                </p>

                                <p style="font-size:12px;color:#999">
                                    Pembayaran akan dikonfirmasi oleh karyawan.
                                </p>
                            </div>
                        `,
                        onSubmit: async () => {}
                    });
                }, 300);
            }
        }
    });
}


function productDialog(item = null) {
    const editing = Boolean(item);

    openDialog({
        title: editing ? 'Ubah produk' : 'Tambah produk baru',
        eyebrow: 'DATA INVENTARIS',
        submitText: editing ? 'Simpan perubahan' : 'Tambah produk',

        fields: `
            <div class="field">
                <label>Nama produk</label>
                <input name="nama_produk"
                    value="${safe(item?.nama_produk || '')}"
                    required maxlength="120"
                    placeholder="Nama produk">
            </div>

            <div class="form-grid">
                <div class="field">
                    <label>Kategori</label>
                    <input name="kategori"
                        value="${safe(item?.kategori || '')}"
                        placeholder="Kategori produk">
                </div>

                <div class="field">
                    <label>Harga jual (Rp)</label>
                    <input name="harga" type="number"
                        min="0" step="1"
                        value="${safe(item?.harga ?? '')}" required>
                </div>
            </div>

            <div class="field">
                <label>Jumlah stok</label>
                <input name="stok" type="number"
                    min="0" step="1"
                    value="${safe(item?.stok ?? 0)}" required>
            </div>

            <div class="field">
                <label>Deskripsi produk</label>
                <textarea name="deskripsi" rows="3"
                    placeholder="Jelaskan spesifikasi dan informasi produk...">${safe(item?.deskripsi || '')}</textarea>
            </div>

            <div class="field">
                <label>Foto produk</label>
                <input type="file" name="gambar"
                    id="productImageInput"
                    accept="image/jpeg,image/png,image/webp">

                <small>Format JPG, PNG, WEBP. Maksimal 5 MB.</small>

                <div style="margin-top:12px">
                    <img id="productImagePreview"
                        src="${safe(item?.gambar || '')}"
                        style="
                            width:140px;
                            height:120px;
                            object-fit:contain;
                            border-radius:10px;
                            border:1px solid #ddd;
                            ${item?.gambar ? '' : 'display:none;'}
                        ">
                </div>
            </div>
        `,

        onSubmit: async (data) => {
            const body = {
                nama_produk: data.nama_produk.trim(),
                kategori: data.kategori.trim(),
                harga: Number(data.harga),
                stok: Number(data.stok),
                deskripsi: data.deskripsi.trim()
            };

            if (
                !body.nama_produk ||
                !Number.isFinite(body.harga) ||
                body.harga < 0 ||
                !Number.isInteger(body.stok) ||
                body.stok < 0
            ) {
                throw new Error('Periksa kembali data produk.');
            }

            const formData = new FormData();

            Object.entries(body).forEach(([key, value]) => {
                formData.append(key, value);
            });

            const file = $('#productImageInput')?.files?.[0];

            if (file) {
                if (file.size > 5 * 1024 * 1024) {
                    throw new Error('Ukuran gambar maksimal 5 MB.');
                }

                formData.append('gambar', file);
            }

            await apiUpload(
                editing ? `/produk/${item.ID_produk}` : '/produk',
                formData,
                editing ? 'PUT' : 'POST'
            );

            toast(
                editing
                    ? 'Produk berhasil diperbarui.'
                    : 'Produk berhasil ditambahkan.'
            );

            await showView('produk');
        }
    });

    // Preview gambar sebelum disimpan
    $('#productImageInput')?.addEventListener('change', (event) => {
        const file = event.target.files[0];
        const preview = $('#productImagePreview');

        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            event.target.value = '';
            preview.style.display = 'none';
            toast('Ukuran gambar maksimal 5 MB.', 'error');
            return;
        }

        if (!file.type.startsWith('image/')) {
            event.target.value = '';
            preview.style.display = 'none';
            toast('File harus berupa gambar.', 'error');
            return;
        }

        preview.src = URL.createObjectURL(file);
        preview.style.display = 'block';
    });
>>>>>>> ca7dbe3 (Update checkout pelanggan dan metode pembayaran)
}

async function renderSupplier() {
  const suppliers = await api('/supplier');
  supplierCache = Array.isArray(suppliers) ? suppliers : [];

  pageContent.innerHTML = `
    ${pageTitle('Data supplier', 'Simpan dan kelola informasi pemasok barang toko.', `<button class="button button-primary" id="addSupplierButton">${icon('plus')} Tambah supplier</button>`)}
    <div class="toolbar">
      <div class="notice">Menu supplier hanya dapat diakses oleh akun owner.</div>
      <span class="toolbar-meta">${number(supplierCache.length)} supplier</span>
    </div>
    <section class="table-card">
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Nama supplier</th>
              <th>Kontak</th>
              <th>ID supplier</th>
            </tr>
          </thead>
          <tbody>
            ${
              supplierCache.length
                ? supplierCache
                    .map(
                      (supplier) => `
                        <tr>
                          <td class="product-name">${safe(supplier.nama_supplier)}</td>
                          <td>${safe(supplier.kontak || '—')}</td>
                          <td>#${safe(supplier.ID_supplier)}</td>
                        </tr>
                      `
                    )
                    .join('')
                : `<tr><td colspan="3" class="table-empty">Belum ada supplier. Tambahkan supplier pertama untuk memulai pengadaan.</td></tr>`
            }
          </tbody>
        </table>
      </div>
      <div class="table-footer">
        <span>Daftar pemasok</span>
        <span>${number(supplierCache.length)} item</span>
      </div>
    </section>
  `;

  $('#addSupplierButton').addEventListener('click', () =>
    openDialog({
      title: 'Tambah supplier',
      eyebrow: 'DATA PEMASOK',
      fields: `
        <div class="field">
          <label for="nama_supplier">Nama supplier</label>
          <input id="nama_supplier" name="nama_supplier" required placeholder="Nama perusahaan atau pemasok">
        </div>
        <div class="field">
          <label for="kontak">Kontak</label>
          <input id="kontak" name="kontak" placeholder="Nomor telepon atau email">
        </div>
      `,
      onSubmit: async (data) => {
        await api('/supplier', {
          method: 'POST',
          body: {
            nama_supplier: data.nama_supplier.trim(),
            kontak: data.kontak.trim() || null,
          },
        });
        toast('Supplier berhasil ditambahkan.');
        await showView('supplier');
      },
    })
  );
}



async function renderKaryawan() {
    // Ambil data khusus karyawan dari backend
    const users = await api('/users?role=karyawan');

    const karyawanCache = Array.isArray(users) ? users : [];

    pageContent.innerHTML = `
        ${pageTitle(
            'Manajemen Karyawan',
            'Buat dan kelola akun karyawan toko.',
            `
                <button class="button button-primary" id="addKaryawanButton">
                    ${icon('plus')} Tambah Karyawan
                </button>
            `
        )}

        <div class="toolbar">
            <div class="notice">
                Menu manajemen karyawan hanya dapat diakses oleh Owner.
            </div>

            <span class="toolbar-meta">
                ${number(karyawanCache.length)} karyawan
            </span>
        </div>

        <section class="table-card">
            <div class="table-wrap">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Nama Karyawan</th>
                            <th>Email</th>
                            <th>Username</th>
                            <th>ID Pengguna</th>
                            <th>Tanggal Bergabung</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${
                            karyawanCache.length
                                ? karyawanCache.map(user => `
                                    <tr>
                                        <td class="product-name">
                                            ${safe(user.nama)}
                                        </td>

                                        <td>
                                            ${safe(user.email)}
                                        </td>

                                        <td>
                                            ${safe(user.username)}
                                        </td>

                                        <td>
                                            #${safe(user.ID_user)}
                                        </td>

                                        <td>
                                            ${
                                                user.createdAt
                                                    ? new Date(user.createdAt).toLocaleDateString('id-ID', {
                                                        day: '2-digit',
                                                        month: 'long',
                                                        year: 'numeric'
                                                    })
                                                    : '—'
                                            }
                                        </td>
                                    </tr>
                                `).join('')
                                : `
                                    <tr>
                                        <td colspan="5" class="table-empty">
                                            Belum ada akun karyawan.
                                            Tambahkan karyawan pertama untuk memulai.
                                        </td>
                                    </tr>
                                `
                        }
                    </tbody>
                </table>
            </div>

            <div class="table-footer">
                <span>Daftar karyawan toko</span>
                <span>${number(karyawanCache.length)} item</span>
            </div>
        </section>
    `;

    // TOMBOL TAMBAH KARYAWAN
    $('#addKaryawanButton').addEventListener('click', () => {
        openDialog({
            title: 'Tambah Karyawan',
            eyebrow: 'AKUN KARYAWAN',

            fields: `
                <div class="field">
                    <label for="nama">Nama lengkap</label>
                    <input
                        id="nama"
                        name="nama"
                        type="text"
                        required
                        minlength="3"
                        placeholder="Masukkan nama lengkap"
                    >
                </div>

                <div class="field">
                    <label for="email">Email</label>
                    <input
                        id="email"
                        name="email"
                        type="email"
                        required
                        placeholder="nama@email.com"
                    >
                </div>

                <div class="field">
                    <label for="username">Username</label>
                    <input
                        id="username"
                        name="username"
                        type="text"
                        required
                        minlength="4"
                        maxlength="20"
                        pattern="[a-zA-Z0-9_]{4,20}"
                        placeholder="Username untuk login"
                    >
                    <small>
                        4-20 karakter, huruf, angka, atau underscore.
                    </small>
                </div>

                <div class="field">
                    <label for="password">Password</label>
                    <input
                        id="password"
                        name="password"
                        type="password"
                        required
                        minlength="6"
                        placeholder="Minimal 6 karakter"
                    >
                </div>
            `,

            onSubmit: async (data) => {
                await api('/users', {
                    method: 'POST',
                    body: {
                        nama: data.nama.trim(),
                        email: data.email.trim(),
                        username: data.username.trim(),
                        password: data.password,
                        role: 'karyawan'
                    }
                });

                toast('Akun karyawan berhasil dibuat.');

                await showView('karyawan');
            }
        });
    });
}


function purchaseItemRow(index) {
  const item = purchaseItems[index] || { produkId: '', jumlah: 1, harga_satuan: 0 };

  return `
    <div class="purchase-item" data-item-index="${index}">
      <div class="field">
        <label>Produk</label>
        <select data-item-field="produkId" required>
          <option value="">Pilih produk</option>
          ${productCache
            .map(
              (p) =>
                `<option value="${safe(p.ID_produk)}" ${String(item.produkId) === String(p.ID_produk) ? 'selected' : ''}>${safe(p.nama_produk)} (stok ${number(p.stok)})</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="field">
        <label>Jumlah</label>
        <input type="number" min="1" step="1" data-item-field="jumlah" value="${safe(item.jumlah)}" required>
      </div>
      <div class="field">
        <label>Harga beli/unit</label>
        <input type="number" min="0" step="1" data-item-field="harga_satuan" value="${safe(item.harga_satuan)}" required>
      </div>
      <button class="remove-item" type="button" data-action="remove-purchase-item" data-index="${index}" aria-label="Hapus item">×</button>
    </div>
  `;
}

function updatePurchaseTotal() {
  const total = purchaseItems.reduce(
    (sum, item) => sum + Number(item.jumlah || 0) * Number(item.harga_satuan || 0),
    0
  );
  $('#purchaseTotal').textContent = rupiah(total);
}

async function renderPengadaan() {
  const [orders, suppliers, products] = await Promise.all([
    api('/pengadaan'),
    api('/supplier'),
    loadProducts(),
  ]);

  supplierCache = Array.isArray(suppliers) ? suppliers : [];
  const orderRows = Array.isArray(orders) ? orders : [];
  purchaseItems = [{ produkId: '', jumlah: 1, harga_satuan: 0 }];

  pageContent.innerHTML = `
    ${pageTitle('Pengadaan barang', 'Catat pembelian dari supplier dan perbarui stok secara otomatis.')}
    <div class="two-column">
      <section class="panel">
        <div class="panel-head">
          <div><h2>Buat pengadaan baru</h2><p>Pilih pemasok dan masukkan barang yang diterima</p></div>
        </div>
        <div class="panel-body">
          <form id="purchaseForm">
            <div class="field">
              <label for="supplierId">Supplier</label>
              <select id="supplierId" name="supplierId" required>
                <option value="">Pilih supplier</option>
                ${supplierCache.map((s) => `<option value="${safe(s.ID_supplier)}">${safe(s.nama_supplier)}</option>`).join('')}
              </select>
              ${supplierCache.length ? '' : '<small>Tambahkan supplier terlebih dahulu.</small>'}
            </div>
            <div class="form-section-title">Daftar barang</div>
            <div id="purchaseItemList">${purchaseItemRow(0)}</div>
            <button class="button button-soft" type="button" id="addPurchaseItem">${icon('plus')} Tambah barang</button>
            <div class="purchase-total">
              <span>Estimasi total</span>
              <span id="purchaseTotal">Rp0</span>
            </div>
            <button class="button button-primary" type="submit" style="width:100%" ${!supplierCache.length || !products.length ? 'disabled' : ''}>Simpan pengadaan</button>
          </form>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <div><h2>Informasi pengadaan</h2><p>Catatan proses barang masuk</p></div>
        </div>
        <div class="panel-body">
          <div class="notice">Setelah pengadaan disimpan, backend akan menambahkan jumlah barang ke stok produk secara otomatis. Pastikan jumlah dan harga beli sudah benar.</div>
          <div style="margin-top:15px" class="stat-card">
            <div class="stat-top"><span>Total catatan pengadaan</span><span class="stat-icon blue">${icon('truck')}</span></div>
            <strong class="stat-value">${number(orderRows.length)}</strong>
            <span class="stat-note">Seluruh data pengadaan yang tercatat</span>
          </div>
        </div>
      </section>
    </div>
    <section class="panel" style="margin-top:17px">
      <div class="panel-head">
        <div><h2>Riwayat pengadaan</h2><p>Daftar pengadaan yang pernah dicatat</p></div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID pengadaan</th>
              <th>Tanggal pesan</th>
              <th>Supplier</th>
              <th>Total harga</th>
            </tr>
          </thead>
          <tbody>
            ${
              orderRows.length
                ? orderRows
                    .map(
                      (order) => `
                        <tr>
                          <td>#${safe(order.ID_pengadaan)}</td>
                          <td>${dateText(order.tanggal_pesan)}</td>
                          <td>${safe(order.Supplier?.nama_supplier || '—')}</td>
                          <td class="product-name">${rupiah(order.total_harga)}</td>
                        </tr>
                      `
                    )
                    .join('')
                : '<tr><td colspan="4" class="table-empty">Belum ada data pengadaan.</td></tr>'
            }
          </tbody>
        </table>
      </div>
    </section>
  `;

  $('#addPurchaseItem').addEventListener('click', () => {
    purchaseItems.push({ produkId: '', jumlah: 1, harga_satuan: 0 });
    $('#purchaseItemList').insertAdjacentHTML('beforeend', purchaseItemRow(purchaseItems.length - 1));
  });

  $('#purchaseForm').addEventListener('input', (event) => {
    const row = event.target.closest('[data-item-index]');
    if (!row) return;
    const index = Number(row.dataset.itemIndex);
    const key = event.target.dataset.itemField;
    if (key) {
      purchaseItems[index][key] = key === 'produkId' ? event.target.value : Number(event.target.value || 0);
    }
    updatePurchaseTotal();
  });

  $('#purchaseForm').addEventListener('change', (event) => {
    const row = event.target.closest('[data-item-index]');
    if (!row) return;
    const index = Number(row.dataset.itemIndex);
    const key = event.target.dataset.itemField;
    if (key) {
      purchaseItems[index][key] = key === 'produkId' ? event.target.value : Number(event.target.value || 0);
    }
    updatePurchaseTotal();
  });

  $('#purchaseForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const supplierId = Number($('#supplierId').value);
    const items = purchaseItems.map((item) => ({
      produkId: Number(item.produkId),
      jumlah: Number(item.jumlah),
      harga_satuan: Number(item.harga_satuan),
    }));

    if (
      !supplierId ||
      items.some(
        (item) =>
          !item.produkId ||
          !Number.isInteger(item.jumlah) ||
          item.jumlah <= 0 ||
          !Number.isFinite(item.harga_satuan) ||
          item.harga_satuan < 0
      )
    ) {
      toast('Lengkapi supplier dan data setiap barang.', 'error');
      return;
    }

    const button = event.submitter;
    button.disabled = true;

    try {
      await api('/pengadaan', { method: 'POST', body: { supplierId, items } });
      toast('Pengadaan berhasil disimpan dan stok telah diperbarui.');
      await showView('pengadaan');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  });

  updatePurchaseTotal();
}

function renderCart() {
    const container = $('#cartLines');
    if (!container) return;

    container.innerHTML = cart.length
        ? cart.map(item => {
            const produk = productCache.find(
                p => Number(p.ID_produk) === Number(item.produkId)
            );

            const stok = Number(produk?.stok || 0);
            const jumlah = Number(item.jumlah);
            const subtotal = jumlah * Number(item.harga);

            return `
                <div class="cart-line" style="
                    display:flex;
                    flex-direction:column;
                    gap:10px;
                    padding:12px 0;
                    border-bottom:1px solid #e2e8f0;
                ">
                    <div style="
                        display:flex;
                        justify-content:space-between;
                        align-items:flex-start;
                        gap:12px;
                    ">
                        <div>
                            <strong>${safe(item.nama_produk)}</strong>
                            <small style="display:block;color:#94a3b8">
                                ${rupiah(item.harga)} / unit
                            </small>
                        </div>

                        <strong>${rupiah(subtotal)}</strong>
                    </div>

                    <div style="
                        display:flex;
                        align-items:center;
                        justify-content:space-between;
                        gap:10px;
                    ">
                        <div style="
                            display:flex;
                            align-items:center;
                            gap:12px;
                            border:1px solid #e2e8f0;
                            border-radius:8px;
                            padding:4px 9px;
                        ">
                            <button type="button"
                                class="mini-button"
                                data-action="decrease-cart"
                                data-id="${safe(item.produkId)}"
                                ${pendingTransactionId ? 'disabled' : ''}
                                style="font-size:17px">
                                −
                            </button>

                            <strong style="min-width:20px;text-align:center">
                                ${jumlah}
                            </strong>

                            <button type="button"
                                class="mini-button"
                                data-action="add-cart"
                                data-id="${safe(item.produkId)}"
                                ${pendingTransactionId || jumlah >= stok ? 'disabled' : ''}
                                style="font-size:17px">
                                +
                            </button>
                        </div>

                        <button type="button"
                            class="mini-button danger"
                            data-action="remove-cart"
                            data-id="${safe(item.produkId)}"
                            ${pendingTransactionId ? 'disabled' : ''}>
                            Hapus
                        </button>
                    </div>
                </div>
            `;
        }).join('')
        : `
            <div class="cart-empty">
                ${icon('shopping-cart')}
                <p>Keranjang masih kosong.</p>
                Pilih produk untuk memulai transaksi.
            </div>
        `;

    const cartTotal = cart.reduce(
        (sum, item) => sum + Number(item.jumlah) * Number(item.harga),
        0
    );

    const total = pendingTransactionId
        ? pendingTransactionTotal
        : cartTotal;

    $('#cartTotal').textContent = rupiah(total);

    $('#cartItemCount').textContent = pendingTransactionId
        ? `Menunggu pembayaran #${pendingTransactionId}`
        : `${number(cart.reduce((sum, item) => sum + Number(item.jumlah), 0))} item`;

    const paymentInput = $('#jumlah_bayar');

    if (paymentInput && !paymentInput.dataset.userEdited) {
        paymentInput.value = total;
    }

    const submit = $('#checkoutButton');

    if (submit) {
        submit.disabled = !cart.length && !pendingTransactionId;

        submit.innerHTML = pendingTransactionId
            ? `Lanjutkan pembayaran #${safe(pendingTransactionId)} ${icon('arrow')}`
            : `Proses pembayaran ${icon('arrow')}`;
    }
}

async function renderKasir() {
  const [products, transactions] = await Promise.all([
    loadProducts(),
    api('/transaksi'),
  ]);

  transactionCache = Array.isArray(transactions) ? transactions : [];
  cart = [];
  const availableProducts = products.filter((p) => Number(p.stok) > 0);

  pageContent.innerHTML = `
    ${pageTitle('Kasir penjualan', 'Pilih produk, masukkan data pelanggan, dan selesaikan pembayaran.')}
    <div class="cart-layout">
      <section class="panel">
        <div class="panel-head">
          <div><h2>Pilih produk</h2><p>Produk yang memiliki stok tersedia</p></div>
          <span class="toolbar-meta">${number(availableProducts.length)} produk</span>
        </div>
        <div class="panel-body">
          <label class="search-box" style="margin-bottom:13px">${icon('search')}<input id="cashierSearch" type="search" placeholder="Cari produk..."></label>
          <div class="product-picker-grid" id="productPicker">
            ${
              availableProducts.length
                ? availableProducts
                    .map(
                      (p) => `
                        <button type="button" class="pick-product" data-action="add-cart" data-id="${safe(p.ID_produk)}">
                          <strong>${safe(p.nama_produk)}</strong>
                          <span>${safe(p.kategori || 'Umum')} · Stok ${number(p.stok)}</span>
                          <b>${rupiah(p.harga)}</b>
                        </button>
                      `
                    )
                    .join('')
                : emptyState('Produk belum tersedia', 'Tambahkan produk atau stok sebelum melayani transaksi.')
            }
          </div>
        </div>
      </section>
      <section class="panel cart-panel">
        <div class="panel-head">
          <div><h2>Keranjang transaksi</h2><p id="cartItemCount">0 item</p></div>
          <span class="stat-icon blue">${icon('shopping-cart')}</span>
        </div>
        <div class="panel-body" id="cartLines">
          <div class="cart-empty">Keranjang masih kosong.</div>
        </div>
        <div class="panel-body" style="padding-top:0">
          <div class="cart-total"><span>Total belanja</span><span id="cartTotal">Rp0</span></div>
        </div>
        <form class="cashier-form" id="checkoutForm">
          <div class="field">
            <label for="pelangganId">ID pelanggan <span style="color:#9aa4b3;font-weight:400">(opsional)</span></label>
            <input id="pelangganId" name="pelangganId" type="number" min="1" placeholder="Masukkan ID pelanggan bila ada">
          </div>
          <div class="field">
            <label for="metode_pembayaran">Metode pembayaran</label>
            <select id="metode_pembayaran" name="metode_pembayaran" required>
              <option value="Tunai">Tunai</option>
              <option value="Transfer Bank">Transfer Bank</option>
              <option value="QRIS">QRIS</option>
              <option value="Debit">Kartu debit</option>
            </select>
          </div>
          <div class="field">
            <label for="jumlah_bayar">Jumlah dibayar (Rp)</label>
            <input id="jumlah_bayar" name="jumlah_bayar" type="number" min="0" step="1" value="0" required>
          </div>
          <button class="button button-primary" type="submit" id="checkoutButton" disabled>Proses pembayaran ${icon('arrow')}</button>
          <small id="pendingPaymentNotice" style="display:block;color:#9aa4b3;font-size:9px;line-height:1.5;margin-top:9px">
            ${window.PJ_CONFIG?.demoMode ? 'Mode demo: transaksi dan pembayaran disimulasikan di browser.' : 'Transaksi dibuat terlebih dahulu, kemudian pembayaran diproses melalui API.'}
          </small>
        </form>
      </section>
    </div>
  `;

  const pendingOrders = transactionCache.filter(
    (trx) =>
        trx.status === 'pending' &&
        trx.pelangganId
);

  pageContent.insertAdjacentHTML('beforeend', `

      <section class="panel" style="margin-top:17px">

          <div class="panel-head">

              <div>
                  <h2>Pesanan pelanggan</h2>
                  <p>Pesanan yang menunggu pembayaran</p>
              </div>

              <span class="toolbar-meta">
                  ${number(pendingOrders.length)} pesanan
              </span>

          </div>

          <div class="table-wrap">

              <table class="data-table">

                  <thead>
                      <tr>
                          <th>ID pesanan</th>
                          <th>Pelanggan</th>
                          <th>Total</th>
                          <th>Status</th>
                          <th>Aksi</th>
                      </tr>
                  </thead>

                  <tbody>

                      ${
                          pendingOrders.length

                          ? pendingOrders.map((trx) => `

                              <tr>

                                  <td>
                                      #${safe(trx.ID_transaksi)}
                                  </td>

                                  <td>
                                      ${safe(
                                          trx.pelanggan?.nama ||
                                          `Pelanggan #${trx.pelangganId}`
                                      )}
                                  </td>

                                  <td>
                                      ${rupiah(trx.total_harga)}
                                  </td>

                                  <td>
                                      ${statusBadge(trx.status)}
                                  </td>

                                  <td>
                                      <button
                                          class="mini-button"
                                          data-action="pay-customer-order"
                                          data-id="${safe(trx.ID_transaksi)}">
                                          Proses pembayaran
                                      </button>
                                  </td>

                              </tr>

                          `).join('')

                          : `
                              <tr>
                                  <td colspan="5" class="table-empty">
                                      Tidak ada pesanan yang menunggu pembayaran.
                                  </td>
                              </tr>
                          `
                      }

                  </tbody>

              </table>

          </div>

      </section>

  `);
  $('#cashierSearch').addEventListener('input', (event) => {
    const query = event.target.value.toLowerCase();
    const filtered = availableProducts.filter((p) =>
      `${p.nama_produk} ${p.kategori || ''}`.toLowerCase().includes(query)
    );
    $('#productPicker').innerHTML = filtered.length
      ? filtered
          .map(
            (p) => `
              <button type="button" class="pick-product" data-action="add-cart" data-id="${safe(p.ID_produk)}">
                <strong>${safe(p.nama_produk)}</strong>
                <span>${safe(p.kategori || 'Umum')} · Stok ${number(p.stok)}</span>
                <b>${rupiah(p.harga)}</b>
              </button>
            `
          )
          .join('')
      : emptyState('Produk tidak ditemukan', 'Coba kata kunci pencarian lain.');
  });

  if (pendingTransactionId) {
    $('#pendingPaymentNotice').textContent = `Transaksi #${pendingTransactionId} masih menunggu pembayaran. Masukkan jumlah pembayaran untuk melanjutkan transaksi yang sama.`;
  }

  $('#jumlah_bayar').addEventListener('input', (event) => {
    event.target.dataset.userEdited = 'true';
  });

  $('#checkoutForm').addEventListener('submit', checkout);
  renderCart();
}

async function checkout(event) {
  event.preventDefault();
  if (!cart.length && !pendingTransactionId) return;

  const cartValue = cart.reduce((sum, item) => sum + item.jumlah * item.harga, 0);
  const total = pendingTransactionId ? pendingTransactionTotal : cartValue;
  const amount = Number($('#jumlah_bayar').value);

  if (!Number.isFinite(amount) || amount < total) {
    toast('Jumlah pembayaran kurang dari total belanja.', 'error');
    return;
  }

  const button = $('#checkoutButton');
  button.disabled = true;
  button.textContent = 'Memproses pembayaran...';

  try {
    let trx = null;
    let transaksiId = pendingTransactionId;

    if (!transaksiId) {
      const pelangganValue = $('#pelangganId').value;
      trx = await api('/transaksi', {
        method: 'POST',
        body: {
          pelangganId: pelangganValue ? Number(pelangganValue) : null,
          items: cart.map((item) => ({ produkId: item.produkId, jumlah: item.jumlah })),
        },
      });
      transaksiId = trx.ID_transaksi || trx.id;
      if (!transaksiId) {
        throw new Error('Transaksi dibuat tetapi ID transaksi tidak ditemukan pada respons.');
      }
      pendingTransactionId = String(transaksiId);
      pendingTransactionTotal = total;
      sessionStorage.setItem('pendingPaymentId', pendingTransactionId);
      sessionStorage.setItem('pendingPaymentTotal', String(total));
    }

    let payment;
    try {
      payment = await api('/pembayaran', {
        method: 'POST',
        body: {
          transaksiId,
          metode_pembayaran: $('#metode_pembayaran').value,
          jumlah_bayar: amount,
        },
      });
    } catch (paymentError) {
      toast(
        `Transaksi #${transaksiId} masih menunggu pembayaran: ${paymentError.message}. Coba lagi tanpa membuat transaksi baru.`,
        'error'
      );
      button.disabled = false;
      button.innerHTML = `Lanjutkan pembayaran #${safe(transaksiId)} ${icon('arrow')}`;
      return;
    }

    let note = null;
    try {
      note = await api(`/nota/${transaksiId}`, { method: 'POST' });
    } catch (noteError) {
      toast(`Pembayaran berhasil. Nota belum dapat dibuat: ${noteError.message}`, 'error');
    }

    showReceipt(note, trx, payment, transaksiId, total, amount);
    toast('Pembayaran berhasil diproses.');

    pendingTransactionId = null;
    pendingTransactionTotal = 0;
    sessionStorage.removeItem('pendingPaymentId');
    sessionStorage.removeItem('pendingPaymentTotal');
    cart = [];

    await loadProducts();
    renderCart();

    $('#pelangganId').value = '';
    $('#jumlah_bayar').value = 0;
    delete $('#jumlah_bayar').dataset.userEdited;

    $('#productPicker').innerHTML =
      productCache
        .filter((p) => Number(p.stok) > 0)
        .map(
          (p) => `
            <button type="button" class="pick-product" data-action="add-cart" data-id="${safe(p.ID_produk)}">
              <strong>${safe(p.nama_produk)}</strong>
              <span>${safe(p.kategori || 'Umum')} · Stok ${number(p.stok)}</span>
              <b>${rupiah(p.harga)}</b>
            </button>
          `
        )
        .join('') || emptyState('Stok produk habis', 'Belum ada produk yang dapat dijual.');
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    if ($('#checkoutButton')) {
      $('#checkoutButton').disabled = !cart.length && !pendingTransactionId;
      $('#checkoutButton').innerHTML = pendingTransactionId
        ? `Lanjutkan pembayaran #${safe(pendingTransactionId)} ${icon('arrow')}`
        : `Proses pembayaran ${icon('arrow')}`;
    }
  }
}


function openCustomerOrderPayment(trx) {

    const metode = trx.Pembayaran?.metode_pembayaran;

    if (!metode) {
        toast('Metode pembayaran pesanan tidak ditemukan.', 'error');
        return;
    }

    openDialog({

        title: `Pembayaran pesanan #${trx.ID_transaksi}`,

        eyebrow: 'PEMBAYARAN PELANGGAN',

        submitText: 'Konfirmasi pembayaran',

        fields: `

            <div class="notice" style="margin-bottom:14px">

                Pelanggan:
                <strong>
                    ${safe(
                        trx.pelanggan?.nama ||
                        `#${trx.pelangganId}`
                    )}
                </strong>

                <br>

                Total pesanan:
                <strong>${rupiah(trx.total_harga)}</strong>

                <br>

                Metode pembayaran:
                <strong>${safe(metode)}</strong>

                <br>

                Nama penerima:
                ${safe(trx.nama_penerima || '-')}

                <br>

                Nomor HP:
                ${safe(trx.no_hp || '-')}

                <br>

                Alamat pengiriman:
                ${safe(trx.alamat_pengiriman || '-')}

            </div>

            <input
                type="hidden"
                name="metode_pembayaran"
                value="${safe(metode)}"
            >

            <div class="field">

                <label for="orderPaymentAmount">
                    Jumlah pembayaran diterima (Rp)
                </label>

                <input
                    id="orderPaymentAmount"
                    name="jumlah_bayar"
                    type="number"
                    min="${Number(trx.total_harga)}"
                    step="1"
                    value="${Number(trx.total_harga)}"
                    required
                >

            </div>

            <small style="color:#9aa4b3">
                Untuk COD, isi jumlah pembayaran setelah uang diterima
                ketika barang diserahkan kepada pelanggan.
            </small>

        `,

        onSubmit: async (data) => {

            const amount = Number(data.jumlah_bayar);

            if (
                !Number.isFinite(amount) ||
                amount < Number(trx.total_harga)
            ) {
                throw new Error(
                    'Jumlah pembayaran kurang dari total pesanan.'
                );
            }

            const payment = await api('/pembayaran', {

                method: 'POST',

                body: {
                    transaksiId: trx.ID_transaksi,
                    metode_pembayaran: data.metode_pembayaran,
                    jumlah_bayar: amount
                }

            });

            let note = null;

            try {

                note = await api(
                    `/nota/${trx.ID_transaksi}`,
                    { method: 'POST' }
                );

            } catch (error) {

                toast(
                    `Pembayaran berhasil, tetapi nota gagal dibuat: ${error.message}`,
                    'error'
                );

            }

            toast(
                `Pembayaran pesanan #${trx.ID_transaksi} berhasil.`
            );

            await showView('kasir');

            window.setTimeout(() => {

                showReceipt(
                    note,
                    note?.transaksi || trx,
                    payment,
                    trx.ID_transaksi,
                    Number(trx.total_harga),
                    amount
                );

            }, 0);

        }

    });

}

function transactionRows(items) {
  if (!items.length) {
    return '<tr><td colspan="7" class="table-empty">Belum ada transaksi pada filter ini.</td></tr>';
  }

  return items
    .map((trx) => {
      const method = trx.Pembayaran?.metode_pembayaran || '—';
      const detailCount = (trx.detail || []).reduce((sum, row) => sum + Number(row.jumlah || 0), 0);

      return `
        <tr>
          <td class="product-name">#${safe(trx.ID_transaksi)}<span class="product-sub">${dateText(trx.tanggal)}</span></td>
          <td>${trx.pelangganId ? `Pelanggan #${safe(trx.pelangganId)}` : 'Pelanggan umum'}</td>
          <td>${number(detailCount)} item</td>
          <td class="product-name">${rupiah(trx.total_harga)}</td>
          <td>${statusBadge(trx.status)}</td>
          <td>${safe(method)}</td>
          <td><button class="mini-button" data-action="view-transaction" data-id="${safe(trx.ID_transaksi)}">Detail</button></td>
        </tr>
      `;
    })
    .join('');
}


async function renderRiwayat() {
  try {
    const rows = await api('/transaksi');

    transactionCache = Array.isArray(rows) ? rows : [];

    const paid = transactionCache.filter(
      (item) => item.status === 'lunas'
    );

    const pending = transactionCache.filter(
      (item) => item.status === 'pending'
    );

    const revenue = paid.reduce(
      (sum, item) => sum + Number(item.total_harga || 0),
      0
    );

    pageContent.innerHTML = `
      ${pageTitle(
        'Riwayat transaksi',
        'Pantau transaksi penjualan, jumlah item, dan status pembayarannya.'
      )}

      <div class="stats-grid">
        <article class="stat-card">
          <div class="stat-top">
            <span>Total transaksi</span>
            <span class="stat-icon blue">${icon('receipt')}</span>
          </div>
          <strong class="stat-value">${number(transactionCache.length)}</strong>
          <span class="stat-note">Seluruh transaksi tercatat</span>
        </article>

        <article class="stat-card">
          <div class="stat-top">
            <span>Transaksi lunas</span>
            <span class="stat-icon green">${icon('wallet')}</span>
          </div>
          <strong class="stat-value">${number(paid.length)}</strong>
          <span class="stat-note">Pembayaran berhasil</span>
        </article>

        <article class="stat-card">
          <div class="stat-top">
            <span>Menunggu pembayaran</span>
            <span class="stat-icon orange">${icon('calendar')}</span>
          </div>
          <strong class="stat-value">${number(pending.length)}</strong>
          <span class="stat-note">Transaksi belum lunas</span>
        </article>

        <article class="stat-card">
          <div class="stat-top">
            <span>Nilai penjualan lunas</span>
            <span class="stat-icon green">${icon('chart')}</span>
          </div>
          <strong class="stat-value" style="font-size:19px">
            ${rupiah(revenue)}
          </strong>
          <span class="stat-note">Akumulasi transaksi lunas</span>
        </article>
      </div>

      <div class="toolbar">
        <label class="search-box">
          ${icon('search')}
          <input
            id="transactionSearch"
            type="search"
            placeholder="Cari ID atau pelanggan..."
          >
        </label>

        <select
          id="transactionStatus"
          class="filter-select"
          aria-label="Filter status"
        >
          <option value="semua">Semua status</option>
          <option value="lunas">Lunas</option>
          <option value="pending">Pending</option>
          <option value="batal">Batal</option>
        </select>

        <span class="toolbar-meta" id="transactionCount">
          ${number(transactionCache.length)} transaksi
        </span>
      </div>

      <section class="table-card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>ID transaksi / tanggal</th>
                <th>Pelanggan</th>
                <th>Item</th>
                <th>Total</th>
                <th>Status</th>
                <th>Metode bayar</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody id="transactionTableBody">
              ${transactionRows(transactionCache)}
            </tbody>
          </table>
        </div>

        <div class="table-footer">
          <span>Daftar transaksi dari database</span>
          <span>${number(transactionCache.length)} transaksi</span>
        </div>
      </section>
    `;

    const applyFilter = () => {
      const query = $('#transactionSearch').value.trim().toLowerCase();
      const status = $('#transactionStatus').value;

      const filtered = transactionCache.filter((item) => {
        const matchQuery =
          `${item.ID_transaksi} ${item.pelangganId || 'umum'}`
            .toLowerCase()
            .includes(query);

        return matchQuery &&
          (status === 'semua' || item.status === status);
      });

      $('#transactionTableBody').innerHTML =
        transactionRows(filtered);

      $('#transactionCount').textContent =
        `${number(filtered.length)} transaksi`;
    };

    $('#transactionSearch').addEventListener('input', applyFilter);
    $('#transactionStatus').addEventListener('change', applyFilter);

  } catch (error) {
    console.error('Gagal memuat riwayat transaksi:', error);

    pageContent.innerHTML = `
      ${pageTitle(
        'Riwayat transaksi',
        'Pantau transaksi penjualan dan status pembayarannya.'
      )}

      <div class="panel">
        <div class="panel-body">
          ${emptyState(
            'Gagal memuat transaksi',
            safe(error.message || 'Terjadi kesalahan saat mengambil data transaksi.')
          )}
        </div>
      </div>
    `;
  }
}

function showReceipt(note, trx, payment, id, total, amount) {
  const transaction = note?.transaksi || trx;
  const detail = transaction?.detail || [];
  const items = detail.length
    ? detail.map((line) => ({
        name: line.Produk?.nama_produk || `Produk #${line.produkId}`,
        qty: line.jumlah,
        subtotal: line.subtotal,
      }))
    : cart.map((item) => ({
        name: item.nama_produk,
        qty: item.jumlah,
        subtotal: item.jumlah * item.harga,
      }));
  const paid = payment?.pembayaran?.jumlah_bayar ?? amount;
  const change = payment?.kembalian ?? Math.max(0, paid - total);

  $('#receiptContent').innerHTML = `
    <div class="receipt-brand">
      <h3>PRIANGAN JAYA</h3>
      <p>TOKO ELEKTRONIK</p>
      <p>Terima kasih telah berbelanja</p>
    </div>
    <div class="receipt-meta">
      <span>No. Transaksi: <strong>#${safe(id)}</strong></span>
      <span>${dateText(transaction?.tanggal || new Date())}</span>
    </div>
    <table class="receipt-items">
      <tbody>
        ${items
          .map(
            (item) => `
              <tr>
                <td>${safe(item.name)}<br><small style="color:#98a2b0">${number(item.qty)} × ${rupiah(item.qty ? item.subtotal / item.qty : 0)}</small></td>
                <td>${rupiah(item.subtotal)}</td>
              </tr>
            `
          )
          .join('')}
      </tbody>
    </table>
    <div class="receipt-total">
      <span>Total</span>
      <span>${rupiah(total)}</span>
    </div>
    <div class="receipt-meta">
      <span>Metode: ${safe(payment?.pembayaran?.metode_pembayaran || $('#metode_pembayaran')?.value || '—')}</span>
      <span>Dibayar: ${rupiah(paid)}</span>
    </div>
    <div class="receipt-total" style="font-size:12px">
      <span>Kembalian</span>
      <span>${rupiah(change)}</span>
    </div>
    <p class="receipt-note">Simpan nota ini sebagai bukti transaksi dan referensi garansi.</p>
  `;

  receiptDialog.showModal();
}

$('#printReceipt').addEventListener('click', () => window.print());



async function renderGaransi() {
  const customer = currentUser.role === 'pelanggan';
  const employee = currentUser.role === 'karyawan';

  pageContent.innerHTML = `
    ${pageTitle(
      'Layanan garansi',
      customer
        ? 'Ajukan garansi dengan menyertakan keluhan dan bukti kerusakan.'
        : 'Periksa dan proses pengajuan garansi pelanggan.'
    )}

    ${customer ? `
      <div class="two-column">
        <section class="warranty-card">
          <span class="stat-icon blue" style="margin-bottom:13px">${icon('shield')}</span>
          <h3>Ajukan garansi</h3>
          <p>Masukkan ID transaksi yang sudah lunas, jelaskan kerusakan produk, dan lampirkan foto sebagai bukti.</p>

          <form id="warrantyRequest">
            <div class="field">
              <label for="transaksiId">ID transaksi</label>
              <input id="transaksiId" name="transaksiId" type="number" min="1" required>
            </div>

            <div class="field">
              <label for="keluhan">Keluhan kerusakan</label>
              <textarea id="keluhan" name="keluhan" rows="4" required placeholder="Jelaskan kerusakan produk..."></textarea>
            </div>

            <div class="field">
              <label for="bukti_kerusakan">Foto bukti kerusakan</label>
              <input id="bukti_kerusakan" name="bukti_kerusakan"
                type="file" accept="image/jpeg,image/png,image/webp" required>
              <small>JPG, PNG, WEBP. Maksimal 5 MB.</small>
            </div>

            <button class="button button-primary" type="submit">Kirim pengajuan</button>
          </form>
        </section>

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Ketentuan layanan</h2>
              <p>Informasi pengajuan garansi</p>
            </div>
          </div>
          <div class="panel-body">
            <div class="quick-actions">
              <div class="quick-action">
                <span class="quick-action-icon">${icon('calendar')}</span>
                <span><strong>Masa garansi 365 hari</strong><small>Dihitung sejak pengajuan garansi</small></span>
              </div>
              <div class="quick-action">
                <span class="quick-action-icon">${icon('receipt')}</span>
                <span><strong>Transaksi harus lunas</strong><small>Hanya transaksi berstatus lunas</small></span>
              </div>
              <div class="quick-action">
                <span class="quick-action-icon">${icon('shield')}</span>
                <span><strong>Satu garansi per transaksi</strong><small>Satu pengajuan untuk setiap transaksi</small></span>
              </div>
            </div>
          </div>
        </section>
      </div>
    ` : ''}

    ${employee ? `
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>Verifikasi pengajuan garansi</h2>
            <p>Periksa keluhan dan bukti kerusakan pelanggan.</p>
          </div>
        </div>
      </section>
    ` : ''}

    <section class="panel" style="margin-top:17px">
      <div class="panel-head">
        <div>
          <h2>${customer ? 'Riwayat pengajuan garansi' : 'Daftar pengajuan garansi'}</h2>
          <p>${customer ? 'Pantau status pengajuan garansi Anda.' : 'Daftar pengajuan dari seluruh pelanggan.'}</p>
        </div>
      </div>
      <div class="panel-body" id="warrantyHistory">
        <p>Memuat riwayat garansi...</p>
      </div>
    </section>
  `;

  // Pengajuan pelanggan
  $('#warrantyRequest')?.addEventListener('submit', async (event) => {
    event.preventDefault();

    const form = event.currentTarget;
    const button = event.submitter;
    const file = $('#bukti_kerusakan').files[0];

    if (!file) {
      toast('Foto bukti kerusakan wajib diunggah.', 'error');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast('Ukuran foto maksimal 5 MB.', 'error');
      return;
    }

    button.disabled = true;

    try {
      await apiUpload('/garansi', new FormData(form), 'POST');

      toast('Pengajuan garansi berhasil dikirim.');
      form.reset();
      await loadWarrantyHistory();
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  });

  await loadWarrantyHistory();
}

async function loadWarrantyHistory() {
  const container = $('#warrantyHistory');
  if (!container) return;

  const employee = currentUser.role === 'karyawan';

  try {
    const data = await api('/garansi');
    const rows = Array.isArray(data) ? data : data.data || [];

    if (!rows.length) {
      container.innerHTML = '<p>Belum ada pengajuan garansi.</p>';
      return;
    }

    // Tampilkan kartu pengajuan garansi
    container.innerHTML = `
      <div style="
        display:grid;
        grid-template-columns:repeat(auto-fit,minmax(280px,1fr));
        gap:18px;
      ">
        ${rows.map(item => {
          const pending = ['menunggu', 'diproses'].includes(item.status_pengajuan);

          return `
            <article style="
              border:1px solid #e5e7eb;
              border-radius:12px;
              padding:16px;
              min-width:0;
              background:white;
            ">
              <div style="
                display:flex;
                justify-content:space-between;
                gap:10px;
                align-items:center;
              ">
                <strong>Garansi #${safe(item.ID_garansi)}</strong>

                <span style="
                  padding:5px 9px;
                  border-radius:20px;
                  font-size:11px;
                  background:${item.status_pengajuan === 'disetujui' ? '#dcfce7' : item.status_pengajuan === 'ditolak' ? '#fee2e2' : '#fef3c7'};
                  color:${item.status_pengajuan === 'disetujui' ? '#166534' : item.status_pengajuan === 'ditolak' ? '#991b1b' : '#92400e'};
                ">
                  ${safe(item.status_pengajuan || 'menunggu')}
                </span>
              </div>

              <p style="font-size:13px;color:#64748b;margin-top:12px">
                ID Transaksi: ${safe(item.transaksiId)}
              </p>

              <p style="font-size:13px;line-height:1.6">
                <strong>Keluhan:</strong><br>
                ${safe(item.keluhan || '-')}
              </p>

              <!-- Foto bukti kerusakan -->
              <div style="margin:12px 0">
                <strong style="font-size:13px">
                  Foto bukti kerusakan:
                </strong>

                <div style="
                  margin-top:8px;
                  background:#f1f5f9;
                  border-radius:10px;
                  padding:8px;
                  min-height:100px;
                  display:flex;
                  align-items:center;
                  justify-content:center;
                ">
                  <img
                    id="warranty-proof-${safe(item.ID_garansi)}"
                    alt="Bukti kerusakan produk"
                    style="
                      width:100%;
                      max-height:230px;
                      object-fit:contain;
                      border-radius:8px;
                      display:none;
                      cursor:zoom-in;
                    "
                  >

                  <span
                    id="warranty-proof-loading-${safe(item.ID_garansi)}"
                    style="font-size:12px;color:#64748b"
                  >
                    Memuat foto...
                  </span>
                </div>
              </div>

              <p style="font-size:12px;color:#64748b">
                Masa garansi:
                ${safe(item.tanggal_mulai || '-')}
                s/d
                ${safe(item.tanggal_akhir || '-')}
              </p>

              <p style="font-size:13px">
                <strong>Catatan karyawan:</strong><br>
                ${safe(item.catatan_karyawan || 'Belum ada catatan.')}
              </p>

              ${employee && pending ? `
                <div style="
                  display:flex;
                  gap:8px;
                  flex-wrap:wrap;
                  margin-top:14px;
                ">
                  <button class="button button-primary"
                    data-action="approve-warranty"
                    data-id="${safe(item.ID_garansi)}">
                    Setujui
                  </button>

                  <button class="mini-button danger"
                    data-action="reject-warranty"
                    data-id="${safe(item.ID_garansi)}">
                    Tolak
                  </button>
                </div>
              ` : ''}
            </article>
          `;
        }).join('')}
      </div>
    `;

    // Memuat semua foto bukti secara bersamaan
    const imagePromises = rows.map(async item => {
      const img = document.getElementById(
        `warranty-proof-${item.ID_garansi}`
      );

      const loading = document.getElementById(
        `warranty-proof-loading-${item.ID_garansi}`
      );

      if (!img || !item.bukti_kerusakan) {
        if (loading) loading.textContent = 'Foto tidak tersedia.';
        return;
      }

      try {
        const imageUrl = await loadWarrantyImage(item.ID_garansi);

        img.onload = () => {
          if (loading) loading.style.display = 'none';
        };

        img.onerror = () => {
          if (loading) {
            loading.textContent = 'Foto gagal ditampilkan.';
          }
          URL.revokeObjectURL(imageUrl);
        };

        img.src = imageUrl;
        img.style.display = 'block';

        img.addEventListener('click', () => {
          window.open(imageUrl, '_blank');
        });

      } catch (error) {
        if (loading) {
          loading.textContent = 'Foto gagal dimuat.';
        }

        console.error(
          `Gagal memuat foto garansi #${item.ID_garansi}:`,
          error
        );
      }
    });

    await Promise.all(imagePromises);

    // Tombol setujui
    container.querySelectorAll(
      '[data-action="approve-warranty"]'
    ).forEach(button => {
      button.addEventListener('click', async () => {
        const id = button.dataset.id;
        const catatan = prompt('Masukkan catatan persetujuan:');

        if (catatan === null) return;

        button.disabled = true;

        try {
          await api(`/garansi/${id}/klaim`, {
            method: 'PATCH',
            body: {
              keputusan: 'disetujui',
              catatan_karyawan: catatan,
            },
          });

          toast('Pengajuan berhasil disetujui.');
          await loadWarrantyHistory();

        } catch (error) {
          toast(error.message, 'error');
          button.disabled = false;
        }
      });
    });

    // Tombol tolak
    container.querySelectorAll(
      '[data-action="reject-warranty"]'
    ).forEach(button => {
      button.addEventListener('click', async () => {
        const id = button.dataset.id;
        const alasan = prompt('Masukkan alasan penolakan:');

        if (!alasan || !alasan.trim()) {
          toast('Alasan penolakan wajib diisi.', 'error');
          return;
        }

        button.disabled = true;

        try {
          await api(`/garansi/${id}/klaim`, {
            method: 'PATCH',
            body: {
              keputusan: 'ditolak',
              catatan_karyawan: alasan.trim(),
            },
          });

          toast('Pengajuan berhasil ditolak.');
          await loadWarrantyHistory();

        } catch (error) {
          toast(error.message, 'error');
          button.disabled = false;
        }
      });
    });

  } catch (error) {
    container.innerHTML = '<p>Riwayat garansi gagal dimuat.</p>';
    console.error('Gagal memuat riwayat garansi:', error);
  }
}

async function renderLaporan() {
  const reports = await api('/laporan');
  const data = Array.isArray(reports) ? reports : [];

  pageContent.innerHTML = `
    ${pageTitle('Laporan toko', 'Buat laporan penjualan atau stok dan unduh hasilnya dalam format CSV.')}
    <div class="two-column">
      <section class="panel">
        <div class="panel-head">
          <div><h2>Buat laporan baru</h2><p>Pilih jenis laporan dan periode</p></div>
        </div>
        <div class="panel-body">
          <form id="reportForm">
            <div class="field">
              <label for="jenis_laporan">Jenis laporan</label>
              <select id="jenis_laporan" name="jenis_laporan" required>
                <option value="penjualan">Penjualan lunas</option>
                <option value="stok">Persediaan stok</option>
              </select>
            </div>
            <div class="field">
              <label for="periode">Periode laporan</label>
              <input id="periode" name="periode" type="month" value="${monthNow()}" required>
              <small>Gunakan format bulan dan tahun. Laporan stok menggunakan data stok saat ini.</small>
            </div>
            <button class="button button-primary" type="submit">${icon('plus')} Buat laporan</button>
          </form>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <div><h2>Ringkasan laporan</h2><p>Dokumen yang pernah dibuat oleh akun ini</p></div>
          <span class="stat-icon blue">${icon('chart')}</span>
        </div>
        <div class="panel-body">
          <strong class="stat-value" style="margin-top:0">${number(data.length)}</strong>
          <span class="stat-note">Laporan tercatat</span>
          <div class="notice" style="margin-top:15px">File ekspor berupa CSV dan dapat dibuka menggunakan Microsoft Excel, Google Sheets, atau aplikasi spreadsheet lainnya.</div>
        </div>
      </section>
    </div>
    <section class="panel" style="margin-top:17px">
      <div class="panel-head">
        <div><h2>Riwayat laporan</h2><p>Pilih unduh untuk mengambil file CSV</p></div>
      </div>
      <div class="panel-body">
        <div class="report-list">
          ${
            data.length
              ? data
                  .map(
                    (r) => `
                      <div class="report-row">
                        <div>
                          <strong>${r.jenis_laporan === 'penjualan' ? 'Laporan penjualan' : 'Laporan stok'}</strong>
                          <small>Periode ${safe(r.periode)} · ID #${safe(r.ID_laporan)}</small>
                        </div>
                        <button class="button button-soft" data-action="export-report" data-id="${safe(r.ID_laporan)}">Unduh CSV ${icon('arrow')}</button>
                      </div>
                    `
                  )
                  .join('')
              : emptyState('Belum ada laporan', 'Buat laporan pertama untuk menampilkan riwayat di sini.')
          }
        </div>
      </div>
    </section>
  `;

  $('#reportForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.submitter;
    button.disabled = true;

    try {
      const body = Object.fromEntries(new FormData(event.currentTarget));
      await api('/laporan', { method: 'POST', body });
      toast('Laporan berhasil dibuat.');
      await showView('laporan');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  });
}

async function exportReport(id) {
  if (window.PJ_CONFIG?.demoMode === true) {
    const report = window.PJDemoStore.exportCsv(id);
    const blob = new Blob([report.csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = report.filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    toast('File laporan demo berhasil diunduh.');
    return;
  }

  const response = await fetch(`/api/laporan/${encodeURIComponent(id)}/export`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (response.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.replace('/login.html');
    return;
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || 'Gagal mengunduh laporan.');
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `laporan-${id}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  toast('File laporan berhasil diunduh.');
}




pageContent.addEventListener('click', async (event) => {
    const go = event.target.closest('[data-go]');

    if (go) {
        window.location.hash = go.dataset.go;
        return;
    }

    const action = event.target.closest('[data-action]');

    if (!action) return;

    const { action: type, id } = action.dataset;

    try {
        // EDIT PRODUK
        if (type === 'edit-product') {
            const product = productCache.find(
                item => String(item.ID_produk) === String(id)
            );

            if (product) productDialog(product);
            return;
        }

        // HAPUS PRODUK
        if (type === 'delete-product') {
            const product = productCache.find(
                item => String(item.ID_produk) === String(id)
            );

            if (
                !product ||
                !window.confirm(
                    `Hapus produk "${product.nama_produk}"? Tindakan ini tidak dapat dibatalkan.`
                )
            ) return;

            await api(`/produk/${id}`, { method: 'DELETE' });

            toast('Produk berhasil dihapus.');
            await showView('produk');
            return;
        }

        // TAMBAH / KURANGI QUANTITY
        if (type === 'add-cart' || type === 'decrease-cart') {
            const perubahan = type === 'add-cart' ? 1 : -1;

            await changeCartQuantity(Number(id), perubahan);
            return;
        }

        // HAPUS ITEM KERANJANG
        if (type === 'remove-cart') {
            const index = cart.findIndex(
                item => Number(item.produkId) === Number(id)
            );

            if (index !== -1) {
                cart.splice(index, 1);
            }

            if (currentUser.role === 'pelanggan') {
                renderCustomerCart();
            } else {
                renderCart();
            }

            syncProductQuantityUI(Number(id));
            return;
        }

        // HAPUS ITEM PENGADAAN
        if (type === 'remove-purchase-item') {
            purchaseItems.splice(Number(action.dataset.index), 1);

            if (!purchaseItems.length) {
                purchaseItems.push({
                    produkId: '',
                    jumlah: 1,
                    harga_satuan: 0
                });
            }

            $('#purchaseItemList').innerHTML = purchaseItems
                .map((_, index) => purchaseItemRow(index))
                .join('');

            updatePurchaseTotal();
            return;
        }

        // LIHAT TRANSAKSI
        if (type === 'view-transaction') {
            const trx = transactionCache.find(
                item => String(item.ID_transaksi) === String(id)
            );

            if (!trx) return;

            const amount = Number(
                trx.Pembayaran?.jumlah_bayar || 0
            );

            showReceipt(
                { transaksi: trx },
                trx,
                {
                    pembayaran: trx.Pembayaran,
                    kembalian: Math.max(
                        0,
                        amount - Number(trx.total_harga || 0)
                    )
                },
                trx.ID_transaksi,
                Number(trx.total_harga || 0),
                amount
            );

            return;
        }

        // PEMBAYARAN PESANAN PELANGGAN
        if (type === 'pay-customer-order') {
            const trx = transactionCache.find(
                item => String(item.ID_transaksi) === String(id)
            );

            if (!trx) return;

            openCustomerOrderPayment(trx);
            return;
        }

        // EXPORT LAPORAN
        if (type === 'export-report') {
            await exportReport(id);
            return;
        }

    } catch (error) {
        console.error(error);
        toast(error.message || 'Terjadi kesalahan.', 'error');
    }
});


<<<<<<< HEAD
=======

>>>>>>> ca7dbe3 (Update checkout pelanggan dan metode pembayaran)
function setupShell() {
    setUserHeader();

<<<<<<< HEAD
  // Logout sesuai TC-AUTH-04
  const logoutButton = $('#logoutButton');

  if (logoutButton) {
    logoutButton.addEventListener('click', (event) => {
      event.preventDefault();

      // Hapus token dan data user dari localStorage
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      // Arahkan pengguna kembali ke halaman login
      window.location.replace('/login.html');
    });
  }

  $('#mobileMenuButton').addEventListener('click', () => {
    $('#sidebar').classList.toggle('open');
    let backdrop = $('.mobile-backdrop');

    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.className = 'mobile-backdrop';
      document.body.appendChild(backdrop);

      backdrop.addEventListener('click', () => {
        $('#sidebar').classList.remove('open');
        backdrop.classList.remove('show');
      });
    }

    backdrop.classList.toggle(
      'show',
      $('#sidebar').classList.contains('open')
    );
  });

  $$('.nav-link').forEach((link) =>
    link.addEventListener('click', () => {
      if (window.location.hash === link.hash) {
        showView(link.dataset.view);
      }
    })
  );
=======
    // LOGOUT
    const logoutButton = $('#logoutButton');

    if (logoutButton) {
        logoutButton.addEventListener('click', async (event) => {
            event.preventDefault();

            const confirmLogout = window.confirm(
                'Apakah Anda yakin ingin keluar dari aplikasi?'
            );

            // Jika Cancel, jangan lakukan logout
            if (!confirmLogout) return;

            try {
                await fetch('/api/auth/logout', {
                    method: 'POST'
                });
            } catch (error) {
                console.warn('Gagal menghubungi server saat logout:', error);
            }

            localStorage.removeItem('token');
            localStorage.removeItem('user');

            window.location.replace('/login.html');
        });
    }

    // MENU MOBILE
    $('#mobileMenuButton').addEventListener('click', () => {
        $('#sidebar').classList.toggle('open');
>>>>>>> ca7dbe3 (Update checkout pelanggan dan metode pembayaran)

        let backdrop = $('.mobile-backdrop');

        if (!backdrop) {
            backdrop = document.createElement('div');
            backdrop.className = 'mobile-backdrop';
            document.body.appendChild(backdrop);

            backdrop.addEventListener('click', () => {
                $('#sidebar').classList.remove('open');
                backdrop.classList.remove('show');
            });
        }

        backdrop.classList.toggle(
            'show',
            $('#sidebar').classList.contains('open')
        );
    });

    // NAVIGASI
    $$('.nav-link').forEach((link) =>
        link.addEventListener('click', () => {
            if (window.location.hash === link.hash) {
                showView(link.dataset.view);
            }
        })
    );

    window.addEventListener('hashchange', () =>
        showView((window.location.hash || '#dashboard').slice(1))
    );
}

setupShell();

showView((window.location.hash || '#dashboard').slice(1));


document.addEventListener('DOMContentLoaded', () => {
  // 1. Ambil data sesi pengguna (Pastikan sesuai dengan cara Anda menyimpan data saat login)
  const user = JSON.parse(localStorage.getItem('user')) || { nama: 'Guest', role: 'pelanggan' };

  // Tampilkan data ke profil di pojok kanan atas
  const userNameEl = document.getElementById('userName');
  const userRoleEl = document.getElementById('userRole');
  const userAvatarEl = document.getElementById('userAvatar');

  if (userNameEl) userNameEl.textContent = user.nama;
  if (userRoleEl) userRoleEl.textContent = user.role;
  if (userAvatarEl) userAvatarEl.textContent = user.nama.substring(0, 2).toUpperCase();

  // 2. Logika Menyembunyikan Menu berdasarkan Role
  const userRole = user.role.toLowerCase();
  const navLinks = document.querySelectorAll('.nav-link');

  navLinks.forEach((link) => {
    const allowedRoles = link.getAttribute('data-roles');

    if (allowedRoles) {
      // Jika role pengguna ada di daftar data-roles, tampilkan. Jika tidak, sembunyikan.
      if (allowedRoles.includes(userRole)) {
        link.style.display = 'flex'; // menggunakan flex agar tata letak ikon & teks tetap rapi
      } else {
        link.style.display = 'none';
      }
    }
  });

}

);