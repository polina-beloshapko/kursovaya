/* ========= СОСТОЯНИЕ ========= */
const COLORS = ['#2a5298','#eb3349','#11998e','#f39c12','#6a3093',
                '#e74c3c','#3498db','#9b59b6','#1abc9c','#e67e22',
                '#34495e','#16a085','#d35400','#c0392b','#8e44ad'];

let categories = [
  { name: 'Жильё',      amount: 30000 },
  { name: 'Продукты',   amount: 15000 },
  { name: 'Транспорт',  amount: 7000  },
  { name: 'Развлечения',amount: 5000  }
];

/* ========= УТИЛИТЫ ========= */
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[m]));
}

/* ========= КАТЕГОРИИ ========= */
function renderCategories() {
  const box = document.getElementById('categories');
  if (!box) return;

  box.innerHTML = '';
  categories.forEach((c, i) => {
    const color = COLORS[i % COLORS.length];
    const div = document.createElement('div');
    div.className = 'category-item';
    div.innerHTML = `
      <span class="color-dot" style="background:${color}"></span>
      <input type="text" class="cat-name" value="${escapeHtml(c.name)}" data-index="${i}">
      <input type="number" class="cat-amount" value="${c.amount}" min="0" step="100" data-index="${i}">
      <button class="remove-btn" data-index="${i}" title="Удалить">×</button>
    `;
    box.appendChild(div);
  });

  box.querySelectorAll('.cat-name').forEach(input => {
    input.addEventListener('input', function() {
      const idx = +this.dataset.index;
      if (categories[idx]) categories[idx].name = this.value;
    });
  });

  box.querySelectorAll('.cat-amount').forEach(input => {
    input.addEventListener('input', function() {
      const idx = +this.dataset.index;
      if (categories[idx]) categories[idx].amount = +this.value || 0;
    });
  });

  box.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      const idx = +this.dataset.index;
      categories.splice(idx, 1);
      renderCategories();
    });
  });
}

/* Синхронизация значений из полей ввода перед расчётом */
function syncCategories() {
  document.querySelectorAll('.cat-name').forEach(input => {
    const idx = +input.dataset.index;
    if (categories[idx]) categories[idx].name = input.value;
  });
  document.querySelectorAll('.cat-amount').forEach(input => {
    const idx = +input.dataset.index;
    if (categories[idx]) categories[idx].amount = +input.value || 0;
  });
}

/* ========= ДЕЙСТВИЯ ФОРМЫ ========= */
function addCategory() {
  const nameInput = document.getElementById('newCatName');
  const amountInput = document.getElementById('newCatAmount');
  const name = nameInput.value.trim();
  const amount = +amountInput.value || 0;

  if (!name) {
    alert('Введите название категории');
    return;
  }

  categories.push({ name, amount });
  nameInput.value = '';
  amountInput.value = '';
  renderCategories();
}

function resetForm() {
  document.getElementById('income').value = '';
  document.getElementById('monthName').value = '';
  categories = [];
  renderCategories();
  document.getElementById('resultsCard').style.display = 'none';
  document.getElementById('chartsCard').style.display = 'none';
}

/* ========= РАСЧЁТ ========= */
function calculate() {
  try {
    syncCategories();

    const income = +document.getElementById('income').value;
    const monthName = document.getElementById('monthName').value.trim()
      || new Date().toLocaleString('ru', { month: 'long', year: 'numeric' });

    if (!income || income <= 0) {
      alert('Введите корректный доход');
      return;
    }
    if (categories.length === 0) {
      alert('Добавьте хотя бы одну категорию расходов');
      return;
    }

    const totalExp = categories.reduce((s, c) => s + (+c.amount || 0), 0);
    const balance = income - totalExp;
    const expRatio = (totalExp / income) * 100;

    const structure = categories.map(c => ({
      name: c.name,
      amount: +c.amount || 0,
      percent: totalExp > 0 ? ((c.amount / totalExp) * 100) : 0
    })).sort((a,b) => b.amount - a.amount);

    const rec = getRecommendation(income, totalExp, balance, expRatio, structure);

    const record = {
      id: Date.now(),
      month: monthName,
      income, totalExp, balance, expRatio, structure,
      categories: JSON.parse(JSON.stringify(categories))
    };
    saveRecord(record);

    renderResults(record, rec);

    document.getElementById('resultsCard').style.display = 'block';
    document.getElementById('chartsCard').style.display = 'block';

    setTimeout(() => {
      drawPieChart(structure);
      drawBarChart(structure);
    }, 100);

    renderHistory();
    renderCompareSelects();

    document.getElementById('resultsCard').scrollIntoView({ behavior: 'smooth', block: 'start' });

  } catch (error) {
    console.error('Ошибка при расчёте:', error);
    alert('Произошла ошибка при расчёте. Проверьте консоль браузера (F12).');
  }
}

