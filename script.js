// ── STATE ──
let transactions = JSON.parse(localStorage.getItem('bm3_tx')) || [];
let goals        = JSON.parse(localStorage.getItem('bm3_goals')) || [];
let currency     = localStorage.getItem('bm3_currency') || 'NGN';
let donutChart   = null;

let selectedIncCat  = 'allowance';
let selectedExpCat  = 'food';
let selectedEmoji   = '🎯';

const RATE = 1600;

// ── CURRENCY ──
function setCurrency(code) {
  currency = code;
  localStorage.setItem('bm3_currency', code);
  document.getElementById('btnNGN').classList.toggle('active', code === 'NGN');
  document.getElementById('btnUSD').classList.toggle('active', code === 'USD');
  const sym = code === 'NGN' ? '₦' : '$';
  ['incSym','expSym','goalSym'].forEach(id => document.getElementById(id).textContent = sym);
  renderAll();
}

function fmt(naira) {
  const val = currency === 'NGN' ? naira : naira / RATE;
  const sym = currency === 'NGN' ? '₦' : '$';
  return sym + val.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ── TABS ──
function switchTab(name) {
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById('tab-' + name).classList.add('active');
  document.getElementById('tab' + name.charAt(0).toUpperCase() + name.slice(1)).classList.add('active');
  if (name === 'chart') renderChart();
}

// ── PILL SETUP ──
function setupPills() {
  // Income cats
  document.querySelectorAll('#incCats .pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#incCats .pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedIncCat = btn.dataset.cat;
    });
  });
  // Expense cats
  document.querySelectorAll('#expCats .pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#expCats .pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedExpCat = btn.dataset.cat;
    });
  });
  // Emoji pills
  document.querySelectorAll('#emojiPills .pill').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#emojiPills .pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedEmoji = btn.dataset.emoji;
    });
  });
}

// ── EMOJIS ──
const emojis = {
  allowance:'💰', scholarship:'🎓', freelance:'💻', gift:'🎁', business:'🛍️',
  'part-time':'👷', investment:'📈', refund:'↩️', 'other-in':'📦',
  food:'🍔', transport:'🚌', rent:'🏠', education:'📚', data:'📱',
  clothing:'👗', health:'💊', entertainment:'🎬', groceries:'🛒',
  salon:'💅', church:'⛪', electricity:'💡', water:'💧', laundry:'👕',
  snacks:'🍭', drinks:'🥤', 'gifts-out':'🎁', printing:'🖨️',
  subscription:'📺', makeup:'💄', sport:'🏋️', 'other-out':'📦',
  'goal-deduct':'🎯'
};

// ── ADD INCOME ──
function addIncome() {
  const desc   = document.getElementById('incDesc').value.trim();
  const amount = parseFloat(document.getElementById('incAmt').value);
  const date   = document.getElementById('incDate').value;
  if (!desc)              return toast('Please add a description', 'error');
  if (!amount || amount <= 0) return toast('Please enter a valid amount', 'error');
  if (!date)              return toast('Please select a date', 'error');

  transactions.unshift({ id: Date.now(), type: 'income', desc, amount, cat: selectedIncCat, date });
  save(); renderAll();
  document.getElementById('incDesc').value = '';
  document.getElementById('incAmt').value  = '';
  toast('Income added! 💰', 'success');
}

// ── ADD EXPENSE ──
function addExpense() {
  const desc   = document.getElementById('expDesc').value.trim();
  const amount = parseFloat(document.getElementById('expAmt').value);
  const date   = document.getElementById('expDate').value;
  if (!desc)              return toast('Please add a description', 'error');
  if (!amount || amount <= 0) return toast('Please enter a valid amount', 'error');
  if (!date)              return toast('Please select a date', 'error');

  transactions.unshift({ id: Date.now(), type: 'expense', desc, amount, cat: selectedExpCat, date });
  save(); renderAll();
  document.getElementById('expDesc').value = '';
  document.getElementById('expAmt').value  = '';
  toast('Expense recorded! 💸', 'success');
}

// ── DELETE TX ──
function deleteTx(id) {
  transactions = transactions.filter(t => t.id !== id);
  save(); renderAll();
  toast('Removed', '');
}

