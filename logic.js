/*
 * FairShare – core logic
 * ----------------------
 * Pure functions only: no DOM, no localStorage. This keeps the maths easy
 * to test (see tests/logic.test.js) and separate from the UI (app.js).
 *
 * IMPORTANT: all money is stored as integer PAISE (₹1 = 100 paise).
 * Floating point maths is not exact (0.1 + 0.2 !== 0.3), so integers keep
 * every balance exact and guarantee that all balances add up to 0.
 */
(function (root) {
  'use strict';

  /** "123.45" (rupees, string or number) -> 12345 (paise). Returns NaN if invalid. */
  function toPaise(value) {
    if (value === '' || value === null || value === undefined) return NaN;
    const n = Number(value);
    if (!Number.isFinite(n)) return NaN;
    return Math.round(n * 100);
  }

  /** 12345 -> "₹123.45", 20000 -> "₹200". Always formats the absolute value. */
  function formatMoney(paise) {
    const abs = Math.abs(paise);
    const hasFraction = abs % 100 !== 0;
    return '₹' + (abs / 100).toLocaleString('en-IN', {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2,
    });
  }

  /** 390000 -> "+₹3,900", -70000 -> "−₹700", 0 -> "₹0" (uses a real minus sign). */
  function formatSigned(paise) {
    if (paise > 0) return '+' + formatMoney(paise);
    if (paise < 0) return '\u2212' + formatMoney(paise);
    return formatMoney(0);
  }

  /**
   * Split an amount equally. Leftover paise (e.g. ₹100 / 3) are given one
   * by one to the first people, so the shares always add up exactly.
   * splitEqually(10000, ['a','b','c']) -> { a: 3334, b: 3333, c: 3333 }
   */
  function splitEqually(amount, ids) {
    const shares = {};
    if (!ids || ids.length === 0) return shares;
    const base = Math.floor(amount / ids.length);
    let remainder = amount - base * ids.length;
    ids.forEach(function (id) {
      shares[id] = base + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder--;
    });
    return shares;
  }

  /** How much each person "consumed" in an expense: { personId: paise } */
  function getShares(expense) {
    if (expense.splitType === 'custom') return Object.assign({}, expense.customShares);
    return splitEqually(expense.amount, expense.splitAmong);
  }

  /**
   * Returns null if the expense is valid, otherwise an error object
   * { code, params } – e.g. { code: 'customSum', params: { sum, total } }.
   * The UI turns the code into a sentence in the chosen language (i18n.js).
   */
  function validateExpense(expense, peopleIds) {
    const known = new Set(peopleIds);
    const fail = function (code, params) { return { code: code, params: params || {} }; };
    if (!expense.desc || !expense.desc.trim()) return fail('desc');
    if (!Number.isInteger(expense.amount) || expense.amount <= 0) return fail('amount');
    if (expense.amount > 1e11) return fail('tooLarge');
    if (!known.has(expense.paidBy)) return fail('paidBy');

    if (expense.splitType === 'custom') {
      const entries = Object.entries(expense.customShares || {});
      let sum = 0;
      for (const [id, share] of entries) {
        if (!known.has(id)) return fail('unknownPerson');
        if (!Number.isInteger(share) || share < 0) return fail('customNegative');
        sum += share;
      }
      if (sum === 0) return fail('customEmpty');
      if (sum !== expense.amount) return fail('customSum', { sum: sum, total: expense.amount });
      return null;
    }

    const among = expense.splitAmong || [];
    if (among.length === 0) return fail('selectOne');
    if (among.some(function (id) { return !known.has(id); })) return fail('unknownPerson');
    return null;
  }

  /**
   * Net balance per person (in paise).
   *   positive -> should get money back
   *   negative -> owes money
   * The payer's balance goes up by the full amount; everyone's balance goes
   * down by their share. The total of all balances is always exactly 0.
   */
  function calculateBalances(people, expenses) {
    const balances = {};
    people.forEach(function (p) { balances[p.id] = 0; });
    expenses.forEach(function (e) {
      balances[e.paidBy] = (balances[e.paidBy] || 0) + e.amount;
      const shares = getShares(e);
      Object.keys(shares).forEach(function (id) {
        balances[id] = (balances[id] || 0) - shares[id];
      });
    });
    return balances;
  }

  /**
   * Greedy settle-up: repeatedly match the biggest debtor with the biggest
   * creditor. Each payment clears at least one person, so it needs at most
   * (n - 1) payments. Finding the true minimum is NP-hard in general, but
   * greedy is fast (O(n log n)) and gives a good answer in practice.
   * Returns [{ from, to, amount }]
   */
  function settleUp(balances) {
    const creditors = [];
    const debtors = [];
    Object.keys(balances).forEach(function (id) {
      const b = balances[id];
      if (b > 0) creditors.push({ id: id, amount: b });
      else if (b < 0) debtors.push({ id: id, amount: -b });
    });
    const biggestFirst = function (a, b) { return b.amount - a.amount; };
    creditors.sort(biggestFirst);
    debtors.sort(biggestFirst);

    const payments = [];
    let i = 0;
    let j = 0;
    while (i < debtors.length && j < creditors.length) {
      const pay = Math.min(debtors[i].amount, creditors[j].amount);
      payments.push({ from: debtors[i].id, to: creditors[j].id, amount: pay });
      debtors[i].amount -= pay;
      creditors[j].amount -= pay;
      if (debtors[i].amount === 0) i++;
      if (creditors[j].amount === 0) j++;
    }
    return payments;
  }

  /**
   * Plain-text summary ready to paste into WhatsApp.
   * t(key, params) is the translator from i18n.js, so the summary comes out
   * in whichever language the user has chosen.
   */
  function buildSummary(group, t) {
    const nameOf = function (id) {
      const p = group.people.find(function (x) { return x.id === id; });
      return p ? p.name : '?';
    };
    const total = group.expenses
      .filter(function (e) { return !e.isSettlement; })
      .reduce(function (s, e) { return s + e.amount; }, 0);
    const balances = calculateBalances(group.people, group.expenses);
    const payments = settleUp(balances);

    const lines = ['💸 *FairShare – ' + group.name + '*', t('sum.total', { amount: formatMoney(total) }), ''];
    lines.push('*' + t('sum.balances') + '*');
    group.people.forEach(function (p) {
      const b = balances[p.id] || 0;
      if (b > 0) lines.push('• ' + t('sum.getsBack', { name: p.name, amount: formatMoney(b) }) + ' (' + formatSigned(b) + ')');
      else if (b < 0) lines.push('• ' + t('sum.owes', { name: p.name, amount: formatMoney(b) }) + ' (' + formatSigned(b) + ')');
      else lines.push('• ' + t('sum.settled', { name: p.name }));
    });
    lines.push('');
    if (payments.length === 0) {
      lines.push(t('sum.allSettled'));
    } else {
      lines.push('*' + t('sum.whoPays') + '*');
      payments.forEach(function (pay) {
        lines.push('• ' + nameOf(pay.from) + ' → ' + nameOf(pay.to) + ': ' + formatMoney(pay.amount));
      });
    }
    return lines.join('\n');
  }

  const api = {
    toPaise: toPaise,
    formatMoney: formatMoney,
    formatSigned: formatSigned,
    splitEqually: splitEqually,
    getShares: getShares,
    validateExpense: validateExpense,
    calculateBalances: calculateBalances,
    settleUp: settleUp,
    buildSummary: buildSummary,
  };

  // Works in the browser (window.FairShare) and in Node (require) for tests.
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FairShare = api;
})(typeof window !== 'undefined' ? window : globalThis);
