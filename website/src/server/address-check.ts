import { fakePhone } from "../site/phone";

// Plain checks on a delivery address before a parcel is booked. Pure functions (the only import is another pure one), so they run anywhere and are easy to test.
// A wrong address or phone is the commonest reason a parcel comes back, and a returned parcel costs the delivery both ways.
export type AddrIn = { name?: string; phone?: string; line1?: string; line2?: string; city?: string; state?: string; pincode?: string };
export type Warning = { code: string; text: string; level: "stop" | "check" };

// First digit of an Indian pincode by state (India Post zones). Border pincodes do exist, so a mismatch is a "check", never a block.
const ZONE: [RegExp, string][] = [
  [/delhi|haryana|punjab|himachal|jammu|kashmir|ladakh|chandigarh/, "1"],
  [/uttar pradesh|uttarakhand|uttaranchal/, "2"],
  [/rajasthan|gujarat|daman|diu|dadra|nagar haveli/, "3"],
  [/maharashtra|goa|madhya pradesh|chhattisgarh/, "4"],
  [/andhra|telangana|karnataka/, "5"],
  [/kerala|tamil|lakshadweep/, "6"],
  [/puducherry|pondicherry/, "56"],
  [/west bengal|odisha|orissa|assam|sikkim|meghalaya|manipur|mizoram|nagaland|tripura|arunachal|andaman/, "7"],
  [/bihar|jharkhand/, "8"],
];
export const zoneDigits = (state: string): string | null => { const s = state.toLowerCase(); return ZONE.find(([re]) => re.test(s))?.[1] ?? null; };

const PLACEHOLDER = /^(test|testing|asdf+|qwer\w*|xxx+|abc+|na|n\/a|none|nil|no|null|dummy|address|my address|house|home|street|sample)$/i;
const digits = (s: string) => s.replace(/\D/g, "");

export function checkAddress(a: AddrIn): Warning[] {
  const w: Warning[] = [], line1 = (a.line1 ?? "").trim(), line2 = (a.line2 ?? "").trim(), full = `${line1} ${line2}`.trim();
  const pin = (a.pincode ?? "").trim(), ph = digits(a.phone ?? "").replace(/^(?:91|0)(?=\d{10}$)/, "");
  if (!/^\d{6}$/.test(pin)) w.push({ code: "pin_format", level: "stop", text: "The pincode is not 6 digits. The courier cannot book it." });
  else if (pin[0] === "0") w.push({ code: "pin_first", level: "stop", text: "No Indian pincode starts with 0. Check the pincode with the customer." });
  else if (pin[0] === "9") w.push({ code: "pin_army", level: "check", text: "Pincodes starting with 9 are army post offices. Couriers usually cannot deliver there." });
  else if (a.state && (() => { const z = zoneDigits(a.state!); return z !== null && !z.includes(pin[0]); })()) w.push({ code: "pin_state", level: "check", text: `Pincode ${pin} does not look like it belongs to ${a.state}. Check it, or the parcel may go to the wrong place.` });
  if (!/^[6-9]\d{9}$/.test(ph)) w.push({ code: "phone", level: "stop", text: "The phone number is not a 10-digit Indian mobile number. The courier needs it to call the customer." });
  else if (fakePhone(ph)) w.push({ code: "phone_fake", level: "check", text: "The phone number looks made up. Try the email or WhatsApp to confirm." });
  if (!line1) w.push({ code: "line_empty", level: "stop", text: "The address line is empty." });
  else if (!digits(full).length && line1.length < 25 && !/\b(near|opp|behind|beside)\b/i.test(full)) w.push({ code: "no_number", level: "check", text: "There is no house, flat or building number. Parcels to a bare street name often fail." });
  if (line1 && (full.length < 10 || line1.length < 6)) w.push({ code: "line_short", level: "check", text: "The address is very short. Ask the customer for the full address and a landmark." });
  if (line1 && /^[\d\s,./-]+$/.test(line1)) w.push({ code: "line_digits", level: "stop", text: "The address is only numbers." });
  if (line1 && (PLACEHOLDER.test(line1) || PLACEHOLDER.test(line2) || /^(.)\1{3,}$/.test(line1.replace(/\s/g, "")))) w.push({ code: "placeholder", level: "stop", text: "The address looks like placeholder text, not a real address." });
  if ((a.name ?? "").trim().length < 2 || PLACEHOLDER.test((a.name ?? "").trim())) w.push({ code: "name", level: "check", text: "The name looks incomplete." });
  if (!(a.city ?? "").trim()) w.push({ code: "city", level: "check", text: "The city is empty." });
  return w;
}

const key = (a: AddrIn) => `${digits(a.pincode ?? "")}|${(a.line1 ?? "").toLowerCase().replace(/[^a-z0-9]/g, "")}`;
/** Other orders that went to the same address under a different phone, or the same phone under a different name: worth a look before shipping cash on delivery. */
export function sameAddressElsewhere(a: AddrIn, others: (AddrIn & { id: string })[]): Warning[] {
  const w: Warning[] = [], k = key(a), ph = digits(a.phone ?? "").slice(-10);
  if (k.length < 12) return w;
  const dupAddr = others.filter((o) => key(o) === k && digits(o.phone ?? "").slice(-10) !== ph);
  if (dupAddr.length) w.push({ code: "dup_addr", level: "check", text: `The same address has ${dupAddr.length} other order${dupAddr.length > 1 ? "s" : ""} under a different phone number (${dupAddr.slice(0, 3).map((o) => o.id).join(", ")}).` });
  const dupPhone = others.filter((o) => ph.length === 10 && digits(o.phone ?? "").slice(-10) === ph && key(o) !== k);
  if (dupPhone.length) w.push({ code: "dup_phone", level: "check", text: `This phone number is on ${dupPhone.length} other order${dupPhone.length > 1 ? "s" : ""} to a different address (${dupPhone.slice(0, 3).map((o) => o.id).join(", ")}).` });
  return w;
}