// ── ADD GOAL ──
function addGoal() {
  const name     = document.getElementById('goalName').value.trim();
  const target   = parseFloat(document.getElementById('goalTarget').value);
  const deadline = document.getElementById('goalDeadline').value;
  if (!name)               return toast('Please enter a goal name', 'error');
  if (!target || target <= 0) return toast('Please enter a target amount', 'error');

  goals.push({ id: Date.now(), name, target, saved: 0, emoji: selectedEmoji, deadline });
  save(); renderGoals(); renderSummary();
  document.getElementById('goalName').value    = '';
  document.getElementById('goalTarget').value  = '';
  document.getElementById('goalDeadline').value = '';
  toast('Goal created! 🎯', 'success');
}

// ── SAVE TO GOAL (deducts from balance) ──
function saveToGoal(id) {
  const input  = document.getElementById('gi_' + id);
  const amount = parseFloat(input.value);
  if (!amount || amount <= 0) return toast('Enter a valid amount', 'error');

  // Check if user has enough balance
  const balance = calcBalance();
  if (amount > balance) return toast(`Not enough balance! You only have ${fmt(balance)}`, 'error');

  const goal = goals.find(g => g.id === id);
  if (!goal) return;

  const remaining = goal.target - goal.saved;
  const toSave    = Math.min(amount, remaining);

  // Add as a special "goal" transaction so it deducts from balance
  transactions.unshift({
    id: Date.now(),
    type: 'goal-deduct',
    desc: `Saved for: ${goal.name}`,
    amount: toSave,
    cat: 'goal-deduct',
    date: new Date().toISOString().split('T')[0],
    goalId: id
  });

  goal.saved += toSave;
  input.value = '';

  save(); renderAll();

  if (goal.saved >= goal.target) {
    toast(`🎉 Goal "${goal.name}" completed! You did it!`, 'success');
    launchConfetti();
  } else {
    toast(`Saved ${fmt(toSave)} towards "${goal.name}"!`, 'success');
  }
}

// ── DELETE GOAL ──
function deleteGoal(id) {
  // Also remove all goal-deduct transactions for this goal
  transactions = transactions.filter(t => !(t.type === 'goal-deduct' && t.goalId === id));
  goals = goals.filter(g => g.id !== id);
  save(); renderAll();
  toast('Goal removed', '');
}

// ── CALCULATE BALANCE ──
function calcBalance() {
  const income   = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const saved    = transactions.filter(t => t.type === 'goal-deduct').reduce((s, t) => s + t.amount, 0);
  return income - expenses - saved;
}

// ── RENDER SUMMARY ──
function renderSummary() {
  const income   = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const saved    = goals.reduce((s, g) => s + g.saved, 0);
  const balance  = calcBalance();

  document.getElementById('sumIncome').textContent   = fmt(income);
  document.getElementById('sumExpenses').textContent = fmt(expenses);
  document.getElementById('sumBalance').textContent  = fmt(balance);
  document.getElementById('sumSaved').textContent    = fmt(saved);

  const balEl = document.getElementById('sumBalance');
  balEl.style.color = balance < 0 ? 'var(--red)' : 'var(--blue)';
}

// ── RENDER INCOME LIST ──
function renderIncomeList() {
  const list   = document.getElementById('incomeList');
  const items  = transactions.filter(t => t.type === 'income');
  document.getElementById('incCount').textContent = `${items.length} entries`;
  if (!items.length) {
    list.innerHTML = `<div class="empty"><div class="empty-emoji">💰</div><p>No income yet.<br/>Add your first one!</p></div>`;
    return;
  }
  list.innerHTML = items.map(t => txHTML(t)).join('');
}

// ── RENDER EXPENSE LIST ──
function renderExpenseList() {
  const list  = document.getElementById('expenseList');
  const items = transactions.filter(t => t.type === 'expense');
  document.getElementById('expCount').textContent = `${items.length} entries`;
  if (!items.length) {
    list.innerHTML = `<div class="empty"><div class="empty-emoji">💸</div><p>No expenses yet.<br/>Add your first one!</p></div>`;
    return;
  }
  list.innerHTML = items.map(t => txHTML(t)).join('');
}

