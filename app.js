'use strict';

// ── Categories ──────────────────────────────────────────────────────────────
const CATEGORIES = {
  income:  ['Salary', 'Freelance', 'Business', 'Investment', 'Gift', 'Other'],
  expense: ['Food', 'Transport', 'Bills', 'Entertainment', 'Shopping', 'Health', 'Other']
};


const CHART_COLORS = [
  '#10b981', '#3b82f6', '#ef4444', '#f59e0b',
  '#8b5cf6', '#06b6d4', '#ec4899', '#f97316',
  '#a3e635', '#64748b'
];

// ── DOM refs ─────────────────────────────────────────────────────────────────
const authScreen       = document.getElementById('auth-screen');
const appScreen        = document.getElementById('app-screen');
const authForm         = document.getElementById('auth-form');
const authEmail        = document.getElementById('auth-email');
const authPassword     = document.getElementById('auth-password');
const authSubmit       = document.getElementById('auth-submit');
const authError        = document.getElementById('auth-error');
const authTabs         = document.querySelectorAll('.auth-tab');
const userEmailDisplay = document.getElementById('user-email-display');
const logoutBtn        = document.getElementById('logout-btn');

const openPanelBtn  = document.getElementById('open-panel-btn');
const closePanelBtn = document.getElementById('close-panel-btn');
const sidePanel     = document.getElementById('side-panel');
const panelOverlay  = document.getElementById('panel-overlay');

const txForm     = document.getElementById('transaction-form');
const txName     = document.getElementById('tx-name');
const txAmount   = document.getElementById('tx-amount');
const txType     = document.getElementById('tx-type');
const txCategory = document.getElementById('tx-category');
const txList     = document.getElementById('transaction-list');
const txCount    = document.getElementById('tx-count');

const totalBalance  = document.getElementById('total-balance');
const totalIncome   = document.getElementById('total-income');
const totalExpenses = document.getElementById('total-expenses');

const chartCanvas    = document.getElementById('donut-chart');
const chartEmpty     = document.getElementById('chart-empty');
const finTopCategory = document.getElementById('fin-top-category');
const finTxTotal     = document.getElementById('fin-tx-total');
const finAvg         = document.getElementById('fin-avg');
const finMaxExpense  = document.getElementById('fin-max-expense');

// ── State ────────────────────────────────────────────────────────────────────
let currentUser  = null;
let transactions = [];
let unsubscribe  = null;
let donutChart   = null;
let authMode     = 'login';

// ── Side panel ────────────────────────────────────────────────────────────────
function openPanel() {
  sidePanel.classList.add('open');
  panelOverlay.classList.add('open');
  sidePanel.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  setTimeout(() => txName.focus(), 280);
}

function closePanel() {
  sidePanel.classList.remove('open');
  panelOverlay.classList.remove('open');
  sidePanel.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

openPanelBtn.addEventListener('click', openPanel);
closePanelBtn.addEventListener('click', closePanel);
panelOverlay.addEventListener('click', closePanel);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); });

// ── Auth UI ──────────────────────────────────────────────────────────────────
authTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    authMode = tab.dataset.tab;
    authTabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    authSubmit.textContent = authMode === 'login' ? 'Sign in' : 'Create account';
    clearAuthError();
  });
});

authForm.addEventListener('submit', async e => {
  e.preventDefault();
  clearAuthError();
  const email    = authEmail.value.trim();
  const password = authPassword.value;
  authSubmit.disabled = true;
  authSubmit.textContent = 'Please wait…';

  try {
    if (authMode === 'login') {
      await auth.signInWithEmailAndPassword(email, password);
    } else {
      await auth.createUserWithEmailAndPassword(email, password);
    }
  } catch (err) {
    showAuthError(friendlyError(err.code));
    authSubmit.disabled = false;
    authSubmit.textContent = authMode === 'login' ? 'Sign in' : 'Create account';
  }
});

logoutBtn.addEventListener('click', async () => {
  if (unsubscribe) unsubscribe();
  await auth.signOut();
});

