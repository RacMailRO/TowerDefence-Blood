/** Every number that is shown goes through here: Romanian separators and never more than two decimals, `d` for fewer. `fixed` keeps the zeros at the end. */
export const num = (n, d = 2, fixed = false) => { const most = Math.min(d, 2); return n.toLocaleString("ro-RO", { minimumFractionDigits: fixed ? most : 0, maximumFractionDigits: most }); };