function txHTML(t) {
  const sign = t.type === 'income' ? '+' : t.type === 'goal-deduct' ? '-' : '-';
  return `
    <div class="tx-item">
      <div class="tx-emoji">${emojis[t.cat] || '📦'}</div>
      <div class="tx-info">
        <div class="tx-desc">${t.desc}</div>
        <div class="tx-meta">${fmtDate(t.date)} · ${t.cat}</div>
      </div>
      <div class="tx-amount ${t.type}">${sign}${fmt(t.amount)}</div>
      <button class="tx-del" onclick="deleteTx(${t.id})">×</button>
    </div>
  `;
}

// ── RENDER GOALS ──
function renderGoals() {
  const list = document.getElementById('goalsList');
  document.getElementById('goalCount').textContent = `${goals.length} goals`;

  if (!goals.length) {
    list.innerHTML = `<div class="empty"><div class="empty-emoji">🎯</div><p>No goals yet.<br/>Dream big, start saving!</p></div>`;
    return;
  }

  list.innerHTML = goals.map(g => {
    const pct  = Math.min(Math.round((g.saved / g.target) * 100), 100);
    const done = g.saved >= g.target;
    const fillClass = pct < 30 ? 'low' : pct < 70 ? 'mid' : pct < 100 ? 'high' : 'done';

    return `
      <div class="goal-card">
        <div class="goal-card-top">
          <div class="goal-left">
            <div class="goal-icon">${g.emoji || '🎯'}</div>
            <div>
              <div class="goal-name">${g.name}</div>
              ${g.deadline ? `<div class="goal-deadline">📅 By ${fmtDate(g.deadline)}</div>` : ''}
            </div>
          </div>
          <button class="goal-del" onclick="deleteGoal(${g.id})">×</button>
        </div>
        <div class="goal-card-body">
          <div class="goal-amounts">
            <span class="goal-saved">${fmt(g.saved)} saved</span>
            <span class="goal-target">of ${fmt(g.target)} · ${pct}%</span>
          </div>
          <div class="goal-bar"><div class="goal-fill ${fillClass}" style="width:${pct}%"></div></div>
          ${done
            ? `<div class="goal-done-badge">🎉 Goal Reached! You did it Mirabel!</div>`
            : `<div class="goal-add">
                <input id="gi_${g.id}" type="number" placeholder="How much to save now? (deducts from balance)" min="0"/>
                <button class="goal-save-btn" onclick="saveToGoal(${g.id})">Save 💜</button>
              </div>`
          }
        </div>
      </div>
    `;
  }).join('');
}