// ── Auth state ───────────────────────────────────────────────────────────────
auth.onAuthStateChanged(user => {
  if (user) {
    currentUser = user;
    userEmailDisplay.textContent = user.email;
    showApp();
    subscribeTransactions();
  } else {
    currentUser = null;
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    transactions = [];
    showAuth();
  }
});

function showApp() {
  authScreen.classList.add('hidden');
  appScreen.classList.remove('hidden');
  populateCategorySelect();
  animateCards();
}

function showAuth() {
  appScreen.classList.add('hidden');
  authScreen.classList.remove('hidden');
  closePanel();
  authForm.reset();
  clearAuthError();
  authSubmit.disabled = false;
  authSubmit.textContent = 'Sign in';
  authTabs.forEach(t => t.classList.remove('active'));
  authTabs[0].classList.add('active');
  authMode = 'login';
}

function animateCards() {
  document.querySelectorAll('.summary-cards .card').forEach((card, i) => {
    card.style.animation = 'none';
    card.style.opacity   = '0';
    void card.offsetWidth;
    card.style.animation = `cardFadeIn 0.38s ease ${i * 0.07}s both`;
  });
}

// ── Firestore ────────────────────────────────────────────────────────────────
function txCollection() {
  return db.collection('users').doc(currentUser.uid).collection('transactions');
}

function subscribeTransactions() {
  unsubscribe = txCollection()
    .orderBy('createdAt', 'desc')
    .onSnapshot(snap => {
      transactions = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      render();
    }, err => console.error('Firestore:', err));
}

async function addTransaction(data) {
  await txCollection().add({
    ...data,
    createdAt: firebase.firestore.FieldValue.serverTimestamp()
  });
}

async function deleteTransaction(id) {
  await txCollection().doc(id).delete();
}

// ── Transaction form ──────────────────────────────────────────────────────────
txType.addEventListener('change', populateCategorySelect);

function populateCategorySelect() {
  txCategory.innerHTML = CATEGORIES[txType.value]
    .map(c => `<option value="${c}">${c}</option>`)
    .join('');
}

txForm.addEventListener('submit', async e => {
  e.preventDefault();
  const name     = txName.value.trim();
  const amount   = parseFloat(txAmount.value);
  const type     = txType.value;
  const category = txCategory.value;
  if (!name || isNaN(amount) || amount <= 0) return;

  const btn = txForm.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.textContent = 'Adding…';

  try {
    await addTransaction({ name, amount, type, category });
    txForm.reset();
    populateCategorySelect();
    closePanel();
  } catch (err) {
    console.error('Add failed:', err);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Add transaction';
  }
});

// ── Render ────────────────────────────────────────────────────────────────────
function render() {
  renderCards();
  renderList();
  renderDonut();
  renderSummary();
}

function renderCards() {
  const income   = sumAmounts(transactions.filter(t => t.type === 'income'));
  const expenses = sumAmounts(transactions.filter(t => t.type === 'expense'));
  totalBalance.textContent  = fmt(income - expenses);
  totalIncome.textContent   = fmt(income);
  totalExpenses.textContent = fmt(expenses);
}

function renderList() {
  const n = transactions.length;
  txCount.textContent = `${n} entr${n === 1 ? 'y' : 'ies'}`;

  if (n === 0) {
    txList.innerHTML = '<div class="empty-state">No transactions yet. Hit "+ Add transaction" to get started.</div>';
    return;
  }

  txList.innerHTML = transactions.map((t, i) => {
    const sign = t.type === 'income' ? '+' : '−';
    const date = t.createdAt ? fmtDate(t.createdAt.toDate()) : '';
    return `
      <div class="tx-item" data-id="${t.id}" style="--i:${i}">
        <div class="tx-info">
          <div class="tx-name">${esc(t.name)}</div>
          <div class="tx-meta">${esc(t.category)}</div>
        </div>
        <span class="tx-date">${date}</span>
        <span class="tx-amount ${t.type}">${sign}${fmt(t.amount)}</span>
        <button class="tx-delete" data-id="${t.id}" title="Delete">✕</button>
      </div>
    `;
  }).join('');

  txList.querySelectorAll('.tx-delete').forEach(btn => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      await deleteTransaction(btn.dataset.id).catch(console.error);
    });
  });
}

