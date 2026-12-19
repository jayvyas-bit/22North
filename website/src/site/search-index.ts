// Search suggestions come from the live catalogue.
type S = { name: string; type: string; price: number; slug: string };
export const suggest = (list: S[], q: string) => { const t = q.trim().toLowerCase(); return t ? list.filter((s) => `${s.name} ${s.type}`.toLowerCase().includes(t)).slice(0, 5) : []; };
