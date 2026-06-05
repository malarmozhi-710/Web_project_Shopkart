(function () {
  const APP = (window.SHOPKART = window.SHOPKART || {});
  const STORAGE = {
    theme: 'sk_theme',
    users: 'sk_users',
    currentUser: 'sk_current_user',
    cartPrefix: 'sk_cart_',
    ordersPrefix: 'sk_orders_',
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function safeJsonParse(text, fallback) {
    try { return JSON.parse(text); } catch { return fallback; }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function moneyINR(amount) {
    const value = typeof amount === 'number' ? amount : 0;
    return `₹${value.toLocaleString('en-IN')}`;
  }

  function getParam(name) {
    const url = new URL(window.location.href);
    return url.searchParams.get(name);
  }

  function setNotice(el, msg, isError = false) {
    if (!el) return;
    el.hidden = !msg;
    el.textContent = msg || '';
    el.classList.toggle('is-error', Boolean(isError));
  }

  function getUsers() {
    return safeJsonParse(localStorage.getItem(STORAGE.users) || '[]', []);
  }

  function setUsers(users) {
    localStorage.setItem(STORAGE.users, JSON.stringify(users));
  }

  function getCurrentUser() {
    return safeJsonParse(localStorage.getItem(STORAGE.currentUser) || 'null', null);
  }

  function setCurrentUser(user) {
    localStorage.setItem(STORAGE.currentUser, JSON.stringify(user));
  }

  function ensureSeedDemoUser() {
    const users = getUsers();
    const exists = users.some((u) => (u.email || '').toLowerCase() === 'demo@shopkart.com');
    if (exists) return;
    users.push({ id: 'u_demo', name: 'Demo User', email: 'demo@shopkart.com', password: 'Demo@1234' });
    setUsers(users);
  }

  function initTheme() {
    const stored = localStorage.getItem(STORAGE.theme);
    const initial = stored === 'light' || stored === 'dark' ? stored : 'dark';
    document.documentElement.setAttribute('data-theme', initial);
    const btn = $('#theme-toggle');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      const next = current === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem(STORAGE.theme, next);
    });
  }

  function updateNav() {
    const yearEl = $('#year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    const countEl = $('#cart-count');
    if (countEl) countEl.textContent = String(getCartCount());

    const authEl = $('#nav-auth');
    if (!authEl) return;
    const user = getCurrentUser();
    if (user) {
      authEl.textContent = 'Profile';
      authEl.setAttribute('href', 'profile.html');
    } else {
      authEl.textContent = 'Login';
      authEl.setAttribute('href', 'login.html');
    }
  }

  function requireAuth(redirectTo = 'login.html') {
    const user = getCurrentUser();
    if (user) return user;
    const next = encodeURIComponent(window.location.pathname.split('/').pop() || 'index.html');
    window.location.href = `${redirectTo}?next=${next}`;
    return null;
  }

  function getCartKey(email) {
    const key = (email || 'guest').toLowerCase().trim();
    return `${STORAGE.cartPrefix}${key}`;
  }

  function getCart(email) {
    return safeJsonParse(localStorage.getItem(getCartKey(email)) || '[]', []);
  }

  function setCart(email, cart) {
    localStorage.setItem(getCartKey(email), JSON.stringify(cart));
  }

  function getCartCount() {
    const user = getCurrentUser();
    const cart = getCart(user?.email);
    return cart.reduce((sum, item) => sum + (item.qty || 0), 0);
  }

  function findProduct(productId) {
    return (APP.PRODUCTS || []).find((p) => p.id === productId) || null;
  }

  function addToCart(productId, qty) {
    const product = findProduct(productId);
    if (!product) return { ok: false, message: 'Product not found.' };

    const user = getCurrentUser();
    const email = user?.email;
    const cart = getCart(email);
    const safeQty = Math.max(1, Math.min(99, Number(qty) || 1));

    const idx = cart.findIndex((i) => i.productId === productId);
    if (idx >= 0) cart[idx].qty = Math.max(1, Math.min(99, (cart[idx].qty || 0) + safeQty));
    else cart.push({ productId, qty: safeQty });

    setCart(email, cart);
    updateNav();
    return { ok: true, message: 'Added to cart.' };
  }

  function wireAddButtons(root = document) {
    $$("[data-add]", root).forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-add');
        const res = addToCart(id, 1);
        btn.textContent = res.ok ? 'Added' : 'Error';
        setTimeout(() => (btn.textContent = 'Add'), 900);
      });
    });
  }

  function productCard(product) {
    const href = `product.html?id=${encodeURIComponent(product.id)}`;
    const badge = product.isNew ? `<span class="chip" style="margin:0">New</span>` : '';
    const rating = `★ ${product.rating.toFixed(1)}`;
    const imgSrc = escapeHtml(product.image || '');
    return `
      <article class="product-card">
        <a class="product-media" href="${href}" aria-label="View ${escapeHtml(product.name)}">
          <img class="product-img" src="${imgSrc}" alt="${escapeHtml(product.name)}" loading="lazy" decoding="async" />
        </a>
        <div class="product-body">
          <div class="product-meta"><span>${escapeHtml(product.category)}</span><span>${escapeHtml(rating)}</span></div>
          <div class="product-name">${escapeHtml(product.name)}</div>
          <div class="product-meta"><span class="price">${moneyINR(product.price)}</span>${badge}</div>
          <div class="product-actions">
            <a class="btn btn-ghost" href="${href}">Details</a>
            <button class="btn btn-primary" type="button" data-add="${product.id}">Add</button>
          </div>
        </div>
      </article>
    `;
  }
  function renderHome() {
    const catGrid = $('#category-grid');
    if (catGrid) {
      catGrid.innerHTML = (APP.CATEGORIES || [])
        .map((c) => {
          const glow = `background: radial-gradient(circle at 30% 30%, ${c.color}, transparent 65%);`;
          return `
            <a class="category-card" href="products.html?category=${encodeURIComponent(c.key)}">
              <div class="category-title">${escapeHtml(c.label)}</div>
              <div class="category-sub">${escapeHtml(c.hint)}</div>
              <div class="category-glow" style="${glow}" aria-hidden="true"></div>
            </a>
          `;
        })
        .join('');
    }

    const featured = $('#featured-grid');
    if (featured) {
      const items = (APP.PRODUCTS || []).slice().sort((a, b) => b.rating - a.rating).slice(0, 8);
      featured.innerHTML = items.map(productCard).join('');
      wireAddButtons(featured);
    }
  }

  function renderProductsPage() {
    const grid = $('#products-grid');
    if (!grid) return;

    const notice = $('#products-notice');
    const qEl = $('#q');
    const catEl = $('#category');
    const sortEl = $('#sort');

    if (catEl && catEl.options.length <= 1) {
      (APP.CATEGORIES || []).forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.key;
        opt.textContent = c.label;
        catEl.appendChild(opt);
      });
    }

    const initialCategory = getParam('category') || '';
    if (catEl && initialCategory) catEl.value = initialCategory;

    function apply() {
      const q = (qEl?.value || '').trim().toLowerCase();
      const category = (catEl?.value || '').trim();
      const sort = sortEl?.value || 'featured';

      let items = (APP.PRODUCTS || []).slice();
      if (category) items = items.filter((p) => p.category === category);
      if (q) {
        items = items.filter((p) => {
          const text = `${p.name} ${p.category} ${(p.tags || []).join(' ')} ${p.desc}`.toLowerCase();
          return text.includes(q);
        });
      }

      if (sort === 'price_asc') items.sort((a, b) => a.price - b.price);
      else if (sort === 'price_desc') items.sort((a, b) => b.price - a.price);
      else if (sort === 'rating_desc') items.sort((a, b) => b.rating - a.rating);
      else if (sort === 'newest') items.sort((a, b) => Number(b.isNew) - Number(a.isNew));
      else items.sort((a, b) => Number(b.isNew) - Number(a.isNew) || b.rating - a.rating);

      if (!items.length) setNotice(notice, 'No products found. Try changing filters.', false);
      else setNotice(notice, '', false);

      grid.innerHTML = items.map(productCard).join('');
      wireAddButtons(grid);
    }

    $('#apply')?.addEventListener('click', apply);
    $('#reset')?.addEventListener('click', () => {
      if (qEl) qEl.value = '';
      if (catEl) catEl.value = '';
      if (sortEl) sortEl.value = 'featured';
      apply();
    });

    qEl?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') apply();
    });

    apply();
  }

  function renderProductDetail() {
    const root = $('#product-detail');
    if (!root) return;

    const notice = $('#product-notice');
    const id = getParam('id');
    const product = id ? findProduct(id) : null;

    if (!product) {
      setNotice(notice, 'Product not found. Go back to Shop.', true);
      root.innerHTML = `<div class="notice is-error">Missing/invalid product id. <a class="link" href="products.html">Go to shop</a></div>`;
      return;
    }

    const crumb = $('#crumb-name');
    if (crumb) crumb.textContent = product.name;

    const imgSrc = escapeHtml(product.image || '');
    root.innerHTML = `
      <div class="product-hero">
        <div class="product-media">
          <img class="product-img product-img-detail" src="${imgSrc}" alt="${escapeHtml(product.name)}" decoding="async" />
        </div>
      </div>
      <section class="product-panel">
        <div class="chip">${escapeHtml(product.category)}</div>
        <h1 style="margin-top:10px">${escapeHtml(product.name)}</h1>
        <div class="rating">★ ${escapeHtml(product.rating.toFixed(1))} <span class="muted">•</span> <span class="muted">Top pick</span></div>
        <div class="price" style="font-size:1.6rem">${moneyINR(product.price)}</div>
        <p style="margin-top:10px">${escapeHtml(product.desc)}</p>
        <div class="qty-row">
          <label class="field">
            <span class="field-label">Quantity</span>
            <input id="pd-qty" type="number" min="1" max="99" value="1" />
          </label>
          <button class="btn btn-primary" id="pd-add" type="button">Add to cart</button>
        </div>
        <div class="actions-row">
          <a class="btn btn-ghost" href="products.html">Back</a>
          <a class="btn btn-primary" href="cart.html">Go to cart</a>
        </div>
      </section>
    `;

    $('#pd-add')?.addEventListener('click', () => {
      const qty = Number($('#pd-qty')?.value || 1);
      const res = addToCart(product.id, qty);
      setNotice(notice, res.message, !res.ok);
    });
  }
  function updateCartSummary(items) {
    const subtotal = items.reduce((sum, i) => sum + i.product.price * i.qty, 0);
    const shipping = subtotal > 0 ? 49 : 0;
    const total = subtotal + shipping;
    if ($('#sum-subtotal')) $('#sum-subtotal').textContent = moneyINR(subtotal);
    if ($('#sum-shipping')) $('#sum-shipping').textContent = moneyINR(shipping);
    if ($('#sum-total')) $('#sum-total').textContent = moneyINR(total);
    return { subtotal, shipping, total };
  }

  function renderCartPage() {
    const list = $('#cart-list');
    if (!list) return;
    const notice = $('#cart-notice');

    const user = getCurrentUser();
    const cart = getCart(user?.email);

    if (!cart.length) {
      setNotice(notice, 'Your cart is empty. Add some items from the Shop page.', false);
      list.innerHTML = '';
      updateCartSummary([]);
      return;
    }

    const items = cart
      .map((line) => {
        const p = findProduct(line.productId);
        if (!p) return null;
        return { product: p, qty: Math.max(1, Math.min(99, line.qty || 1)) };
      })
      .filter(Boolean);

    list.innerHTML = items
      .map(({ product, qty }) => {
        const imgSrc = escapeHtml(product.image || '');
        return `
          <div class="cart-item" data-cart-item="${escapeHtml(product.id)}">
            <div class="cart-thumb">
              <img class="thumb-img" src="${imgSrc}" alt="${escapeHtml(product.name)}" loading="lazy" decoding="async" />
            </div>
            <div>
              <div class="cart-title">${escapeHtml(product.name)}</div>
              <div class="cart-sub">${escapeHtml(product.category)} • <span class="price">${moneyINR(product.price)}</span></div>
              <div class="cart-controls">
                <label class="field" style="max-width:120px">
                  <span class="field-label">Qty</span>
                  <input type="number" min="1" max="99" value="${qty}" data-qty="${escapeHtml(product.id)}" />
                </label>
                <button class="btn btn-ghost danger" type="button" data-remove="${escapeHtml(product.id)}">Remove</button>
              </div>
            </div>
            <div style="text-align:right; font-weight:900">${moneyINR(product.price * qty)}</div>
          </div>
        `;
      })
      .join('');

    $("[data-remove]", list).forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-remove');
        const nextCart = getCart(user?.email).filter((i) => i.productId !== id);
        setCart(user?.email, nextCart);
        updateNav();
        renderCartPage();
      });
    });

    $("[data-qty]", list).forEach((input) => {
      input.addEventListener('change', () => {
        const id = input.getAttribute('data-qty');
        const nextQty = Math.max(1, Math.min(99, Number(input.value) || 1));
        const nextCart = getCart(user?.email).map((i) => (i.productId === id ? { ...i, qty: nextQty } : i));
        setCart(user?.email, nextCart);
        updateNav();
        renderCartPage();
      });
    });

    setNotice(notice, '', false);
    updateCartSummary(items);

    const checkoutBtn = $('#checkout-btn');
    if (checkoutBtn) {
      checkoutBtn.addEventListener('click', (e) => {
        const current = getCurrentUser();
        if (!current) {
          e.preventDefault();
          const next = encodeURIComponent('checkout.html');
          window.location.href = `login.html?next=${next}`;
        }
      });
    }
  }
  function renderCheckoutPage() {
    const notice = $('#checkout-notice');
    const user = requireAuth();
    if (!user) return;

    const cart = getCart(user.email);
    const items = cart
      .map((line) => {
        const p = findProduct(line.productId);
        if (!p) return null;
        return { product: p, qty: Math.max(1, Math.min(99, line.qty || 1)) };
      })
      .filter(Boolean);

    const subtotal = items.reduce((sum, i) => sum + i.product.price * i.qty, 0);
    const shipping = subtotal > 0 ? 49 : 0;
    const total = subtotal + shipping;

    if ($('#chk-items')) $('#chk-items').textContent = String(items.reduce((s, i) => s + i.qty, 0));
    if ($('#chk-subtotal')) $('#chk-subtotal').textContent = moneyINR(subtotal);
    if ($('#chk-shipping')) $('#chk-shipping').textContent = moneyINR(shipping);
    if ($('#chk-total')) $('#chk-total').textContent = moneyINR(total);

    if (!items.length) setNotice(notice, 'Your cart is empty. Add items before checkout.', true);

    const form = $('#checkout-form');
    if (!form) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!items.length) {
        setNotice(notice, 'Your cart is empty.', true);
        return;
      }

      const fd = new FormData(form);
      const shippingInfo = {
        name: String(fd.get('name') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        address: String(fd.get('address') || '').trim(),
        city: String(fd.get('city') || '').trim(),
        pincode: String(fd.get('pincode') || '').trim(),
      };
      const payment = String(fd.get('payment') || 'UPI');
      const notes = String(fd.get('notes') || '').trim();

      const order = {
        id: `SK-${Date.now().toString(36).toUpperCase()}`,
        createdAt: new Date().toISOString(),
        status: 'Placed',
        items: items.map((i) => ({ productId: i.product.id, name: i.product.name, price: i.product.price, qty: i.qty })),
        pricing: { subtotal, shipping, total },
        shipping: shippingInfo,
        payment,
        notes,
      };

      const orders = getOrders(user.email);
      orders.unshift(order);
      setOrders(user.email, orders);
      setCart(user.email, []);
      updateNav();
      window.location.href = 'orders.html';
    });
  }

  function getOrdersKey(email) {
    const key = (email || '').toLowerCase().trim();
    return `${STORAGE.ordersPrefix}${key}`;
  }

  function getOrders(email) {
    if (!email) return [];
    return safeJsonParse(localStorage.getItem(getOrdersKey(email)) || '[]', []);
  }

  function setOrders(email, orders) {
    if (!email) return;
    localStorage.setItem(getOrdersKey(email), JSON.stringify(orders));
  }

  function renderOrdersPage() {
    const list = $('#orders-list');
    if (!list) return;

    const notice = $('#orders-notice');
    const user = requireAuth();
    if (!user) return;

    const orders = getOrders(user.email);
    if (!orders.length) {
      setNotice(notice, 'No orders yet. Checkout from your cart to create your first order.', false);
      list.innerHTML = '';
      return;
    }

    setNotice(notice, '', false);
    list.innerHTML = orders
      .map((o) => {
        const date = new Date(o.createdAt);
        const dateText = date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
        const itemsHtml = (o.items || [])
          .slice(0, 4)
          .map((i) => {
            return `
              <div class="order-item">
                <div>
                  <div style="font-weight:850">${escapeHtml(i.name)}</div>
                  <div class="muted small">${moneyINR(i.price)} • Qty ${i.qty}</div>
                </div>
                <div style="font-weight:900">${moneyINR(i.price * i.qty)}</div>
              </div>
            `;
          })
          .join('');

        return `
          <article class="card order-card">
            <div class="order-head">
              <div>
                <div class="order-id">${escapeHtml(o.id)}</div>
                <div class="muted small">${escapeHtml(dateText)} • Status: ${escapeHtml(o.status)}</div>
              </div>
              <div style="text-align:right">
                <div class="muted small">Total</div>
                <div style="font-weight:900; font-size:1.15rem">${moneyINR(o.pricing?.total || 0)}</div>
              </div>
            </div>
            <div class="muted small">Shipping to ${escapeHtml(o.shipping?.city || '')}, ${escapeHtml(
          o.shipping?.pincode || ''
        )}</div>
            <div class="order-items">${itemsHtml}</div>
          </article>
        `;
      })
      .join('');
  }

  function renderProfilePage() {
    const notice = $('#profile-notice');
    const user = requireAuth();
    if (!user) return;

    if ($('#prof-name')) $('#prof-name').textContent = user.name || '—';
    if ($('#prof-email')) $('#prof-email').textContent = user.email || '—';

    $('#logout-btn')?.addEventListener('click', () => {
      localStorage.removeItem(STORAGE.currentUser);
      updateNav();
      setNotice(notice, 'Logged out.', false);
      setTimeout(() => (window.location.href = 'index.html'), 400);
    });
  }

  function renderLoginPage() {
    const form = $('#login-form');
    if (!form) return;

    const notice = $('#login-notice');
    const existing = getCurrentUser();
    if (existing) {
      setNotice(notice, 'You are already logged in. Redirecting to profile...', false);
      setTimeout(() => (window.location.href = 'profile.html'), 500);
      return;
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const email = String(fd.get('email') || '').trim().toLowerCase();
      const password = String(fd.get('password') || '');

      const users = getUsers();
      const user = users.find((u) => u.email.toLowerCase() === email && u.password === password);
      if (!user) {
        setNotice(notice, 'Invalid email or password.', true);
        return;
      }

      setCurrentUser({ id: user.id, name: user.name, email: user.email });
      updateNav();

      const next = getParam('next');
      window.location.href = next ? decodeURIComponent(next) : 'index.html';
    });
  }

  function renderRegisterPage() {
    const form = $('#register-form');
    if (!form) return;

    const notice = $('#register-notice');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const name = String(fd.get('name') || '').trim();
      const email = String(fd.get('email') || '').trim().toLowerCase();
      const password = String(fd.get('password') || '');

      if (password.length < 6) {
        setNotice(notice, 'Password must be at least 6 characters.', true);
        return;
      }

      const users = getUsers();
      const exists = users.some((u) => u.email.toLowerCase() === email);
      if (exists) {
        setNotice(notice, 'Email already registered. Please login instead.', true);
        return;
      }

      const user = { id: `u_${Date.now().toString(36)}`, name, email, password };
      users.push(user);
      setUsers(users);
      setCurrentUser({ id: user.id, name: user.name, email: user.email });
      updateNav();
      window.location.href = 'profile.html';
    });
  }

  function renderContactPage() {
    const form = $('#contact-form');
    if (!form) return;

    const notice = $('#contact-notice');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      form.reset();
      setNotice(notice, 'Message sent (demo). We’ll get back to you soon.', false);
      setTimeout(() => setNotice(notice, '', false), 2000);
    });
  }

  function boot() {
    ensureSeedDemoUser();
    initTheme();
    updateNav();

    const page = document.body?.dataset?.page || '';
    if (page === 'home') renderHome();
    else if (page === 'products') renderProductsPage();
    else if (page === 'product') renderProductDetail();
    else if (page === 'cart') renderCartPage();
    else if (page === 'checkout') renderCheckoutPage();
    else if (page === 'orders') renderOrdersPage();
    else if (page === 'profile') renderProfilePage();
    else if (page === 'login') renderLoginPage();
    else if (page === 'register') renderRegisterPage();
    else if (page === 'contact') renderContactPage();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();