function renderDonut() {
  const expenses = transactions.filter(t => t.type === 'expense');

  if (expenses.length === 0) {
    chartCanvas.classList.add('hidden');
    chartEmpty.classList.remove('hidden');
    if (donutChart) { donutChart.destroy(); donutChart = null; }
    return;
  }

  chartCanvas.classList.remove('hidden');
  chartEmpty.classList.add('hidden');

  const totals = byCategory(expenses);
  const labels = Object.keys(totals);
  const data   = Object.values(totals);
  const colors = labels.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]);

  const tooltipStyle = {
    backgroundColor: '#161b22',
    borderColor:     '#30363d',
    borderWidth:     1,
    padding:         10,
    titleColor:      '#8b949e',
    bodyColor:       '#e6edf3',
    titleFont:       { size: 11, family: 'Inter, sans-serif' },
    bodyFont:        { size: 13, family: 'Inter, sans-serif', weight: '600' }
  };

  if (donutChart) {
    donutChart.data.labels                      = labels;
    donutChart.data.datasets[0].data            = data;
    donutChart.data.datasets[0].backgroundColor = colors;
    donutChart.update();
  } else {
    donutChart = new Chart(chartCanvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors,
          borderColor:     '#0d1117',
          borderWidth:     2,
          hoverOffset:     4
        }]
      },
      options: {
        cutout: '64%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color:        '#8b949e',
              boxWidth:     8,
              boxHeight:    8,
              borderRadius: 2,
              padding:      12,
              font: { size: 11, family: 'Inter, sans-serif' }
            }
          },
          tooltip: {
            ...tooltipStyle,
            callbacks: { label: ctx => `  ${ctx.label}: ${fmt(ctx.parsed)}` }
          }
        }
      }
    });
  }
}

function renderSummary() {
  const expenses = transactions.filter(t => t.type === 'expense');

  // Top expense category (by total spending)
  if (expenses.length > 0) {
    const totals = byCategory(expenses);
    const top    = Object.entries(totals).sort((a, b) => b[1] - a[1])[0];
    finTopCategory.textContent = top ? top[0] : '—';
  } else {
    finTopCategory.textContent = '—';
  }

  // Total transaction count
  finTxTotal.textContent = transactions.length;

  // Average amount across expense transactions only
  finAvg.textContent = expenses.length > 0
    ? fmt(sumAmounts(expenses) / expenses.length)
    : '$0.00';

  // Single largest expense
  finMaxExpense.textContent = expenses.length > 0
    ? fmt(Math.max(...expenses.map(t => t.amount)))
    : '$0.00';
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function sumAmounts(txs) {
  return txs.reduce((s, t) => s + t.amount, 0);
}

function byCategory(txs) {
  return txs.reduce((acc, t) => {
    acc[t.category] = (acc[t.category] || 0) + t.amount;
    return acc;
  }, {});
}

function fmt(n) {
  return '$' + Math.abs(n).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function fmtDate(d) {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function showAuthError(msg) {
  authError.textContent = msg;
  authError.classList.remove('hidden');
}

function clearAuthError() {
  authError.textContent = '';
  authError.classList.add('hidden');
}

function friendlyError(code) {
  const map = {
    'auth/user-not-found':         'No account found with that email.',
    'auth/wrong-password':         'Incorrect password.',
    'auth/email-already-in-use':   'An account with this email already exists.',
    'auth/weak-password':          'Password must be at least 6 characters.',
    'auth/invalid-email':          'Please enter a valid email address.',
    'auth/too-many-requests':      'Too many attempts. Try again later.',
    'auth/network-request-failed': 'Network error. Check your connection.',
    'auth/invalid-credential':     'Invalid email or password.'
  };
  return map[code] || 'Something went wrong. Please try again.';
}

// Init
populateCategorySelect();
