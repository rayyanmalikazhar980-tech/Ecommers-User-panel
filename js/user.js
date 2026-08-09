document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();
  checkAuthState();

  if (document.getElementById('all-products-grid')) loadProductsGrid('all-products-grid');
  if (document.getElementById('featured-products')) loadProductsGrid('featured-products', 4);
  if (document.getElementById('categories-grid')) loadCategoriesGrid();
  if (document.getElementById('cart-items')) loadCartPage();
  if (document.getElementById('checkout-form')) {
    requireAuth();
    initCheckout();
  }
  if (document.getElementById('user-signup-form')) initSignup();
  if (document.getElementById('user-login-form')) initLogin();

  if (document.getElementById('user-profile-email') || document.getElementById('profile-email')) {
    requireAuth();
    loadUserProfile();
    loadUserOrders();
  }
});

function getSupabase() {
  return window.supabaseClient || window.supabase || (typeof supabase !== 'undefined' ? supabase : null);
}

async function checkAuthState() {
  const client = getSupabase();
  if (!client) return;

  const { data: { session } } = await client.auth.getSession();
  const authNav = document.getElementById('auth-nav');

  if (!authNav) return;

  if (session && session.user) {
    authNav.innerHTML = `
      <span class="text-xs font-medium text-slate-300 mr-2">Hello, ${escapeHtml(session.user.email)}</span>
      <button onclick="handleLogout()" class="text-xs text-red-400 font-semibold hover:underline">Logout</button>
    `;
  } else {
    authNav.innerHTML = `
      <a href="login.html" class="bg-white hover:bg-slate-100 text-slate-950 font-medium px-4 py-1.5 rounded-xl text-sm transition-all shadow-sm">Login</a>
    `;
  }
}

async function handleLogout() {
  const client = getSupabase();
  if (!client) return;

  await client.auth.signOut();
  alert('You have logged out.');
  window.location.reload();
}

async function requireAuth() {
  const client = getSupabase();
  if (!client) return;

  const { data: { session } } = await client.auth.getSession();

  if (!session || !session.user) {
    alert('Please log in first to continue.');
    window.location.href = 'login.html';
  }
}

async function loadUserProfile() {
  const emailElem = document.getElementById('user-profile-email');
  const spanElem = document.getElementById('profile-email');
  const targetElem = spanElem || emailElem;

  if (!targetElem) return;

  const client = getSupabase();
  if (!client) return;

  const { data: { session }, error } = await client.auth.getSession();

  if (error || !session || !session.user) {
    window.location.href = 'login.html';
    return;
  }

  targetElem.textContent = session.user.email;
}

async function loadUserOrders() {
  const container = document.getElementById('user-orders-list');
  if (!container) return;

  const client = getSupabase();
  if (!client) return;

  const { data: { session } } = await client.auth.getSession();
  if (!session || !session.user) return;

  const { data: orders, error } = await client
    .from('orders')
    .select('*')
    .eq('customer_email', session.user.email)
    .order('created_at', { ascending: false });

  if (error) {
    container.innerHTML = `<p class="text-red-500 text-sm">Failed to load orders.</p>`;
    return;
  }

  if (!orders || orders.length === 0) {
    container.innerHTML = `<p class="text-slate-500 text-sm py-4">You haven't placed any orders yet.</p>`;
    return;
  }

  container.innerHTML = '';
  orders.forEach(order => {
    const formattedDate = order.created_at ? new Date(order.created_at).toLocaleDateString() : 'N/A';
    const address = order.shipping_address || order.address || 'N/A';
    const totalVal = order.total_price || order.total || order.total_amount || 0;
    container.innerHTML += `
      <div class="p-4 border border-slate-200 rounded-2xl bg-white shadow-sm flex justify-between items-center">
        <div>
          <p class="font-bold text-slate-800">Order #${order.id}</p>
          <p class="text-xs text-slate-500">Date: ${formattedDate}</p>
          <p class="text-xs text-slate-600 mt-1">Shipping: ${escapeHtml(address)}</p>
        </div>
        <div class="text-right">
          <span class="text-sm font-bold text-indigo-600">$${parseFloat(totalVal).toFixed(2)}</span>
        </div>
      </div>
    `;
  });
}