/* ========= РЕКОМЕНДАЦИЯ ========= */
function getRecommendation(income, totalExp, balance, expRatio, structure) {
  let text = '', type = '';

  if (balance < 0) {
    type = 'bad';
    text = `⚠️ Критическая ситуация: вы тратите больше, чем зарабатываете (дефицит ${Math.abs(balance).toLocaleString('ru')} ₽). Срочно пересмотрите расходы или найдите дополнительные источники дохода.`;
  } else if (expRatio > 90) {
    type = 'bad';
    text = `🚨 Доля расходов ${expRatio.toFixed(1)}% — критически высокая. Финансовая подушка не формируется. Сократите необязательные траты.`;
  } else if (expRatio > 70) {
    type = '';
    text = `⚡ Доля расходов ${expRatio.toFixed(1)}% — высокая нагрузка. Резерв небольшой (${balance.toLocaleString('ru')} ₽). Рекомендуется откладывать минимум 10% дохода.`;
  } else if (expRatio > 50) {
    type = '';
    text = `✅ Умеренная нагрузка (${expRatio.toFixed(1)}%). Хороший баланс — можно увеличивать сбережения до 15–20% дохода.`;
  } else {
    type = 'good';
    text = `🌟 Отличная ситуация! Доля расходов всего ${expRatio.toFixed(1)}%. Рассмотрите инвестиции, досрочное погашение долгов или крупные накопления.`;
  }

  const top = structure[0];
  if (top && top.percent > 40) {
    text += `<br><br>📌 Внимание: категория «${escapeHtml(top.name)}» занимает ${top.percent.toFixed(1)}% всех расходов — это зона риска, стоит искать способы её оптимизировать.`;
  }
  return { text, type };
}

/* ========= РЕНДЕР РЕЗУЛЬТАТОВ ========= */
function renderResults(r, rec) {
  const grid = document.getElementById('resultsGrid');
  const balClass = r.balance < 0 ? 'negative' : (r.balance > 0 ? 'positive' : '');
  grid.innerHTML = `
    <div class="result-box"><div class="label">Доход</div><div class="value">${r.income.toLocaleString('ru')} ₽</div></div>
    <div class="result-box"><div class="label">Общие расходы</div><div class="value">${r.totalExp.toLocaleString('ru')} ₽</div></div>
    <div class="result-box ${balClass}"><div class="label">Остаток</div><div class="value">${r.balance.toLocaleString('ru')} ₽</div></div>
    <div class="result-box"><div class="label">Доля расходов</div><div class="value">${r.expRatio.toFixed(1)}%</div></div>
  `;

  const list = document.getElementById('structureList');
  list.innerHTML = r.structure.map((s, i) => `
    <li>
      <span class="color-dot" style="background:${COLORS[i % COLORS.length]}; width:16px; height:16px; border-radius:50%;"></span>
      <span style="min-width:140px;">${escapeHtml(s.name)}</span>
      <div class="bar-container"><div class="bar-fill" style="width:${s.percent}%; background:${COLORS[i % COLORS.length]};"></div></div>
      <span style="min-width:100px; text-align:right;">${s.amount.toLocaleString('ru')} ₽</span>
      <span class="percent">${s.percent.toFixed(1)}%</span>
    </li>
  `).join('');

  const recBox = document.getElementById('recommendation');
  recBox.className = 'recommendation ' + rec.type;
  recBox.innerHTML = rec.text;
}

