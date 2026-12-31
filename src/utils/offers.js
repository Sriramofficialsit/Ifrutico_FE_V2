// Shared formatting for the public offer pages
export const rs = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const fmtDay = (ymd, opts = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', opts);