async function loadProductsGrid(containerId, limit = null) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const client = getSupabase();
  if (!client) return console.error('Supabase client not initialized.');

  let query = client.from('products').select('*');
  if (limit) query = query.limit(limit);

  const { data: products, error } = await query;
  if (error) return console.error(error);

  container.innerHTML = '';
  if (!products || products.length === 0) {
    container.innerHTML = '<p class="text-slate-500 col-span-full py-8 text-center">No products found.</p>';
    return;
  }

  products.forEach((p) => {
    container.innerHTML += `
      <div class="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col justify-between shadow-sm hover:shadow transition">
        <div>
          <img src="${escapeHtml(p.image_url || 'https://via.placeholder.com/300')}" class="h-48 w-full object-cover rounded-xl" alt="${escapeHtml(p.title || p.name)}">
          <h3 class="font-bold text-slate-800 mt-3 line-clamp-1">${escapeHtml(p.title || p.name)}</h3>
          <p class="text-sm text-slate-500 mt-1 line-clamp-2">${escapeHtml(p.description || '')}</p>
        </div>
        <div class="mt-4 flex justify-between items-center pt-3 border-t border-slate-100">
          <span class="text-lg font-bold text-slate-900">$${parseFloat(p.price || 0).toFixed(2)}</span>
          <button onclick="addToCart(${p.id}, '${escapeHtml(p.title || p.name)}', ${p.price}, '${escapeHtml(p.image_url)}')" class="bg-slate-900 hover:bg-indigo-600 text-white text-xs font-semibold px-3 py-2 rounded-xl transition">Add to Cart</button>
        </div>
      </div>
    `;
  });
}

/* ==========================================================================
   Categories & Category Products Logic
   ========================================================================== */

