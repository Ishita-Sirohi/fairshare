/*
 * FairShare – UI layer
 * --------------------
 * Handles state, saving to localStorage, rendering, language and events.
 * All the maths lives in logic.js (window.FairShare), all text lives in
 * i18n.js (window.FairShareI18n), and the background lives in scene.js.
 *
 * Security note: user-typed text (names, descriptions) is ALWAYS inserted
 * with textContent via el(), never innerHTML, so nobody can inject HTML/JS.
 */
(function () {
  'use strict';

  const FS = window.FairShare;
  const I18N = window.FairShareI18n;
  const STORAGE_KEY = 'fairshare-data-v1';
  const LANG_KEY = 'fairshare-lang';
  const AVATAR_COLORS = ['#ffd166', '#06d6a0', '#4cc9f0', '#ef476f', '#9b7bff', '#ff9f68', '#a3e635', '#f472b6'];

  // ---------- DOM references ----------
  const $ = (id) => document.getElementById(id);
  const dom = {
    langSelect: $('langSelect'),
    groupSelect: $('groupSelect'),
    newGroupBtn: $('newGroupBtn'),
    renameGroupBtn: $('renameGroupBtn'),
    deleteGroupBtn: $('deleteGroupBtn'),
    personForm: $('personForm'),
    personName: $('personName'),
    peopleList: $('peopleList'),
    expenseCard: $('expenseCard'),
    expenseForm: $('expenseForm'),
    expenseFormTitle: $('expenseFormTitle'),
    expDesc: $('expDesc'),
    expAmount: $('expAmount'),
    expPaidBy: $('expPaidBy'),
    splitArea: $('splitArea'),
    splitHint: $('splitHint'),
    formError: $('formError'),
    expSubmit: $('expSubmit'),
    expCancel: $('expCancel'),
    balanceList: $('balanceList'),
    settleList: $('settleList'),
    copyBtn: $('copyBtn'),
    expenseList: $('expenseList'),
    totalSpent: $('totalSpent'),
    toast: $('toast'),
    modal: $('modal'),
    modalForm: $('modalForm'),
    modalTitle: $('modalTitle'),
    modalText: $('modalText'),
    modalInput: $('modalInput'),
    modalOk: $('modalOk'),
    modalCancel: $('modalCancel'),
  };

  // ---------- Helpers ----------
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  // ---------- Language ----------
  let lang = (function () {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved && I18N.STRINGS[saved]) return saved;
    } catch (err) { /* storage blocked – use browser language */ }
    return I18N.detectLanguage(navigator.language);
  })();

  /** t('toast.joined', { name: 'Ishita' }) -> text in the current language */
  function t(key, params) {
    return I18N.translate(lang, key, params);
  }

  /** Like t(), but placeholders can be DOM nodes (e.g. <strong>Rahul</strong>). */
  function tNodes(key, nodes) {
    const template = t(key);
    return template.split(/(\{\w+\})/).map((part) => {
      const match = part.match(/^\{(\w+)\}$/);
      return match && nodes[match[1]] !== undefined ? nodes[match[1]] : part;
    }).filter((part) => part !== '');
  }

  /** Fill every element marked with data-i18n / data-i18n-placeholder / data-i18n-title. */
  function applyStaticText() {
    document.documentElement.lang = I18N.LANGUAGES[lang].htmlLang;
    document.title = t('app.title');
    document.querySelectorAll('[data-i18n]').forEach((node) => { node.textContent = t(node.dataset.i18n); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => { node.placeholder = t(node.dataset.i18nPlaceholder); });
    document.querySelectorAll('[data-i18n-title]').forEach((node) => {
      node.title = t(node.dataset.i18nTitle);
      node.setAttribute('aria-label', t(node.dataset.i18nTitle));
    });
    dom.modalCancel.textContent = t('modal.cancel');
    if (window.FairShareScene) {
      window.FairShareScene.setHonkTexts({ 'scene.honk': t('scene.honk'), 'scene.honkCar': t('scene.honkCar') });
    }
  }

  function renderLanguages() {
    dom.langSelect.replaceChildren(...Object.entries(I18N.LANGUAGES).map(([code, info]) =>
      el('option', { value: code, selected: code === lang }, info.label)));
  }

  function setLanguage(code) {
    if (!I18N.STRINGS[code]) return;
    lang = code;
    try { localStorage.setItem(LANG_KEY, code); } catch (err) { /* ignore */ }
    applyStaticText();
    updateFormMode();
    render();
  }

  /** Tiny element builder: el('li', { class: 'x', onclick: fn }, 'text', childNode) */
  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([key, value]) => {
      if (value === false || value === null || value === undefined) return;
      if (key === 'class') node.className = value;
      else if (key === 'style') node.style.cssText = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else if (value === true) node.setAttribute(key, '');
      else node.setAttribute(key, value);
    });
    children.flat().forEach((child) => {
      if (child === null || child === undefined || child === false) return;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    });
    return node;
  }

  function colorFor(name) {
    let hash = 0;
    for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
    return AVATAR_COLORS[hash % AVATAR_COLORS.length];
  }

  function avatar(name) {
    const letter = (Array.from(name.trim())[0] || '?').toUpperCase();
    return el('span', { class: 'avatar', style: 'background:' + colorFor(name), 'aria-hidden': 'true' }, letter);
  }

  let toastTimer = null;
  function showToast(message, type) {
    dom.toast.textContent = message;
    dom.toast.className = 'toast show' + (type === 'error' ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { dom.toast.className = 'toast'; }, 2600);
  }

  /** Friendly replacement for prompt()/confirm(). Resolves to text, true, or null. */
  function openModal({ title, text = '', input = false, value = '', okText = 'OK', danger = false }) {
    return new Promise((resolve) => {
      dom.modalTitle.textContent = title;
      dom.modalText.textContent = text;
      dom.modalText.hidden = !text;
      dom.modalInput.hidden = !input;
      dom.modalInput.value = value;
      dom.modalOk.textContent = okText;
      dom.modalOk.className = 'btn ' + (danger ? 'btn-danger' : 'btn-primary');

      const finish = (result) => {
        dom.modalForm.onsubmit = null;
        dom.modalCancel.onclick = null;
        dom.modal.oncancel = null;
        if (dom.modal.open) dom.modal.close();
        resolve(result);
      };
      dom.modalForm.onsubmit = (e) => {
        e.preventDefault();
        finish(input ? dom.modalInput.value.trim() || null : true);
      };
      dom.modalCancel.onclick = () => finish(null);
      dom.modal.oncancel = (e) => { e.preventDefault(); finish(null); };

      dom.modal.showModal();
      if (input) { dom.modalInput.focus(); dom.modalInput.select(); }
    });
  }

  // ---------- State & storage ----------
  function makeGroup(name) {
    return { id: uid(), name: name, people: [], expenses: [] };
  }

  /** First visit: a demo trip so the live demo isn't empty. */
  function demoState() {
    const g = makeGroup('Goa Trip 🏖️');
    const [rahul, priya, aman, sneha] = ['Rahul', 'Priya', 'Aman', 'Sneha'].map((name) => ({ id: uid(), name }));
    g.people = [rahul, priya, aman, sneha];
    const all = g.people.map((p) => p.id);
    const now = Date.now();
    g.expenses = [
      { id: uid(), desc: 'Beach shack dinner', amount: 240000, paidBy: rahul.id, splitType: 'equal', splitAmong: all, createdAt: now - 3e5 },
      { id: uid(), desc: 'Scooter rental', amount: 150000, paidBy: priya.id, splitType: 'equal', splitAmong: [rahul.id, priya.id, aman.id], createdAt: now - 2e5 },
      { id: uid(), desc: 'Hotel (2 rooms)', amount: 600000, paidBy: aman.id, splitType: 'custom',
        customShares: { [rahul.id]: 200000, [priya.id]: 200000, [aman.id]: 100000, [sneha.id]: 100000 }, createdAt: now - 1e5 },
    ];
    return { activeGroupId: g.id, groups: [g] };
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && Array.isArray(saved.groups) && saved.groups.length > 0) return saved;
    } catch (err) {
      console.warn('Could not read saved data, starting fresh.', err);
    }
    return demoState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showToast(t('toast.saveFail'), 'error');
    }
  }

  let state = loadState();
  let editingId = null; // id of the expense being edited, or null

  function group() {
    return state.groups.find((g) => g.id === state.activeGroupId) || state.groups[0];
  }

  function nameOf(id) {
    const p = group().people.find((x) => x.id === id);
    return p ? p.name : '?';
  }

  function commit(message) {
    saveState();
    render();
    if (message) showToast(message);
  }

  // ---------- Rendering ----------
  function render() {
    if (window.FairShareScene) window.FairShareScene.setSign(t('scene.nextStop'), group().name);
    renderGroups();
    renderPeople();
    renderPaidBy();
    renderSplitArea();
    renderExpenses();
    renderBalancesAndSettle();
  }

  function renderGroups() {
    dom.groupSelect.replaceChildren(
      ...state.groups.map((g) => el('option', { value: g.id, selected: g.id === group().id }, g.name))
    );
  }

  function renderPeople() {
    const g = group();
    if (g.people.length === 0) {
      dom.peopleList.replaceChildren(el('li', { class: 'empty' }, t('people.empty')));
      return;
    }
    dom.peopleList.replaceChildren(...g.people.map((p) =>
      el('li', { class: 'chip' },
        avatar(p.name),
        el('span', null, p.name),
        el('button', { type: 'button', title: t('people.remove', { name: p.name }), 'aria-label': t('people.remove', { name: p.name }), onclick: () => removePerson(p.id) }, '×')
      )
    ));
  }

  function renderPaidBy() {
    const g = group();
    const current = dom.expPaidBy.value;
    dom.expPaidBy.replaceChildren(...g.people.map((p) => el('option', { value: p.id }, p.name)));
    if (g.people.some((p) => p.id === current)) dom.expPaidBy.value = current;
  }

  function getSplitType() {
    return dom.expenseForm.querySelector('input[name="splitType"]:checked').value;
  }

  /** Remember what the user already ticked/typed so re-rendering doesn't wipe it. */
  function readSplitInputs() {
    const known = new Set();
    const custom = {};
    let checked = null;
    dom.splitArea.querySelectorAll('[data-id]').forEach((input) => {
      known.add(input.dataset.id);
      if (input.type === 'checkbox') {
        checked = checked || new Set();
        if (input.checked) checked.add(input.dataset.id);
      } else {
        custom[input.dataset.id] = input.value;
      }
    });
    return { known, checked, custom };
  }

  function renderSplitArea(preset) {
    const g = group();
    const prev = preset || readSplitInputs();
    const type = getSplitType();

    if (g.people.length === 0) {
      dom.splitArea.replaceChildren(el('p', { class: 'empty' }, t('exp.needPeople')));
      updateSplitHint();
      return;
    }

    dom.splitArea.replaceChildren(...g.people.map((p) => {
      if (type === 'equal') {
        // New people (or no previous ticks) are included by default
        const isChecked = prev.checked === null || !prev.known.has(p.id) || prev.checked.has(p.id);
        return el('label', { class: 'split-row' },
          el('input', { type: 'checkbox', 'data-id': p.id, checked: isChecked, onchange: updateSplitHint }),
          avatar(p.name),
          el('span', { class: 'name' }, p.name)
        );
      }
      return el('label', { class: 'split-row' },
        avatar(p.name),
        el('span', { class: 'name' }, p.name),
        el('input', {
          type: 'number', min: '0', step: '0.01', inputmode: 'decimal', placeholder: '₹0',
          'data-id': p.id, value: prev.custom[p.id] || '', 'aria-label': t('exp.shareOf', { name: p.name }), oninput: updateSplitHint,
        })
      );
    }));
    updateSplitHint();
  }

  function updateSplitHint() {
    const hint = dom.splitHint;
    hint.className = 'hint';
    hint.textContent = '';
    const amount = FS.toPaise(dom.expAmount.value);
    const inputs = [...dom.splitArea.querySelectorAll('[data-id]')];
    if (inputs.length === 0) return;

    if (getSplitType() === 'equal') {
      const count = inputs.filter((i) => i.checked).length;
      if (count === 0) { hint.textContent = t('hint.tickOne'); hint.classList.add('bad'); return; }
      if (amount > 0) {
        const shares = FS.splitEqually(amount, Array(count).fill(0).map((_, i) => i));
        const share = FS.formatMoney(shares[0]);
        hint.textContent = count === 1 ? t('hint.eachOne', { amount: share }) : t('hint.eachMany', { amount: share, count: count });
      }
      return;
    }

    const assigned = inputs.reduce((s, i) => s + (FS.toPaise(i.value) || 0), 0);
    if (!(amount > 0)) { hint.textContent = t('hint.enterTotal'); return; }
    const left = amount - assigned;
    if (left === 0) { hint.textContent = t('hint.perfect'); hint.classList.add('ok'); }
    else if (left > 0) { hint.textContent = t('hint.left', { left: FS.formatMoney(left), total: FS.formatMoney(amount) }); }
    else { hint.textContent = t('hint.over', { amount: FS.formatMoney(left) }); hint.classList.add('bad'); }
  }

  function renderExpenses() {
    const g = group();
    const total = g.expenses.filter((e) => !e.isSettlement).reduce((s, e) => s + e.amount, 0);
    dom.totalSpent.textContent = total > 0 ? t('hist.total', { amount: FS.formatMoney(total) }) : '';

    if (g.expenses.length === 0) {
      dom.expenseList.replaceChildren(el('li', { class: 'empty' }, t('hist.empty')));
      return;
    }

    const newestFirst = [...g.expenses].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    dom.expenseList.replaceChildren(...newestFirst.map((e) => {
      let meta;
      let title = e.desc;
      if (e.isSettlement) {
        // Settlement titles are built on the fly so they follow the chosen language
        meta = t('hist.settlement');
        title = t('hist.settlementTitle', { from: nameOf(e.paidBy), to: nameOf(Object.keys(e.customShares)[0]) });
      } else if (e.splitType === 'custom') {
        meta = t('hist.custom', { name: nameOf(e.paidBy) });
      } else {
        meta = t('hist.split', { name: nameOf(e.paidBy), count: e.splitAmong.length });
      }

      return el('li', { class: 'expense-item' + (e.isSettlement ? ' settlement' : '') },
        el('span', { class: 'icon', 'aria-hidden': 'true' }, e.isSettlement ? '💸' : '🧾'),
        el('div', { class: 'info' },
          el('div', { class: 'title' }, title),
          el('div', { class: 'meta' }, meta)
        ),
        el('span', { class: 'amount' }, FS.formatMoney(e.amount)),
        el('div', { class: 'actions' },
          e.isSettlement ? null : el('button', { type: 'button', class: 'btn btn-tiny', title: t('hist.edit'), 'aria-label': t('hist.edit') + ': ' + title, onclick: () => startEdit(e.id) }, '✏️'),
          el('button', { type: 'button', class: 'btn btn-tiny', title: t('hist.delete'), 'aria-label': t('hist.delete') + ': ' + title, onclick: () => deleteExpense(e.id) }, '🗑️')
        )
      );
    }));
  }

  function renderBalancesAndSettle() {
    const g = group();
    const balances = FS.calculateBalances(g.people, g.expenses);
    const payments = FS.settleUp(balances);

    // Balances
    if (g.people.length === 0) {
      dom.balanceList.replaceChildren(el('li', { class: 'empty' }, t('bal.empty')));
    } else {
      const maxAbs = Math.max(1, ...Object.values(balances).map(Math.abs));
      dom.balanceList.replaceChildren(...g.people.map((p) => {
        const b = balances[p.id] || 0;
        let cls = 'neutral';
        let label = t('bal.settled');
        if (b > 0) { cls = 'positive'; label = t('bal.getsBack'); }
        if (b < 0) { cls = 'negative'; label = t('bal.owes'); }
        const width = Math.round((Math.abs(b) / maxAbs) * 100);
        return el('li', { class: 'balance-item' },
          avatar(p.name),
          el('span', { class: 'name' }, p.name),
          el('span', { class: 'status ' + cls },
            el('strong', null, FS.formatSigned(b)),
            el('small', null, label)),
          el('div', { class: 'bar-track', 'aria-hidden': 'true' },
            el('div', { class: 'bar ' + cls, style: 'width:' + width + '%' }))
        );
      }));
    }

    // Settle up
    if (payments.length === 0) {
      const text = g.expenses.length ? t('settle.allDone') : t('settle.noExpenses');
      dom.settleList.replaceChildren(el('li', { class: 'empty celebrate' }, text));
    } else {
      dom.settleList.replaceChildren(...payments.map((pay) =>
        el('li', { class: 'settle-item' },
          avatar(nameOf(pay.from)),
          el('span', { class: 'arrow', 'aria-hidden': 'true' }, '➜'),
          avatar(nameOf(pay.to)),
          el('span', { class: 'who' }, ...tNodes('settle.pays', {
            from: el('strong', null, nameOf(pay.from)),
            to: el('strong', null, nameOf(pay.to)),
          })),
          el('span', { class: 'amount' }, FS.formatMoney(pay.amount)),
          el('button', { type: 'button', class: 'btn btn-tiny btn-green', onclick: () => markPaid(pay) }, t('settle.markPaid'))
        )
      ));
    }
  }

  // ---------- Actions: groups ----------
  async function createGroup() {
    const name = await openModal({ title: t('modal.newGroup'), text: t('modal.newGroupHint'), input: true, okText: t('modal.create') });
    if (!name) return;
    const g = makeGroup(name.slice(0, 30));
    state.groups.push(g);
    state.activeGroupId = g.id;
    resetExpenseForm();
    commit(t('toast.groupCreated', { name: g.name }));
  }

  async function renameGroup() {
    const g = group();
    const name = await openModal({ title: t('modal.rename'), input: true, value: g.name, okText: t('modal.save') });
    if (!name) return;
    g.name = name.slice(0, 30);
    commit(t('toast.groupRenamed'));
  }

  async function deleteGroup() {
    const g = group();
    const ok = await openModal({
      title: t('modal.deleteQ', { name: g.name }),
      text: t('modal.deleteGroupText'),
      okText: t('modal.delete'), danger: true,
    });
    if (!ok) return;
    state.groups = state.groups.filter((x) => x.id !== g.id);
    if (state.groups.length === 0) state.groups.push(makeGroup(t('group.default')));
    state.activeGroupId = state.groups[0].id;
    resetExpenseForm();
    commit(t('toast.groupDeleted'));
  }

  // ---------- Actions: people ----------
  function addPerson(event) {
    event.preventDefault();
    const name = dom.personName.value.trim().replace(/\s+/g, ' ');
    const g = group();
    if (!name) return showToast(t('toast.typeName'), 'error');
    if (g.people.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
      return showToast(t('toast.dupName', { name: name }), 'error');
    }
    g.people.push({ id: uid(), name: name });
    dom.personName.value = '';
    dom.personName.focus();
    commit(t('toast.joined', { name: name }));
  }

  function removePerson(id) {
    const g = group();
    const involved = g.expenses.some((e) => e.paidBy === id || Object.keys(FS.getShares(e)).includes(id));
    if (involved) {
      return showToast(t('toast.involved', { name: nameOf(id) }), 'error');
    }
    const name = nameOf(id);
    g.people = g.people.filter((p) => p.id !== id);
    commit(t('toast.removed', { name: name }));
  }

  // ---------- Actions: expenses ----------
  function handleExpenseSubmit(event) {
    event.preventDefault();
    const g = group();
    const type = getSplitType();
    const existing = editingId ? g.expenses.find((e) => e.id === editingId) : null;

    const expense = {
      id: existing ? existing.id : uid(),
      desc: dom.expDesc.value.trim(),
      amount: FS.toPaise(dom.expAmount.value),
      paidBy: dom.expPaidBy.value,
      splitType: type,
      createdAt: existing ? existing.createdAt : Date.now(),
    };

    const inputs = [...dom.splitArea.querySelectorAll('[data-id]')];
    if (type === 'equal') {
      expense.splitAmong = inputs.filter((i) => i.checked).map((i) => i.dataset.id);
    } else {
      expense.customShares = {};
      inputs.forEach((i) => {
        if (i.value.trim() === '') return;
        expense.customShares[i.dataset.id] = FS.toPaise(i.value);
      });
    }

    const error = FS.validateExpense(expense, g.people.map((p) => p.id));
    if (error) {
      const params = Object.assign({}, error.params);
      if (error.code === 'customSum') {
        params.sum = FS.formatMoney(params.sum);
        params.total = FS.formatMoney(params.total);
      }
      dom.formError.textContent = t('err.' + error.code, params);
      return;
    }
    if (type === 'custom') {
      // Drop people whose share is ₹0 – they aren't part of this expense
      Object.keys(expense.customShares).forEach((id) => {
        if (expense.customShares[id] === 0) delete expense.customShares[id];
      });
    }

    if (existing) {
      g.expenses = g.expenses.map((e) => (e.id === existing.id ? expense : e));
    } else {
      g.expenses.push(expense);
    }
    const message = existing ? t('toast.updated') : t('toast.added', { name: expense.desc });
    resetExpenseForm();
    commit(message);
  }

  function startEdit(id) {
    const e = group().expenses.find((x) => x.id === id);
    if (!e) return;
    editingId = id;
    dom.expDesc.value = e.desc;
    dom.expAmount.value = (e.amount / 100).toString();
    dom.expPaidBy.value = e.paidBy;
    dom.expenseForm.querySelector('input[value="' + e.splitType + '"]').checked = true;

    const preset = { known: new Set(group().people.map((p) => p.id)), checked: null, custom: {} };
    if (e.splitType === 'custom') {
      Object.entries(e.customShares).forEach(([pid, paise]) => { preset.custom[pid] = (paise / 100).toString(); });
    } else {
      preset.checked = new Set(e.splitAmong);
    }
    renderSplitArea(preset);

    updateFormMode();
    dom.expCancel.classList.remove('hidden');
    dom.formError.textContent = '';
    dom.expenseCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    dom.expDesc.focus({ preventScroll: true });
  }

  function resetExpenseForm() {
    editingId = null;
    dom.expenseForm.reset();
    dom.formError.textContent = '';
    updateFormMode();
    dom.expCancel.classList.add('hidden');
    // After reset, start with everyone ticked again
    renderPaidBy();
    renderSplitArea({ known: new Set(), checked: null, custom: {} });
  }

  /** Form title + button text depend on whether we're adding or editing. */
  function updateFormMode() {
    dom.expenseFormTitle.textContent = editingId ? t('exp.editTitle') : t('exp.addTitle');
    dom.expSubmit.textContent = editingId ? t('exp.save') : t('exp.submit');
  }

  async function deleteExpense(id) {
    const e = group().expenses.find((x) => x.id === id);
    if (!e) return;
    const ok = await openModal({
      title: t('modal.deleteQ', { name: e.isSettlement ? t('hist.settlement') : e.desc }),
      text: t('modal.deleteExpText', { amount: FS.formatMoney(e.amount) }),
      okText: t('modal.delete'), danger: true,
    });
    if (!ok) return;
    group().expenses = group().expenses.filter((x) => x.id !== id);
    if (editingId === id) resetExpenseForm();
    commit(t('toast.expDeleted'));
  }

  /** Recording a payment = an expense paid by the debtor, owed fully by the creditor. */
  function markPaid(pay) {
    group().expenses.push({
      id: uid(),
      desc: 'Settlement',
      amount: pay.amount,
      paidBy: pay.from,
      splitType: 'custom',
      customShares: { [pay.to]: pay.amount },
      isSettlement: true,
      createdAt: Date.now(),
    });
    commit(t('toast.paid'));
  }

  async function copySummary() {
    const text = FS.buildSummary(group(), t);
    try {
      await navigator.clipboard.writeText(text);
    } catch (err) {
      // Fallback for older browsers / non-HTTPS pages
      const area = el('textarea', { style: 'position:fixed;opacity:0' });
      area.value = text;
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      if (!ok) return showToast(t('toast.copyFail'), 'error');
    }
    showToast(t('toast.copied'));
  }

  // ---------- Wire up events ----------
  dom.langSelect.addEventListener('change', () => setLanguage(dom.langSelect.value));
  dom.groupSelect.addEventListener('change', () => {
    state.activeGroupId = dom.groupSelect.value;
    resetExpenseForm();
    commit();
  });
  dom.newGroupBtn.addEventListener('click', createGroup);
  dom.renameGroupBtn.addEventListener('click', renameGroup);
  dom.deleteGroupBtn.addEventListener('click', deleteGroup);
  dom.personForm.addEventListener('submit', addPerson);
  dom.expenseForm.addEventListener('submit', handleExpenseSubmit);
  dom.expCancel.addEventListener('click', resetExpenseForm);
  dom.expAmount.addEventListener('input', updateSplitHint);
  dom.expenseForm.querySelectorAll('input[name="splitType"]').forEach((radio) =>
    radio.addEventListener('change', () => renderSplitArea()));
  dom.expenseForm.addEventListener('input', () => { dom.formError.textContent = ''; });
  dom.copyBtn.addEventListener('click', copySummary);

  renderLanguages();
  applyStaticText();
  updateFormMode();
  render();
})();
