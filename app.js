(function () {
  'use strict';

  const STORAGE_KEY = 'expense-records';

  const SEED_DATA = [
    { date: '2026-05-28', category: '交通費', amount: 1240, memo: '新宿→渋谷 往復',       status: 'settled', createdAt: '2026-05-28T09:00:00.000Z' },
    { date: '2026-05-30', category: '会議費', amount: 3850, memo: '社外MTG コーヒー代',   status: 'pending', createdAt: '2026-05-30T09:00:00.000Z' },
    { date: '2026-06-02', category: '消耗品', amount:  980, memo: 'ボールペン・付箋',     status: 'settled', createdAt: '2026-06-02T09:00:00.000Z' },
    { date: '2026-06-04', category: '接待費', amount: 12600, memo: '得意先 懇親会',       status: 'pending', createdAt: '2026-06-04T09:00:00.000Z' },
    { date: '2026-06-06', category: '通信費', amount: 5500, memo: 'スマートフォン月額',   status: 'pending', createdAt: '2026-06-06T09:00:00.000Z' },
  ];

  // --- ストレージ ---

  function loadAll() {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
  }

  function saveAll(records) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  }

  function seedIfEmpty() {
    if (localStorage.getItem(STORAGE_KEY) !== null) return;
    const seeded = SEED_DATA.map(d => ({ ...d, id: crypto.randomUUID() }));
    saveAll(seeded);
  }

  // --- CRUD ---

  function createExpense(fields) {
    const records = loadAll();
    const record = {
      id: crypto.randomUUID(),
      date: fields.date,
      category: fields.category,
      amount: fields.amount,
      memo: fields.memo,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    records.unshift(record);
    saveAll(records);
    return record;
  }

  function updateExpense(id, fields) {
    const records = loadAll();
    const idx = records.findIndex(r => r.id === id);
    if (idx === -1) return null;
    records[idx] = { ...records[idx], ...fields };
    saveAll(records);
    return records[idx];
  }

  function deleteExpense(id) {
    const records = loadAll().filter(r => r.id !== id);
    saveAll(records);
  }

  function toggleStatus(id) {
    const records = loadAll();
    const record = records.find(r => r.id === id);
    if (!record) return null;
    const next = record.status === 'pending' ? 'settled' : 'pending';
    return updateExpense(id, { status: next });
  }

  // --- 状態 ---

  let selectedId = null;
  let editingId = null;

  // --- ユーティリティ ---

  function formatAmount(n) {
    return '¥' + Number(n).toLocaleString('ja-JP');
  }

  function formatDate(str) {
    const [y, m, d] = str.split('-');
    return `${y}年${m}月${d}日`;
  }

  function formatCreatedAt(iso) {
    const dt = new Date(iso);
    return dt.toLocaleString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  function badgeHtml(status) {
    return status === 'pending'
      ? '<span class="badge-pending">申請中</span>'
      : '<span class="badge-settled">精算済</span>';
  }

  function filteredRecords(query) {
    const all = loadAll().slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (!query) return all;
    const q = query.toLowerCase();
    return all.filter(r =>
      r.memo.toLowerCase().includes(q) || r.category.includes(q)
    );
  }

  // --- パネル切替 ---

  function showPane(mode) {
    ['empty', 'detail', 'form'].forEach(m => {
      document.getElementById(`pane-${m}`).classList.toggle('hidden', m !== mode);
    });
  }

  // --- レンダリング ---

  function renderSummary() {
    const all = loadAll();
    const total = all.reduce((s, r) => s + r.amount, 0);
    const pending = all.filter(r => r.status === 'pending').length;
    const settled = all.filter(r => r.status === 'settled').length;
    document.getElementById('summary-total').textContent = formatAmount(total);
    document.getElementById('summary-pending').textContent = `申請中 ${pending}件`;
    document.getElementById('summary-settled').textContent = `精算済 ${settled}件`;
  }

  function renderList() {
    const query = document.getElementById('search-input').value.trim();
    const records = filteredRecords(query);
    const list = document.getElementById('expense-list');

    if (records.length === 0) {
      list.innerHTML = '<p class="text-sm text-gray-400 text-center mt-8">該当する経費がありません。</p>';
      return;
    }

    list.innerHTML = records.map(r => {
      const selected = r.id === selectedId ? ' selected' : '';
      const memoSnippet = r.memo.length > 24 ? r.memo.slice(0, 24) + '…' : r.memo;
      return `
        <div class="expense-card${selected}" data-id="${r.id}">
          <div class="flex justify-between items-start mb-1">
            <span class="text-sm text-gray-500">${r.date}</span>
            ${badgeHtml(r.status)}
          </div>
          <div class="font-bold text-base mb-1" style="color:#c15f3c;">${formatAmount(r.amount)}</div>
          <div class="flex gap-2 text-xs text-gray-500">
            <span class="bg-gray-100 rounded px-1.5 py-0.5">${r.category}</span>
            ${memoSnippet ? `<span class="truncate">${escapeHtml(memoSnippet)}</span>` : ''}
          </div>
        </div>`;
    }).join('');

    list.querySelectorAll('.expense-card').forEach(card => {
      card.addEventListener('click', () => selectCard(card.dataset.id));
    });
  }

  function renderDetail(id) {
    const record = loadAll().find(r => r.id === id);
    if (!record) return;

    document.getElementById('detail-badge').innerHTML = badgeHtml(record.status);
    document.getElementById('detail-date').textContent = formatDate(record.date);
    document.getElementById('detail-category').textContent = record.category;
    document.getElementById('detail-amount').textContent = formatAmount(record.amount);
    document.getElementById('detail-memo').textContent = record.memo || '—';
    document.getElementById('detail-created').textContent = formatCreatedAt(record.createdAt);

    const toggleBtn = document.getElementById('btn-toggle-status');
    toggleBtn.textContent = record.status === 'pending' ? '精算済にする' : '申請中に戻す';

    showPane('detail');
  }

  function renderForm(id) {
    editingId = id ?? null;
    document.getElementById('form-title').textContent = editingId ? '編集' : '新規登録';
    clearErrors();

    if (editingId) {
      const record = loadAll().find(r => r.id === editingId);
      document.getElementById('field-date').value = record.date;
      document.getElementById('field-category').value = record.category;
      document.getElementById('field-amount').value = record.amount;
      document.getElementById('field-memo').value = record.memo;
    } else {
      document.getElementById('expense-form').reset();
      document.getElementById('field-date').value = new Date().toISOString().slice(0, 10);
    }

    showPane('form');
  }

  // --- バリデーション ---

  function validateForm() {
    let valid = true;
    const date = document.getElementById('field-date').value;
    const category = document.getElementById('field-category').value;
    const amount = parseInt(document.getElementById('field-amount').value, 10);

    setError('err-date', !date);
    setError('err-category', !category);
    setError('err-amount', !amount || amount < 1 || !Number.isInteger(amount));

    if (!date || !category || !amount || amount < 1) valid = false;
    return valid;
  }

  function setError(id, show) {
    document.getElementById(id).classList.toggle('hidden', !show);
  }

  function clearErrors() {
    ['err-date', 'err-category', 'err-amount'].forEach(id => setError(id, false));
  }

  // --- アクション ---

  function selectCard(id) {
    selectedId = id;
    renderList();
    renderDetail(id);
  }

  function handleSave() {
    if (!validateForm()) return;

    const fields = {
      date: document.getElementById('field-date').value,
      category: document.getElementById('field-category').value,
      amount: parseInt(document.getElementById('field-amount').value, 10),
      memo: document.getElementById('field-memo').value.trim(),
    };

    let saved;
    if (editingId) {
      saved = updateExpense(editingId, fields);
      selectedId = editingId;
    } else {
      saved = createExpense(fields);
      selectedId = saved.id;
    }

    editingId = null;
    renderSummary();
    renderList();
    renderDetail(selectedId);
  }

  function handleDelete() {
    if (!selectedId) return;
    if (!confirm('この経費を削除しますか？')) return;
    deleteExpense(selectedId);
    selectedId = null;
    editingId = null;
    renderSummary();
    renderList();
    showPane('empty');
  }

  function handleToggleStatus() {
    if (!selectedId) return;
    toggleStatus(selectedId);
    renderSummary();
    renderList();
    renderDetail(selectedId);
  }

  function handleCancel() {
    if (selectedId) {
      renderDetail(selectedId);
    } else {
      showPane('empty');
    }
  }

  // --- エスケープ ---

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // --- イベントバインド ---

  function bindEvents() {
    document.getElementById('btn-new').addEventListener('click', () => {
      selectedId = null;
      renderList();
      renderForm(null);
    });

    document.getElementById('search-input').addEventListener('input', renderList);

    document.getElementById('btn-save').addEventListener('click', handleSave);
    document.getElementById('btn-cancel').addEventListener('click', handleCancel);
    document.getElementById('btn-edit').addEventListener('click', () => renderForm(selectedId));
    document.getElementById('btn-delete').addEventListener('click', handleDelete);
    document.getElementById('btn-toggle-status').addEventListener('click', handleToggleStatus);
  }

  // --- 初期化 ---

  function init() {
    seedIfEmpty();
    bindEvents();
    renderSummary();
    renderList();
    showPane('empty');
  }

  init();

})();