async function loadCategoriesGrid() {
  const container = document.getElementById('categories-grid');
  if (!container) return;

  const client = getSupabase();
  if (!client) return console.error('Supabase client not initialized.');

  const { data: categories, error } = await client.from('categories').select('*');

  if (error || !categories || categories.length === 0) {
    container.innerHTML = `<p class="text-slate-500 col-span-full py-12 text-center bg-white rounded-2xl border border-slate-200/80 shadow-sm text-sm">No categories found.</p>`;
    return;
  }

  container.innerHTML = categories.map(c => {
    const catName = escapeHtml(c.name || 'Unnamed Category');
    const catDesc = escapeHtml(c.description || 'Explore products in this category');
    const safeName = (c.name || '').replace(/'/g, "\\'");

    return `
      <div 
        onclick="loadProductsByCategory('${c.id}', '${safeName}')"
        class="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm hover:border-slate-300 hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
      >
        <div>
          <h3 class="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">${catName}</h3>
          <p class="text-slate-500 text-xs mt-1 line-clamp-2">${catDesc}</p>
        </div>
        <div class="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-indigo-600">
          <span>View Products</span>
          <span>&rarr;</span>
        </div>
      </div>
    `;
  }).join('');
}

async function loadProductsByCategory(categoryId, categoryName) {
  const grid = document.getElementById('category-products-grid');
  const title = document.getElementById('selected-category-title');
  const subtitle = document.getElementById('selected-category-subtitle');

  if (!grid) return;

  if (title) title.textContent = `${categoryName} Products`;
  if (subtitle) subtitle.textContent = `Showing all items under ${categoryName}`;

  grid.innerHTML = `<p class="text-slate-500 col-span-full py-10 text-center bg-white rounded-2xl border border-slate-200/80 shadow-sm text-sm">Loading products for ${escapeHtml(categoryName)}...</p>`;

  const client = getSupabase();
  if (!client) return;

  try {
    // 1. Primary lookup by category_id
    let { data: products, error } = await client
      .from('products')
      .select('*')
      .eq('category_id', categoryId);

    // 2. Fallback lookup by category text column if ID returned empty
    if ((!products || products.length === 0) && !error) {
      const fallback = await client
        .from('products')
        .select('*')
        .eq('category', categoryName);

      if (!fallback.error && fallback.data && fallback.data.length > 0) {
        products = fallback.data;
      }
    }

    if (error) throw error;

    if (!products || products.length === 0) {
      grid.innerHTML = `<p class="text-slate-500 col-span-full py-10 text-center bg-white rounded-2xl border border-slate-200/80 shadow-sm text-sm">No products found in this category.</p>`;
      return;
    }

    grid.innerHTML = products.map(p => {
      const itemTitle = escapeHtml(p.title || p.name || 'Product');
      const itemImg = escapeHtml(p.image_url || 'https://via.placeholder.com/300');
      const itemPrice = parseFloat(p.price || 0).toFixed(2);

      return `
        <div class="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition-all">
          <img src="${itemImg}" alt="${itemTitle}" class="w-full h-48 object-cover bg-slate-100" />
          <div class="p-5 flex-1 flex flex-col justify-between">
            <div>
              <h4 class="font-bold text-slate-900 text-base line-clamp-1">${itemTitle}</h4>
              <p class="text-slate-500 text-xs mt-1 line-clamp-2">${escapeHtml(p.description || '')}</p>
            </div>
            <div class="mt-4 flex items-center justify-between pt-3 border-t border-slate-100">
              <span class="text-lg font-bold text-slate-900">$${itemPrice}</span>
              <button 
                onclick="addToCart(${p.id}, '${itemTitle}', ${p.price}, '${itemImg}')" 
                class="bg-slate-900 hover:bg-indigo-600 text-white text-xs font-semibold px-3 py-2 rounded-xl transition-all"
              >
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    document.getElementById('category-products-container')?.scrollIntoView({ behavior: 'smooth' });

  } catch (err) {
    console.error('Error fetching category products:', err);
    grid.innerHTML = `<p class="text-red-500 col-span-full py-8 text-center text-sm">Failed to load products for this category.</p>`;
  }
}

/* ==========================================================================
   Helper & Cart Functions
   ========================================================================== */

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCart() {
  try {
    return JSON.parse(localStorage.getItem('cart')) || [];
  } catch (e) {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem('cart', JSON.stringify(cart));
  updateCartBadge();
}

function addToCart(id, title, price, image_url) {
  let cart = getCart();
  const existing = cart.find(item => item.id === id);

  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ id, title, price: parseFloat(price), image_url, quantity: 1 });
  }

  saveCart(cart);
  alert(`${title} added to cart!`);
}

function updateCartBadge() {
  const badge = document.getElementById('cart-count');
  if (badge) {
    const cart = getCart();
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    badge.innerText = count;
  }
}

function loadCartPage() {
  const container = document.getElementById('cart-items');
  const totalElem = document.getElementById('cart-total');
  if (!container) return;

  const cart = getCart();

  if (cart.length === 0) {
    container.innerHTML = `<p class="text-slate-500 py-4">Your cart is empty.</p>`;
    if (totalElem) totalElem.innerText = '$0.00';
    return;
  }

  container.innerHTML = '';
  let total = 0;

  cart.forEach((item, index) => {
    const itemTotal = Number(item.price) * item.quantity;
    total += itemTotal;

    container.innerHTML += `
      <div class="flex items-center justify-between py-4 border-b border-slate-100">
        <div class="flex items-center space-x-4">
          <img src="${escapeHtml(item.image_url)}" class="w-16 h-16 object-cover rounded-xl" alt="${escapeHtml(item.title)}">
          <div>
            <h4 class="font-bold text-slate-800">${escapeHtml(item.title)}</h4>
            <p class="text-sm text-slate-500">$${parseFloat(item.price).toFixed(2)} x ${item.quantity}</p>
          </div>
        </div>
        <div class="flex items-center space-x-4">
          <span class="font-bold text-slate-900">$${itemTotal.toFixed(2)}</span>
          <button onclick="removeFromCart(${index})" class="text-red-500 text-sm hover:underline font-medium">Remove</button>
        </div>
      </div>
    `;
  });

  if (totalElem) totalElem.innerText = '$' + total.toFixed(2);
}

function removeFromCart(index) {
  let cart = getCart();
  cart.splice(index, 1);
  saveCart(cart);
  loadCartPage();
}

function initCheckout() {
  const form = document.getElementById('checkout-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const client = getSupabase();
    if (!client) return alert('Supabase client not initialized.');

    const cart = getCart();
    if (cart.length === 0) {
      alert('Your cart is empty!');
      return;
    }

    const customer_name = document.getElementById('cust-name').value;
    const customer_email = document.getElementById('cust-email').value;
    const shipping_address = document.getElementById('cust-address').value;
    const calculatedTotal = cart.reduce((sum, item) => sum + (Number(item.price) * item.quantity), 0);

    const { data: orderData, error } = await client
      .from('orders')
      .insert([{ 
        customer_name, 
        customer_email, 
        shipping_address, 
        total_price: calculatedTotal
      }])
      .select();

    if (error || !orderData || orderData.length === 0) {
      return alert('Order failed: ' + (error ? error.message : 'Could not retrieve order ID'));
    }

    const order = orderData[0];

    const orderItems = cart.map(item => ({
      order_id: order.id,
      product_id: item.id,
      quantity: item.quantity,
      price: item.price 
    }));

    const { error: itemsError } = await client.from('order_items').insert(orderItems);

    if (itemsError) {
      return alert('Order placed, but failed to save line items: ' + itemsError.message);
    }

    localStorage.removeItem('cart');
    updateCartBadge();
    alert('Order placed successfully! Order ID: #' + order.id);
    window.location.href = 'index.html';
  });
}

function initSignup() {
  const form = document.getElementById('user-signup-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const client = getSupabase();
    if (!client) return alert('Supabase client not initialized.');

    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;

    const { error } = await client.auth.signUp({ email, password });
    if (error) alert('Error: ' + error.message);
    else {
      alert('Account created successfully! You can now log in.');
      window.location.href = 'login.html';
    }
  });
}

function initLogin() {
  const form = document.getElementById('user-login-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const client = getSupabase();
    if (!client) return alert('Supabase client not initialized.');

    const email = document.getElementById('user-email').value;
    const password = document.getElementById('user-password').value;

    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) alert('Login failed: ' + error.message);
    else {
      alert('Logged in successfully!');
      window.location.href = 'index.html';
    }
  });
}