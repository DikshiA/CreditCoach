// Scoring engine. Weights are our own model, based on the factors credit bureaus commonly use.
const WEIGHTS = { payment: 35, usage: 30, age: 15, mix: 10, enquiries: 10 };
const NAMES = { payment: 'Payment history', usage: 'Credit card usage', age: 'Credit age', mix: 'Credit mix', enquiries: 'New enquiries' };

function factors(p) {
  const used = p.limit > 0 ? (p.used / p.limit) * 100 : null;
  return {
    payment: Math.max(0, 1 - p.missed * 0.2) * (p.defaulted ? 0.4 : 1),
    usage: used === null ? 0.6 : used <= 30 ? 1 : Math.max(0, 1 - (used - 30) / 70),
    age: Math.min(p.years / 7, 1),
    mix: p.cards && p.loans ? 1 : p.cards || p.loans ? 0.6 : 0.3,
    enquiries: Math.max(0, 1 - p.enquiries * 0.2)
  };
}

function scoreOf(p) {
  const f = factors(p);
  const total = Object.keys(WEIGHTS).reduce((sum, k) => sum + f[k] * WEIGHTS[k], 0);
  return Math.round(300 + total * 6); // range 300 to 900
}

function analyze(p) {
  const score = scoreOf(p);
  const f = factors(p);
  const plan = [];
  // Each action is re-scored, so the gain shown comes from the same engine.
  const add = (when, change, title, how) => {
    const gain = scoreOf({ ...p, ...change }) - score;
    if (gain > 0) plan.push({ when, gain, title, how });
  };
  if (p.limit > 0 && p.used > p.limit * 0.3)
    add('1-2 months', { used: p.limit * 0.3 },
      `Bring card balance down to ₹${Math.floor(p.limit * 0.3).toLocaleString('en-IN')}`,
      `Repay ₹${Math.ceil(p.used - p.limit * 0.3).toLocaleString('en-IN')} so you use under 30% of your limit.`);
  if (p.enquiries > 0)
    add('6-12 months', { enquiries: 0 }, 'Pause new loan and card applications', 'Each application can add a hard enquiry.');
  if (p.missed > 0)
    add('12 months', { missed: 0 }, 'Pay every bill on time', 'Turn on auto-pay for at least the minimum due, and pay the full amount when you can.');
  if (p.defaulted)
    add('Long term', { defaulted: false }, 'Clear the defaulted or settled account', 'Pay the dues, ask the lender for a closure letter and check your report is updated. The mark can stay for years.');
  if (p.years < 7)
    add('Long term', { years: p.years + 2 }, 'Keep your oldest account open', 'Gain shown is after 2 more years of history.');
  plan.sort((a, b) => b.gain - a.gain);
  const band = score >= 750 ? 'Excellent' : score >= 700 ? 'Good' : score >= 600 ? 'Fair' : 'Needs work';
  return {
    score, band, plan,
    factors: Object.keys(WEIGHTS).map(k => ({ name: NAMES[k], weight: WEIGHTS[k], percent: Math.round(f[k] * 100) }))
  };
}

function validate(b) {
  const p = {};
  for (const [k, max] of Object.entries({ limit: 1e8, used: 1e8, missed: 12, years: 60, enquiries: 50 })) {
    const n = Number(b[k]);
    if (b[k] === '' || b[k] == null || !Number.isFinite(n) || n < 0 || n > max) throw new Error(`Enter a value from 0 to ${max} for "${k}"`);
    p[k] = n;
  }
  for (const k of ['cards', 'loans', 'defaulted']) p[k] = b[k] === true;
  return p;
}

module.exports = { analyze, validate };
