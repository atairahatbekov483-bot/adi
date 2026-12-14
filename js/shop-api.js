'use strict';

// Both pages use these functions. GET reads data and POST sends a JSON object.
const ShopAPI = {
  async request(route, data) {
    const options =
      data === undefined
        ? {}
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          };
    let response;
    try {
      response = await fetch('api/' + route, options);
    } catch {
      throw new Error('Could not reach the shop. Check that server.py is running.');
    }
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('Start server.py and open http://127.0.0.1:3000 to use accounts.');
    }
    const value = await response.json();
    if (!response.ok) {
      const error = new Error(value.error || 'The request failed. Please try again.');
      error.status = response.status;
      throw error;
    }
    return value;
  },

  async products() {
    const rows = await this.request('products');
    // SQLite stores each list as text. The color swatches and size buttons need arrays.
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      price: row.price,
      cat: row.category,
      dept: row.department,
      desc: row.description,
      was: row.previous_price,
      isNew: Boolean(row.is_new),
      colors: row.colors.split('|'),
      sizes: row.sizes.split('|'),
    }));
  },

  me() {
    return this.request('me');
  },
  register(username, password) {
    return this.request('register', { username, password });
  },
  login(username, password) {
    return this.request('login', { username, password });
  },
  logout() {
    return this.request('logout', {});
  },
  orders() {
    return this.request('orders');
  },
  placeOrder(items, delivery) {
    return this.request('orders', { items, delivery });
  },
};

// The registration page also handles returning customers.
const accountForm = document.querySelector('#account-form');
if (accountForm) {
  const params = new URLSearchParams(location.search);
  const loggingIn = params.get('mode') === 'login';
  const returning = params.get('next') === 'checkout';
  const notice = document.querySelector('#form-status');
  const submit = document.querySelector('#submit-account');
  const change = document.querySelector('#change-mode');

  if (loggingIn) {
    document.title = 'Sign in — OFFDAY';
    document.querySelector('h1').textContent = 'Welcome back';
    document.querySelector('#intro').textContent =
      'Sign in to review your orders and continue shopping.';
    document.querySelector('#password').autocomplete = 'current-password';
    submit.textContent = 'Sign in';
    change.textContent = 'Create an account';
  }
  const next = new URLSearchParams();
  if (!loggingIn) next.set('mode', 'login');
  if (returning) next.set('next', 'checkout');
  change.href = 'register.html' + (next.size ? '?' + next : '');

  accountForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const username = document.querySelector('#username').value.trim();
    const password = document.querySelector('#password').value;
    submit.disabled = true;
    notice.textContent = 'Connecting…';
    try {
      if (loggingIn) await ShopAPI.login(username, password);
      else await ShopAPI.register(username, password);
      location.replace(returning ? 'index.html?checkout=1' : 'index.html?account=1');
    } catch (error) {
      notice.textContent = error.message;
      submit.disabled = false;
    }
  });
  if (location.protocol === 'file:') {
    notice.textContent = 'Start server.py and open http://127.0.0.1:3000 to use accounts.';
    submit.disabled = true;
  }
}
