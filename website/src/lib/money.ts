// The only place prices are formatted. Rupees for catalogue/cart values, paise for anything that comes from an order.
const fmt = (n: number) => "₹" + n.toLocaleString("en-IN");
export const inr = (rupees: number) => fmt(rupees);
export const inrPaise = (paise: number) => fmt(paise / 100);
