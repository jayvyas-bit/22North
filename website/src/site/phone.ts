// Catches mobile numbers that are obviously typed in to get past the form (9999999999, 9876543210, 9876598765).
// Plain function, no imports: the checkout page and the server both use it. It is deliberately narrow, because turning a real customer away costs more than letting a fake one through.
export function fakePhone(phone: string): boolean {
  const p = phone.replace(/\D/g, "");
  if (p.length !== 10) return false;
  if (/^(\d)\1{9}$/.test(p)) return true; // one digit ten times
  if (p.slice(0, 5) === p.slice(5)) return true; // the same five digits twice
  const step = (n: number) => [...p].every((d, i) => i === 0 || (Number(d) - Number(p[i - 1]) + 10) % 10 === n);
  return step(1) || step(9); // 6789012345 going up or 9876543210 going down
}
