import { demo } from './demo.js?v=3';

const get = id => document.getElementById(id);
const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });
const compactMoney = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const cards = [
  { id: 'income', label: 'Total Income', icon: 'in', note: 'Approved income · selected period' },
  { id: 'expenses', label: 'Total Expenses', icon: 'out', note: 'Includes credit card purchases' },
  { id: 'savings', label: 'Total Savings', icon: 'saving', note: 'Income minus expenses' },
  { id: 'investment', label: 'Portfolio Value', icon: 'trend', note: 'Current marked value' },
  { id: 'cash', label: 'Cash & Bank', icon: 'wallet', note: 'Cash, bank, and wallet balances' },
  { id: 'realized', label: 'Realized Investment P/L', icon: 'trend', note: 'Net proceeds minus cost basis' }
];
const moduleInfo = {
  Transactions: { title: 'Transactions', subtitle: 'One ledger for every movement of money.', tabs: 'Transactions · Quick Entry · Import Staging · Audit History', notes: ['Create a Pending entry, review the account route, then approve it to post.', 'Recurring posting and automatic receipt extraction are not included.'] },
  Accounts: { title: 'Accounts', subtitle: 'Review cash, bank, card, and linked balances together.', tabs: 'Accounts · Personal Ledger', notes: ['Set an opening balance before adding any transaction history.', 'Enter an actual statement balance to see the reconciliation difference.'] },
  Investments: { title: 'Investments & IPO', subtitle: 'Separate invested principal, realized gains, and current value.', tabs: 'Investments · IPO Tracker', notes: ['Enter current prices manually to update unrealized gains.', 'Record realized gains through the sale row, never as a second ordinary income entry.'] },
  Loans: { title: 'Loans & Cards', subtitle: 'Follow liabilities, EMIs, and upcoming statement dues.', tabs: 'Loans · EMI Planner · Credit Cards', notes: ['Separate loan principal transfers from interest expenses.', 'A bill payment reduces bank cash and card liability without counting a new expense.'] },
  Goals: { title: 'Budgets & Goals', subtitle: 'Plan monthly spending and track what you have set aside.', tabs: 'Budget · Goals · Emergency Fund · Retirement', notes: ['Set a monthly budget for each category you want to track.', 'Goal allocations are earmarked savings and do not add to net worth.'] },
  Reports: { title: 'Reports & Tax', subtitle: 'Review your cash flow by calendar year, financial year, or custom dates.', tabs: 'Dashboard · Reports · Tax Summary · Net Worth Projection', notes: ['Find the custom date inputs in the workbook Dashboard.', 'The tax sheet uses manual regime estimates; verify tax treatment with a qualified professional.'] },
  Calendar: { title: 'Financial Calendar', subtitle: 'Keep upcoming financial dates and private document links together.', tabs: 'Calendar · Documents', notes: ['Add EMIs, card dates, salary, or any other event and filter by date.', 'The workbook flags dates but does not transmit notifications or store files.'] }
};
const store = {
  get(key, fallback) { try { const v = localStorage.getItem('ledger.' + key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem('ledger.' + key, JSON.stringify(value)); } catch { toast('Could not save on this device'); } }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const categories = {
  Expense: ['Food & dining', 'Groceries', 'Transport', 'Fuel', 'Bills & utilities', 'Rent', 'Shopping', 'Health', 'Entertainment', 'Education', 'Travel', 'Other'],
  Income: ['Salary', 'Freelance', 'Interest', 'Gift', 'Other income']
};
let entries = store.get('entries', []);
const todayISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const userRows = () => [...entries].sort((x, y) => y.date.localeCompare(x.date) || y.id - x.id).map(e => ({ ...e, mine: true }));
const userBalance = () => entries.reduce((sum, e) => sum + (e.type === 'Income' ? e.amount : -e.amount), 0);
function toast(text) {
  const el = get('toast'); el.textContent = text; el.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2600);
}
const state = { mode: store.get('mode', 'demo'), page: 'Overview', order: cards.map(card => card.id), visible: new Set(cards.slice(0, 4).map(card => card.id)) };
const renderMoney = (id, amount) => { get(id).textContent = money.format(amount); };

function monthsInYear() {
  const year = Number(get('year').value);
  const start = get('basis').value === 'financial' ? 3 : 0;
  return Array.from({ length: 12 }, (_, index) => {
    const month = (start + index) % 12;
    const actualYear = year + Math.floor((start + index) / 12);
    const prefix = `${actualYear}-${String(month + 1).padStart(2, '0')}`;
    const mine = entries.filter(e => e.date.startsWith(prefix));
    const values = state.mode === 'demo'
      ? (actualYear === 2027 ? demo.months[month] : { income: 0, expenses: 0, realized: 0 })
      : { income: mine.filter(e => e.type === 'Income').reduce((s, e) => s + e.amount, 0), expenses: mine.filter(e => e.type === 'Expense').reduce((s, e) => s + e.amount, 0), realized: 0 };
    return { month, year: actualYear, ...values };
  });
}

function populateMonths() {
  const select = get('month');
  const previous = select.value || '0';
  select.replaceChildren(new Option('All months', '0'), ...monthsInYear().map(({ month, year }) => new Option(`${monthNames[month]} ${year}`, String(month + 1))));
  select.value = previous;
}

function renderChart(months) {
  const peak = Math.max(...months.map(item => item.income), ...months.map(item => item.expenses));
  const step = peak > 100000 ? 20000 : peak > 20000 ? 5000 : 1000;
  const maximum = Math.max(step * 4, Math.ceil(peak / step) * step);
  const chart = get('chart');
  chart.style.setProperty('--count', months.length);
  chart.setAttribute('aria-label', months.map(item => `${monthNames[item.month]} ${item.year}: income ${money.format(item.income)}, expenses ${money.format(item.expenses)}`).join('; '));
  const ticks = [1, .75, .5, .25, 0].map(scale => `<span>${scale ? `${+(maximum * scale / 1000).toFixed(1)}k` : '0'}</span>`).join('');
  chart.innerHTML = `<div class="axis" aria-hidden="true">${ticks}</div><div class="plot" aria-hidden="true">${months.map(month => `<div class="bar-pair" title="${monthNames[month.month]}: ${money.format(month.income)} income, ${money.format(month.expenses)} expenses"><i class="bar" style="height:${month.income * 100 / maximum}%"></i><i class="bar" style="height:${month.expenses * 100 / maximum}%"></i></div>`).join('')}</div><div class="labels" aria-hidden="true">${months.map(item => `<span>${monthNames[item.month]}</span>`).join('')}</div>`;
}

function transactionTable(rows, deletable) {
  if (!rows.length) return '<p class="empty">Nothing here yet. Tap <b>Add entry</b> to record your first expense.</p>';
  const del = row => deletable && row.mine ? `<td><button class="row-del" data-del="${row.id}" aria-label="Delete entry">${icon('close')}</button></td>` : '';
  return `<div class="table-wrap"><table><thead><tr><th scope="col">Description</th><th scope="col">Date</th><th scope="col">Type</th><th scope="col">Amount</th>${deletable ? '<th></th>' : ''}</tr></thead><tbody>${rows.map(row => `<tr><td>${esc(row.note || row.category)}${row.mine && row.note ? `<small class="cat">${esc(row.category)}</small>` : ''}</td><td>${row.date.split('-').reverse().join('-')}</td><td>${row.type}</td><td class="${row.mine ? row.type.toLowerCase() : ''}">${row.mine ? (row.type === 'Expense' ? '−' : '+') : ''}${money.format(row.amount)}</td>${del(row)}</tr>`).join('')}</tbody></table></div>`;
}

function accountRows(rows) {
  return rows.length ? rows.map(row => `<div class="account-row"><span>${row.name}<small>${row.type}</small></span><b>${money.format(row.balance)}</b></div>`).join('') : '<p class="empty">Add an entry and your balance shows up here.</p>';
}

function renderOverview() {
  const enabled = state.mode === 'demo';
  const year = Number(get('year').value);
  const selected = Number(get('month').value);
  const months = monthsInYear().filter(item => !selected || item.month + 1 === selected);
  const totals = months.reduce((sum, item) => ({ income: sum.income + item.income, expenses: sum.expenses + item.expenses, realized: sum.realized + item.realized }), { income: 0, expenses: 0, realized: 0 });
  const balance = userBalance();
  const values = { ...totals, investment: enabled ? demo.investment : 0, cash: enabled ? demo.cash : balance, savings: totals.income - totals.expenses };
  const rate = totals.income ? values.savings / totals.income : 0;
  const assets = enabled ? demo.accounts.reduce((sum, item) => sum + Math.max(0, item.balance), demo.investment + demo.physical) : Math.max(0, balance);
  const liabilities = enabled ? demo.accounts.reduce((sum, item) => sum - Math.min(0, item.balance), 0) : Math.max(0, -balance);
  const reserve = enabled ? demo.accounts[1].balance : 0;
  const monthsWithData = months.filter(item => item.year === 2027 && enabled).length;
  const essential = totals.expenses - 3500 * monthsWithData;
  const coverage = essential > 0 ? reserve / (essential / months.length) : 0;
  const cardUtilization = enabled ? -demo.accounts.find(item => item.type === 'Credit Card').balance / 180000 : 0;
  const score = enabled ? Math.round(20 * Math.max(0, Math.min(1, rate / .25)) + 20 * (1 - liabilities / assets) + 20 * Math.min(1, coverage / 6) + 9 + 15 + 10 * (1 - cardUtilization)) : 0;
  get('preview-badge').innerHTML = `<i></i> ${enabled ? 'SAMPLE DATA' : 'CLEAN EDITION'}`;
  renderMoney('net', enabled ? demo.net : balance);
  get('total-assets').textContent = compactMoney.format(assets);
  get('total-liabilities').textContent = compactMoney.format(liabilities);
  get('metrics').innerHTML = state.order.filter(id => state.visible.has(id)).map(id => {
    const card = cards.find(item => item.id === id);
    return `<article class="metric"><div class="metric-top"><span class="metric-icon ${id}">${icon(card.icon)}</span>${card.label}</div><strong class="metric-value">${money.format(values[id])}</strong><small>${card.note}</small></article>`;
  }).join('');
  get('chart-period').textContent = selected ? `${monthNames[months[0].month]} ${months[0].year}` : get('basis').value === 'financial' ? `FY ${year}–${String(year + 1).slice(-2)}` : String(year);
  renderChart(months);
  get('gauge-value').style.strokeDasharray = `${score} 100`;
  get('score').textContent = enabled ? score : '—';
  get('score-status').textContent = enabled ? (score >= 75 ? 'Healthy' : score >= 50 ? 'Room to improve' : 'Needs attention') : 'No data yet';
  get('saving-rate').textContent = `${(rate * 100).toFixed(1)}%`;
  get('reserve').textContent = essential > 0 ? `${coverage.toFixed(1)} months` : '—';
  get('recent').innerHTML = transactionTable(enabled ? demo.latest.slice(0, 4) : userRows().slice(0, 5));
  get('account-list').innerHTML = accountRows(enabled ? demo.accounts.filter(item => ['Bank', 'Cash', 'Wallet'].includes(item.type)) : entries.length ? [{ name: 'Cash & bank', type: 'Income minus expenses you have logged', balance }] : []);
}

function showDownloads() {
  get('dialog-title').textContent = 'Download the workbook';
  const files = [
    ['Clean workbook', 'Blank ledger for your own finances', 'finance-workbook-2027-clean.xlsx', 'Excel'],
    ['Demo workbook', 'Sample transactions and a filled dashboard', 'finance-workbook-2027-demo.xlsx', 'Excel'],
    ['Complete package', 'Both editions, scripts, and manuals', 'finance-workbook-2027-package.zip', 'ZIP'],
    ['Google Sheets setup', 'Convert an Excel file to a private Sheet', 'setup-guide.md', 'Guide']
  ];
  get('dialog-content').innerHTML = `<p class="dialog-copy">Start clean or explore with sample data. Your own records stay in your spreadsheet, not on this site.</p><div class="download-list">${files.map(([title, note, file, label]) => `<div class="download-row"><span><strong>${title}</strong><small>${note}</small></span><a class="button" href="/downloads/${file}" download aria-label="Download ${title}">${icon('download')}${label}</a></div>`).join('')}</div>`;
  get('dialog').showModal();
}

function customize(focusTarget) {
  get('dialog-title').textContent = 'Customize dashboard';
  get('dialog-content').innerHTML = `<p class="dialog-copy">Show or hide key metrics and choose their order for this preview session.</p>${state.order.map((id, index) => {
    const label = cards.find(item => item.id === id).label;
    return `<div class="custom-row"><label><input type="checkbox" data-metric="${id}" ${state.visible.has(id) ? 'checked' : ''}> ${label}</label><div><button data-move="-1" data-card="${id}" aria-label="Move ${label} up" ${index === 0 ? 'disabled' : ''}>↑</button> <button data-move="1" data-card="${id}" aria-label="Move ${label} down" ${index === state.order.length - 1 ? 'disabled' : ''}>↓</button></div></div>`;
  }).join('')}`;
  if (!get('dialog').open) get('dialog').showModal();
  if (focusTarget) (get('dialog-content').querySelector(focusTarget + ':not(:disabled)') || get('dialog-close')).focus();
}

function toggleNavigation(open) {
  get('sidebar').classList.toggle('open', open);
  get('scrim').hidden = !open;
  get('mobile-menu').setAttribute('aria-expanded', String(open));
  if (open) get('sidebar').querySelector('[aria-current="page"]')?.focus();
}

function setPage(page) {
  toggleNavigation(false);
  if (page === 'Downloads') return showDownloads();
  state.page = page;
  const details = moduleInfo[page];
  get('overview').hidden = Boolean(details);
  get('module').hidden = !details;
  get('breadcrumb-current').textContent = details ? details.title : 'Overview';
  document.querySelectorAll('.nav-link').forEach(button => {
    button.classList.toggle('active', button.dataset.page === page);
    if (button.dataset.page === page) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (details) {
    const enabled = state.mode === 'demo';
    const content = page === 'Transactions' ? transactionTable(enabled ? demo.latest : userRows(), !enabled) : page === 'Accounts' ? accountRows(enabled ? demo.accounts : []) : page === 'Investments' ? accountRows(enabled ? [{ name: 'Current portfolio value', type: 'Latest marks', balance: demo.investment }, { name: 'Unrealized profit / loss', type: 'Market value less open basis', balance: demo.unrealized }] : []) : '';
    get('module').innerHTML = `<div class="module-intro"><p class="eyebrow">WORKBOOK MODULE</p><h1>${details.title}</h1><p>${details.subtitle}</p></div><section class="panel module-panel"><h2>In the workbook</h2><p>${details.tabs}</p><ul>${details.notes.map(note => `<li>${note}</li>`).join('')}</ul>${content}${page === 'Transactions' && !enabled ? `<button class="button primary" data-add>${icon('swap')} Add entry</button> <button class="button" data-export>${icon('download')} Export CSV</button> ` : ''}<button class="button${page === 'Transactions' && !enabled ? '' : ' primary'}" data-page="Downloads">${icon('download')} Get the workbook</button></section>`;
  }
  window.scrollTo(0, 0);
}

document.addEventListener('click', event => {
  const page = event.target.closest('[data-page]');
  if (page) setPage(page.dataset.page);
  const mode = event.target.closest('[data-mode]');
  if (mode) setMode(mode.dataset.mode);
  if (event.target.closest('[data-add]')) showAdd();
  if (event.target.closest('[data-install]')) install();
  if (event.target.closest('[data-export]')) exportCsv();
  const kind = event.target.closest('[data-entry-type]');
  if (kind) fillEntryType(kind.dataset.entryType);
  const del = event.target.closest('[data-del]');
  if (del && confirm('Delete this entry?')) {
    entries = entries.filter(e => String(e.id) !== del.dataset.del);
    store.set('entries', entries);
    refresh();
  }
  const move = event.target.closest('[data-move]');
  if (move) {
    const index = state.order.indexOf(move.dataset.card);
    const next = index + Number(move.dataset.move);
    if (next < 0 || next >= state.order.length) return;
    [state.order[index], state.order[next]] = [state.order[next], state.order[index]];
    renderOverview();
    customize(`[data-card="${move.dataset.card}"][data-move="${move.dataset.move}"]`);
  }
});
get('dialog-content').addEventListener('change', event => {
  const id = event.target.dataset.metric;
  if (!id) return;
  if (event.target.checked) state.visible.add(id);
  else state.visible.delete(id);
  renderOverview();
});

function refresh() {
  renderOverview();
  if (moduleInfo[state.page]) setPage(state.page);
}

function setMode(mode) {
  state.mode = mode;
  store.set('mode', mode);
  document.querySelectorAll('[data-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
  const thisYear = new Date().getFullYear();
  get('year').value = mode === 'demo' ? '2027' : String(thisYear);
  populateMonths();
  refresh();
}

function fillEntryType(type) {
  document.querySelectorAll('[data-entry-type]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.entryType === type)));
  get('entry-type').value = type;
  get('entry-category').innerHTML = categories[type].map(c => `<option>${c}</option>`).join('');
}

function showAdd() {
  get('dialog-title').textContent = 'Add entry';
  get('dialog-content').innerHTML = `<form id="entry-form" class="entry-form" autocomplete="off">
    <div class="segmented"><button type="button" data-entry-type="Expense" aria-pressed="true">Expense</button><button type="button" data-entry-type="Income" aria-pressed="false">Income</button></div>
    <input type="hidden" id="entry-type" value="Expense">
    <label class="field amount">Amount (₹)<input id="entry-amount" type="number" inputmode="decimal" min="0.01" step="0.01" placeholder="0" required></label>
    <label class="field">Category<select id="entry-category"></select></label>
    <label class="field">Note (optional)<input id="entry-note" type="text" maxlength="80" placeholder="Lunch, auto fare, milk…"></label>
    <label class="field">Date<input id="entry-date" type="date" value="${todayISO()}" required></label>
    ${state.mode === 'demo' ? '<p class="dialog-copy">Your entries are saved in the <b>Clean</b> edition on this device. Sample data is left untouched.</p>' : ''}
    <button class="button primary save" type="submit">Save entry</button>
  </form>`;
  fillEntryType('Expense');
  if (!get('dialog').open) get('dialog').showModal();
  get('entry-amount').focus();
}

get('dialog-content').addEventListener('submit', event => {
  event.preventDefault();
  const amount = Math.round(Number(get('entry-amount').value) * 100) / 100;
  if (!(amount > 0)) return;
  const entry = { id: Date.now(), date: get('entry-date').value, type: get('entry-type').value, category: get('entry-category').value, note: get('entry-note').value.trim(), amount };
  entries.push(entry);
  store.set('entries', entries);
  get('dialog').close();
  const year = entry.date.slice(0, 4);
  if (state.mode !== 'clean') setMode('clean');
  if (get('year').value !== year) { if (![...get('year').options].some(o => o.value === year)) get('year').add(new Option(year, year)); get('year').value = year; populateMonths(); }
  refresh();
  toast(`${entry.type} of ${money.format(amount)} saved`);
});

function exportCsv() {
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const csv = ['Date,Type,Category,Note,Amount', ...userRows().map(e => [e.date, e.type, q(e.category), q(e.note), e.amount].join(','))].join('\n');
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: `ledger-entries-${todayISO()}.csv` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/* ---- Install (PWA) ---- */
let installPrompt = null;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const syncInstall = () => document.querySelectorAll('[data-install]').forEach(b => { b.hidden = isStandalone(); });
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; syncInstall(); });
window.addEventListener('appinstalled', () => { installPrompt = null; syncInstall(); toast('Ledger is installed'); });
async function install() {
  if (installPrompt) {
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    return syncInstall();
  }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  get('dialog-title').textContent = 'Install Ledger';
  get('dialog-content').innerHTML = `<p class="dialog-copy">${ios
    ? 'On iPhone or iPad: open this page in <b>Safari</b>, tap the <b>Share</b> button, then choose <b>Add to Home Screen</b>.'
    : 'Open your browser menu (⋮) and choose <b>Install app</b> or <b>Add to Home screen</b>. If you do not see it yet, reload the page once and try again.'}</p><p class="dialog-copy">After installing, Ledger opens like a normal app, works offline, and keeps your entries on this device.</p>`;
  get('dialog').showModal();
}
syncInstall();
get('dialog').setAttribute('aria-labelledby', 'dialog-title');
get('dialog-close').addEventListener('click', () => get('dialog').close());
get('customize').addEventListener('click', () => customize());
get('mobile-menu').addEventListener('click', () => toggleNavigation(!get('sidebar').classList.contains('open')));
get('scrim').addEventListener('click', () => { toggleNavigation(false); get('mobile-menu').focus(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && get('sidebar').classList.contains('open')) { toggleNavigation(false); get('mobile-menu').focus(); } });
get('theme').addEventListener('change', event => { document.documentElement.dataset.theme = event.target.value; store.set('theme', event.target.value); });
{ const theme = store.get('theme', 'light'); get('theme').value = theme; document.documentElement.dataset.theme = theme; }
{ const thisYear = new Date().getFullYear(); get('year').replaceChildren(...Array.from({ length: Math.max(2029, thisYear + 2) - 2026 + 1 }, (_, i) => new Option(2026 + i, 2026 + i))); }
for (const id of ['basis', 'year']) get(id).addEventListener('change', () => { populateMonths(); renderOverview(); });
get('month').addEventListener('change', renderOverview);
setMode(state.mode);
if (new URLSearchParams(location.search).has('add')) showAdd();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("service-worker.js")
      .then(() => {
        console.log("PWA Enabled");
      })
      .catch((error) => {
        console.error(error);
      });
  });
}