/* ========= ДИАГРАММЫ ========= */
function drawPieChart(data) {
  const canvas = document.getElementById('pieChart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const cx = size / 2, cy = size / 2, r = size / 2 - 20;
  ctx.clearRect(0, 0, size, size);

  const total = data.reduce((s, d) => s + d.amount, 0);
  if (total === 0) return;

  let start = -Math.PI / 2;
  data.forEach((d, i) => {
    const angle = (d.amount / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, start + angle);
    ctx.closePath();
    ctx.fillStyle = COLORS[i % COLORS.length];
    ctx.fill();

    if (d.percent > 5) {
      const mid = start + angle / 2;
      const lx = cx + Math.cos(mid) * r * 0.65;
      const ly = cy + Math.sin(mid) * r * 0.65;
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px Segoe UI';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.percent.toFixed(0) + '%', lx, ly);
    }
    start += angle;
  });

  ctx.fillStyle = '#2c3e50';
  ctx.font = '12px Segoe UI';
  ctx.textAlign = 'left';
  data.forEach((d, i) => {
    const y = 18 + i * 18;
    if (y > size - 10) return;
    ctx.fillStyle = COLORS[i % COLORS.length];
    ctx.fillRect(8, y - 10, 12, 12);
    ctx.fillStyle = '#2c3e50';
    ctx.fillText(d.name, 26, y);
  });
}

function drawBarChart(data) {
  const canvas = document.getElementById('barChart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const max = Math.max(...data.map(d => d.amount), 1);
  const padL = 20, padR = 10, padT = 20, padB = 80;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const barW = chartW / data.length * 0.7;
  const gap = chartW / data.length * 0.3;

  ctx.strokeStyle = '#cfd8dc';
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + chartH);
  ctx.lineTo(padL + chartW, padT + chartH);
  ctx.stroke();

  data.forEach((d, i) => {
    const h = (d.amount / max) * chartH;
    const x = padL + i * (barW + gap) + gap / 2;
    const y = padT + chartH - h;
    ctx.fillStyle = COLORS[i % COLORS.length];
    ctx.fillRect(x, y, barW, h);

    ctx.fillStyle = '#2c3e50';
    ctx.font = 'bold 11px Segoe UI';
    ctx.textAlign = 'center';
    ctx.fillText(d.amount.toLocaleString('ru'), x + barW / 2, y - 5);

    ctx.save();
    ctx.translate(x + barW / 2, padT + chartH + 10);
    ctx.rotate(-Math.PI / 4);
    ctx.font = '11px Segoe UI';
    ctx.textAlign = 'right';
    ctx.fillText(d.name, 0, 0);
    ctx.restore();
  });
}

/* ========= ХРАНИЛИЩЕ ========= */
function getRecords() {
  try {
    return JSON.parse(localStorage.getItem('budgetRecords') || '[]');
  } catch (e) {
    console.error('Ошибка чтения localStorage:', e);
    return [];
  }
}

function saveRecord(r) {
  try {
    const recs = getRecords();
    const idx = recs.findIndex(x => x.month === r.month);
    if (idx >= 0) recs[idx] = r; else recs.push(r);
    localStorage.setItem('budgetRecords', JSON.stringify(recs));
  } catch (e) {
    console.error('Ошибка сохранения:', e);
  }
}

function deleteRecord(id) {
  if (!confirm('Удалить запись?')) return;
  const recs = getRecords().filter(r => r.id !== id);
  localStorage.setItem('budgetRecords', JSON.stringify(recs));
  renderHistory();
  renderCompareSelects();
}

function clearAllRecords() {
  if (!confirm('Удалить ВСЮ историю расчётов?')) return;
  localStorage.removeItem('budgetRecords');
  renderHistory();
  renderCompareSelects();
}

function loadRecord(id) {
  const r = getRecords().find(x => x.id === id);
  if (!r) return;
  document.getElementById('monthName').value = r.month;
  document.getElementById('income').value = r.income;
  categories = JSON.parse(JSON.stringify(r.categories));
  renderCategories();
  renderResults(r, getRecommendation(r.income, r.totalExp, r.balance, r.expRatio, r.structure));

  document.getElementById('resultsCard').style.display = 'block';
  document.getElementById('chartsCard').style.display = 'block';

  setTimeout(() => {
    drawPieChart(r.structure);
    drawBarChart(r.structure);
  }, 100);

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderHistory() {
  const list = document.getElementById('historyList');
  if (!list) return;

  const recs = getRecords();
  if (recs.length === 0) {
    list.innerHTML = '<div class="empty-state">Пока нет сохранённых расчётов</div>';
    return;
  }
  list.innerHTML = recs.slice().reverse().map(r => `
    <div class="history-item">
      <div class="info">
        <strong>${escapeHtml(r.month)}</strong> —
        Доход: ${r.income.toLocaleString('ru')} ₽,
        Расходы: ${r.totalExp.toLocaleString('ru')} ₽,
        Остаток: <span style="color:${r.balance < 0 ? '#eb3349' : '#11998e'}">${r.balance.toLocaleString('ru')} ₽</span>
      </div>
      <div class="actions">
        <button class="btn btn-secondary load-btn" data-id="${r.id}">Загрузить</button>
        <button class="btn btn-danger delete-btn" data-id="${r.id}">Удалить</button>
      </div>
    </div>
  `).join('');

  list.querySelectorAll('.load-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      loadRecord(+this.dataset.id);
    });
  });

  list.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      deleteRecord(+this.dataset.id);
    });
  });
}

/* ========= СРАВНЕНИЕ ========= */
function renderCompareSelects() {
  const recs = getRecords();
  const opts = '<option value="">— Выберите месяц —</option>' +
    recs.map(r => `<option value="${r.id}">${escapeHtml(r.month)}</option>`).join('');
  document.getElementById('compare1').innerHTML = opts;
  document.getElementById('compare2').innerHTML = opts;
}