// ── RENDER CHART ──
function renderChart() {
  const expenses     = transactions.filter(t => t.type === 'expense');
  const totalExp     = expenses.reduce((s, t) => s + t.amount, 0);
  const totalIncome  = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalSaved   = goals.reduce((s, g) => s + g.saved, 0);
  const balance      = calcBalance();
  const savingsRate  = totalIncome > 0 ? Math.round(((totalIncome - totalExp) / totalIncome) * 100) : 0;

  document.getElementById('chartTotal').textContent = fmt(totalExp);

  // Stat rows
  document.getElementById('statRows').innerHTML = `
    <div class="stat-row green-row">
      <span class="stat-label-txt">💰 Total Income</span>
      <span class="stat-val-txt" style="color:var(--green)">${fmt(totalIncome)}</span>
    </div>
    <div class="stat-row red-row">
      <span class="stat-label-txt">💸 Total Expenses</span>
      <span class="stat-val-txt" style="color:var(--red)">${fmt(totalExp)}</span>
    </div>
    <div class="stat-row blue-row">
      <span class="stat-label-txt">⚖️ Current Balance</span>
      <span class="stat-val-txt" style="color:${balance >= 0 ? 'var(--blue)' : 'var(--red)'}">${fmt(balance)}</span>
    </div>
    <div class="stat-row purple-row">
      <span class="stat-label-txt">🏦 Total Saved</span>
      <span class="stat-val-txt" style="color:var(--purple)">${fmt(totalSaved)}</span>
    </div>
    <div class="stat-row yellow-row">
      <span class="stat-label-txt">📈 Savings Rate</span>
      <span class="stat-val-txt">${savingsRate}%</span>
    </div>
  `;

  // Tip
  const tip = document.getElementById('tipCard');
  if (totalIncome === 0) {
    tip.textContent = '💡 Start by adding your income to begin tracking your finances!';
  } else if (balance < 0) {
    tip.textContent = '⚠️ You are spending more than you earn! Review your expenses and cut back on non-essentials like subscriptions, entertainment, or snacks.';
  } else if (savingsRate < 20) {
    tip.textContent = '💡 Try the 50/30/20 rule: 50% on needs (rent, food, transport), 30% on wants (fun, clothing), and 20% on savings. You\'re currently below 20% savings!';
  } else if (savingsRate < 50) {
    tip.textContent = `🌟 Good job! You're saving ${savingsRate}% of your income. Can you push it a little higher? Every extra naira saved today is future freedom!`;
  } else {
    tip.textContent = `🔥 Incredible! You're saving ${savingsRate}% of your income. You're on track to hit your goals fast. Keep it up Mirabel!`;
  }

  // Chart
  if (!expenses.length) {
    document.getElementById('noChart').style.display = 'block';
    document.querySelector('.donut-wrap').style.display = 'none';
    document.getElementById('chartLegend').style.display = 'none';
    return;
  }

  document.getElementById('noChart').style.display = 'none';
  document.querySelector('.donut-wrap').style.display = 'block';
  document.getElementById('chartLegend').style.display = 'flex';

  const catTotals = {};
  expenses.forEach(t => { catTotals[t.cat] = (catTotals[t.cat] || 0) + t.amount; });

  const colors = ['#059669','#e11d48','#2563eb','#7c3aed','#ea580c','#0891b2','#d97706','#db2777','#65a30d','#7c3aed','#0f766e','#b45309'];
  const keys   = Object.keys(catTotals);
  const vals   = Object.values(catTotals);

  if (donutChart) donutChart.destroy();
  const ctx = document.getElementById('donutChart').getContext('2d');
  donutChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: keys.map(k => `${emojis[k]||'📦'} ${k}`),
      datasets: [{ data: vals, backgroundColor: colors.slice(0, vals.length), borderWidth: 3, borderColor: '#fff' }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: c => ` ${fmt(c.raw)} (${Math.round(c.raw / totalExp * 100)}%)` } }
      }
    }
  });

  document.getElementById('chartLegend').innerHTML = keys.map((k, i) => `
    <div class="legend-item">
      <div class="legend-dot" style="background:${colors[i]}"></div>
      ${emojis[k]||'📦'} ${k}
    </div>
  `).join('');
}

// ── HELPERS ──
function fmtDate(str) {
  if (!str) return '';
  return new Date(str + 'T00:00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
}

function save() {
  localStorage.setItem('bm3_tx',    JSON.stringify(transactions));
  localStorage.setItem('bm3_goals', JSON.stringify(goals));
}

function renderAll() {
  renderSummary();
  renderIncomeList();
  renderExpenseList();
  renderGoals();
}

// ── CONFETTI ──
function launchConfetti() {
  const colors = ['#059669','#7c3aed','#e11d48','#2563eb','#d97706','#0891b2'];
  for (let i = 0; i < 80; i++) {
    const el = document.createElement('div');
    el.style.cssText = `
      position:fixed; width:${6+Math.random()*8}px; height:${6+Math.random()*8}px;
      background:${colors[Math.floor(Math.random()*colors.length)]};
      border-radius:${Math.random()>0.5?'50%':'2px'};
      top:-10px; left:${Math.random()*100}vw;
      animation: confettiFall ${1.5+Math.random()*2}s ease-in forwards;
      z-index:9999; opacity:1;
    `;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }
}

// Confetti animation
const style = document.createElement('style');
style.textContent = `
  @keyframes confettiFall {
    to { transform: translateY(100vh) rotate(${Math.random()*720}deg); opacity: 0; }
  }
`;
document.head.appendChild(style);

// ── TOAST ──
function toast(msg, type) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast ${type}`;
  setTimeout(() => el.classList.add('show'), 10);
  setTimeout(() => el.classList.remove('show'), 3200);
}

// ── INIT ──
window.addEventListener('load', () => {
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('incDate').value = today;
  document.getElementById('expDate').value = today;
  setCurrency(currency);
  setupPills();
  renderAll();
});