function compareMonths() {
  const id1 = +document.getElementById('compare1').value;
  const id2 = +document.getElementById('compare2').value;
  if (!id1 || !id2) {
    alert('Выберите два месяца');
    return;
  }
  if (id1 === id2) {
    alert('Выберите разные месяцы');
    return;
  }

  const recs = getRecords();
  const a = recs.find(r => r.id === id1);
  const b = recs.find(r => r.id === id2);
  const box = document.getElementById('compareResult');

  const diff = {
    income: b.income - a.income,
    totalExp: b.totalExp - a.totalExp,
    balance: b.balance - a.balance,
    expRatio: b.expRatio - a.expRatio
  };

  const arrow = v => v > 0 ? `↑ +${v.toLocaleString('ru')}` : (v < 0 ? `↓ ${v.toLocaleString('ru')}` : '→ 0');
  const color = v => v > 0 ? '#11998e' : (v < 0 ? '#eb3349' : '#2c3e50');

  box.innerHTML = `
    <div class="results-grid">
      <div class="result-box">
        <div class="label">Изменение дохода</div>
        <div class="value" style="color:${color(diff.income)}">${arrow(diff.income)} ₽</div>
      </div>
      <div class="result-box">
        <div class="label">Изменение расходов</div>
        <div class="value" style="color:${color(-diff.totalExp)}">${arrow(diff.totalExp)} ₽</div>
      </div>
      <div class="result-box">
        <div class="label">Изменение остатка</div>
        <div class="value" style="color:${color(diff.balance)}">${arrow(diff.balance)} ₽</div>
      </div>
      <div class="result-box">
        <div class="label">Изменение доли расходов</div>
        <div class="value" style="color:${color(-diff.expRatio)}">${arrow(diff.expRatio.toFixed(1))} п.п.</div>
      </div>
    </div>
    <canvas id="compareChart" width="700" height="280" style="margin-top:16px;"></canvas>
  `;
  drawCompareChart(a, b);
}

function drawCompareChart(a, b) {
  const canvas = document.getElementById('compareChart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const labels = ['Доход', 'Расходы', 'Остаток'];
  const valsA = [a.income, a.totalExp, a.balance];
  const valsB = [b.income, b.totalExp, b.balance];
  const max = Math.max(...valsA, ...valsB, 1);

  const padL = 40, padR = 20, padT = 20, padB = 40;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const groupW = chartW / labels.length;
  const barW = groupW * 0.3;

  ctx.strokeStyle = '#cfd8dc';
  ctx.beginPath();
  ctx.moveTo(padL, padT);
  ctx.lineTo(padL, padT + chartH);
  ctx.lineTo(padL + chartW, padT + chartH);
  ctx.stroke();

  labels.forEach((lbl, i) => {
    const x0 = padL + i * groupW + groupW / 2;
    const hA = (Math.abs(valsA[i]) / max) * chartH;
    ctx.fillStyle = '#2a5298';
    ctx.fillRect(x0 - barW - 2, padT + chartH - hA, barW, hA);
    const hB = (Math.abs(valsB[i]) / max) * chartH;
    ctx.fillStyle = '#6a3093';
    ctx.fillRect(x0 + 2, padT + chartH - hB, barW, hB);

    ctx.fillStyle = '#2c3e50';
    ctx.font = '13px Segoe UI';
    ctx.textAlign = 'center';
    ctx.fillText(lbl, x0, padT + chartH + 20);
  });

  ctx.fillStyle = '#2a5298';
  ctx.fillRect(padL, 5, 14, 14);
  ctx.fillStyle = '#2c3e50';
  ctx.textAlign = 'left';
  ctx.fillText(a.month, padL + 20, 16);
  ctx.fillStyle = '#6a3093';
  ctx.fillRect(padL + 180, 5, 14, 14);
  ctx.fillStyle = '#2c3e50';
  ctx.fillText(b.month, padL + 200, 16);
}

/* ========= ИНИЦИАЛИЗАЦИЯ ========= */
document.addEventListener('DOMContentLoaded', function() {
  console.log('Скрипт загружен и готов к работе');

  renderCategories();
  renderHistory();
  renderCompareSelects();

  document.getElementById('addCatBtn').addEventListener('click', addCategory);
  document.getElementById('resetBtn').addEventListener('click', resetForm);
  document.getElementById('calcBtn').addEventListener('click', calculate);
  document.getElementById('compareBtn').addEventListener('click', compareMonths);
  document.getElementById('clearAllBtn').addEventListener('click', clearAllRecords);
});
