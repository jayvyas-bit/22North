import { describe, it, expect, vi } from 'vitest'
import { payees, stockBought, stockRows, vendorCosts, orderShort, inr, fmtQty, avgCost, stockOf, materialCost, productCost, canMake, planBatch, invoiceTotals, shares, balanceOf, rupeesInWords, fyOf, fyMonths, monthReport, todayISO, nice, splitGst, expenseCost, gstPosition, shopSale, giftReversal, creditAtRisk, hsnSummary, salesRegister, salesBy, partnerSpend, restockBlocked, type State, type Movement, type Invoice } from '../store'

const base: State = { orders: [], inputTax: [], archivedProducts: [], channels: [], returns: [], gifts: [], split: {}, payments: [], products: [], customers: [], invoices: [], offlineSales: [], recipes: [], batches: [], invites: [], inviteNames: {}, partners: [], places: [], items: [], suppliers: [], movements: [], ledger: [], expenses: [] }
const mv = (o: Partial<Movement>): Movement => ({ id: Math.random().toString(), itemId: 'a', placeId: 'p', qty: 0, kind: 'receipt', at: '2026-01-01', ...o })

describe('formatting', () => {
  it('inr uses Indian grouping', () => {
    expect(inr(1234567)).toBe('₹12,34,567')
    expect(inr(10.5)).toBe('₹10.50')
    expect(inr(-250)).toBe('-₹250')
  })
  it('fmtQty trims decimals', () => { expect(fmtQty(2.5)).toBe('2.5'); expect(fmtQty(1000)).toBe('1,000') })
})

describe('invoice GST', () => {
  it('splits CGST/SGST within state', () => {
    const t = invoiceTotals([{ qty: 2, price: 500, gst: 5 }], true)
    expect(t).toEqual({ taxable: 1000, cgst: 25, sgst: 25, igst: 0, total: 1050 })
  })
  it('uses IGST across states', () => {
    const t = invoiceTotals([{ qty: 1, price: 1000, gst: 18 }], false)
    expect(t.igst).toBe(180); expect(t.cgst).toBe(0); expect(t.total).toBe(1180)
  })
  it('mixed rates add up; odd paise keep CGST+SGST equal to total tax', () => {
    const t = invoiceTotals([{ qty: 1, price: 100.01, gst: 5 }, { qty: 3, price: 33.33, gst: 18 }], true)
    expect(Math.round((t.cgst + t.sgst) * 100)).toBe(Math.round((t.total - t.taxable) * 100))
  })
  it('empty invoice is zero', () => { expect(invoiceTotals([], true).total).toBe(0) })
})

describe('costing', () => {
  const st: State = {
    ...base,
    movements: [mv({ itemId: 'wax', qty: 1000, unitCost: 0.2 }), mv({ itemId: 'wax', qty: 1000, unitCost: 0.4 }), mv({ itemId: 'jar', qty: 10, unitCost: 30 })],
    recipes: [{ id: 'r', name: 'Candle', outputItemId: 'cand', lines: [{ itemId: 'wax', qty: 200 }, { itemId: 'jar', qty: 1 }] }],
    products: [{ id: 'p1', name: 'Candle', itemId: 'cand', price: 500, gst: 5, extras: [{ label: 'Transport', amount: 5 }, { label: 'Labour', amount: 10 }] }],
  }
  it('weighted average cost', () => { expect(avgCost(st, 'wax')).toBeCloseTo(0.3) })
  it('material cost from recipe', () => { expect(materialCost(st, 'cand')).toBeCloseTo(90) })
  it('product cost adds other costs', () => { expect(productCost(st, st.products[0])).toBeCloseTo(105) })
  it('unknown when a material has no cost', () => {
    expect(materialCost({ ...st, movements: st.movements.filter(m => m.itemId !== 'jar') }, 'cand')).toBeUndefined()
  })
  it('no recipe and no purchases means unknown', () => {
    expect(productCost(base, { id: 'x', name: 'x', itemId: 'zz', price: 1, gst: 5 })).toBeUndefined()
  })
  it('canMake is limited by the scarcest material', () => {
    expect(canMake(st, 'cand')).toBe(10)
    expect(canMake({ ...st, movements: [...st.movements, mv({ itemId: 'jar', qty: -8, kind: 'dispatch' })] }, 'cand')).toBe(2)
  })
  it('stock sums by place', () => {
    const s = { ...base, movements: [mv({ qty: 10, placeId: 'p' }), mv({ qty: 5, placeId: 'q' }), mv({ qty: -3, placeId: 'p', kind: 'dispatch' })] }
    expect(stockOf(s, 'a', 'p')).toBe(7); expect(stockOf(s, 'a')).toBe(12)
  })
  it('planBatch flags shortage and gives unit cost', () => {
    expect(planBatch(st, 'r', 'p', 15, 0).short).toBe(true)
    const ok = planBatch(st, 'r', 'p', 5, 0)
    expect(ok.unitCost).toBeCloseTo(90)
  })
})

describe('partners', () => {
  const two = { ...base, partners: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }] }
  it('equal split by default', () => {
    const s = shares(two, 300); expect(s.map(x => x.amount)).toEqual([100, 100, 100])
  })
  it('custom split used only when it sums to 100', () => {
    expect(shares({ ...two, split: { a: 50, b: 30, c: 20 } }, 1000).map(x => x.amount)).toEqual([500, 300, 200])
    expect(shares({ ...two, split: { a: 50, b: 30, c: 30 } }, 300).map(x => x.amount)).toEqual([100, 100, 100])
  })
})

describe('receivables', () => {
  const inv = { id: 'i', total: 1000, cancelled: false } as unknown as Invoice
  it('balance is total less payments', () => {
    const s = { ...base, payments: [{ id: 'x', invoiceId: 'i', amount: 400, date: '2026-01-02' }] } as unknown as State
    expect(balanceOf(s, inv)).toBe(600)
  })
  it('cancelled invoice owes nothing', () => { expect(balanceOf(base, { ...inv, cancelled: true } as Invoice)).toBe(0) })
  it('never negative', () => {
    const s = { ...base, payments: [{ id: 'x', invoiceId: 'i', amount: 1500, date: '2026-01-02' }] } as unknown as State
    expect(balanceOf(s, inv)).toBe(0)
  })
})

describe('words and financial year', () => {
  it('amount in words', () => {
    expect(rupeesInWords(1050)).toBe('One Thousand Fifty Rupees Only')
    expect(rupeesInWords(123456.5)).toBe('One Lakh Twenty Three Thousand Four Hundred Fifty Six Rupees and Fifty Paise Only')
    expect(rupeesInWords(0)).toBe('Zero Rupees Only')
  })
  it('FY runs April to March', () => {
    expect(fyOf('2026-03')).toBe(2025); expect(fyOf('2026-04')).toBe(2026)
    expect(fyMonths(2025)[0]).toBe('2025-04'); expect(fyMonths(2025)[11]).toBe('2026-03')
  })
  it('channel fee is returned with a return', () => {
    const inv = { id: 'i', date: '2026-05-02', cancelled: false, taxable: 1000, channelId: 'c', lines: [{ productId: 'p', qty: 10, price: 100, gst: 5, desc: 'x' }] }
    const st = { ...base, channels: [{ id: 'c', name: 'Web', feePct: 10 }], invoices: [inv], returns: [{ id: 'r', invoiceId: 'i', productId: 'p', qty: 5, date: '2026-05-10' }] } as unknown as State
    expect(monthReport(st, '2026-05').fees).toBe(50)
  })
})

describe('dates and units', () => {
  it('todayISO uses the local date, not UTC', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 14, 0, 31)) // 00:31 local
    expect(todayISO()).toBe('2026-12-14')
    vi.setSystemTime(new Date(2027, 3, 1, 0, 5)) // 1 April, new financial year
    expect(todayISO()).toBe('2027-04-01')
    vi.useRealTimers()
  })
  it('nice shows small kg and L in g and ml', () => {
    expect(nice(0.15, 'kg')).toBe('150 g')
    expect(nice(0.5, 'L')).toBe('500 ml')
    expect(nice(2, 'kg')).toBe('2 kg')
    expect(nice(0.5, 'pcs')).toBe('0.5 pcs')
  })
})

describe('GST on purchases', () => {
  it('splits a bill total that includes GST', () => {
    expect(splitGst(1180, 18)).toEqual({ taxable: 1000, tax: 180 })
    expect(splitGst(500, 0)).toEqual({ taxable: 500, tax: 0 })
  })
  it('claimable GST is not a cost, blocked GST is', () => {
    const e = { id: 'e', category: 'Courier', amount: 118, date: '2026-05-02' }
    const tx = (eligible: boolean) => ({ ...base, inputTax: [{ id: 't', source: 'expense' as const, refId: 'e', date: '2026-05-02', label: 'Courier', rate: 18, taxable: 100, tax: 18, eligible }] })
    expect(expenseCost(tx(true), e)).toBe(100)
    expect(expenseCost(tx(false), e)).toBe(118)
  })
  it('monthly position: collected less credit, carry forward when negative', () => {
    const inv = { id: 'i', date: '2026-05-02', cancelled: false, cgst: 0, sgst: 0, igst: 50, lines: [] }
    const st = { ...base, invoices: [inv], inputTax: [{ id: 't', source: 'stock' as const, refId: 'm', date: '2026-05-03', label: 'Wax', rate: 18, taxable: 1000, tax: 180, eligible: true }] } as unknown as State
    const p = gstPosition(st, '2026-05')
    expect(p.collected).toBe(50); expect(p.credit).toBe(180); expect(p.net).toBe(-130); expect(p.noGstin.length).toBe(1)
  })
})

describe('CA items', () => {
  const prod = { id: 'p', name: 'Candle', itemId: 'c', price: 105, gst: 5, hsn: '3406' }
  it('shop sale price includes GST', () => {
    const st = { ...base, products: [prod], offlineSales: [{ id: 'o', placeId: 'x', whereSold: 'Stall', productId: 'p', qty: 2, price: 105, date: '2026-05-02' }] } as unknown as State
    expect(shopSale(st, st.offlineSales[0])).toMatchObject({ taxable: 200, tax: 10, total: 210 })
    expect(gstPosition(st, '2026-05').collected).toBe(10)
    expect(monthReport(st, '2026-05').sales).toBe(200)
  })
  it('gift reverses credit claimed on that item', () => {
    const st = { ...base, movements: [mv({ id: 'm1', itemId: 'wax', qty: 10, unitCost: 100 })], inputTax: [{ id: 't', source: 'stock' as const, refId: 'm1', date: '2026-05-01', label: 'Wax', rate: 18, taxable: 1000, tax: 180, eligible: true, gstin: 'X' }] }
    const g = { id: 'g', kind: 'Gift', itemId: 'wax', placeId: 'p', qty: 2, unitCost: 100, date: '2026-05-05' }
    expect(giftReversal(st, g)).toBe(36)
    const p = gstPosition({ ...st, gifts: [g] }, '2026-05'); expect(p.reversed).toBe(36); expect(p.credit).toBe(144)
  })
  it('flags unpaid supplier bills near 180 days', () => {
    const st = { ...base, expenses: [{ id: 'e', category: 'Wax', amount: 118, date: '2026-01-01', dueOn: '2026-02-01' }], inputTax: [{ id: 't', source: 'expense' as const, refId: 'e', date: '2026-01-01', label: 'Wax', rate: 18, taxable: 100, tax: 18, eligible: true }] }
    expect(creditAtRisk(st, '2026-06-10').length).toBe(1); expect(creditAtRisk(st, '2026-03-01').length).toBe(0)
  })
  it('HSN summary and sales register include shop sales', () => {
    const st = { ...base, products: [prod], offlineSales: [{ id: 'o', placeId: 'x', whereSold: 'Stall', productId: 'p', qty: 1, price: 105, date: '2026-05-02' }] } as unknown as State
    expect(hsnSummary(st, '2026-05')[1]).toEqual(['3406', 'Candle', 5, 1, 100, 5]); expect(salesRegister(st, '2026-05').length).toBe(2)
  })
})

describe('reports and smart alert', () => {
  const items = [{ id: 'cand', name: 'Candle', type: 'finished', unit: 'pcs', reorder: 5 }, { id: 'wax', name: 'Wax', type: 'raw', unit: 'g' }] as unknown as State['items']
  const st = { ...base, items,
    products: [{ id: 'p', name: 'Candle', itemId: 'cand', price: 200, gst: 5 }],
    recipes: [{ id: 'r', name: 'Candle', outputItemId: 'cand', lines: [{ itemId: 'wax', qty: 100 }] }],
    movements: [mv({ itemId: 'cand', qty: 2 }), mv({ itemId: 'wax', qty: 300, unitCost: 1 }), mv({ id: 'd', itemId: 'cand', qty: -3, kind: 'dispatch', unitCost: 100, note: 'INV/1' })],
    invoices: [{ id: 'i', number: 'INV/1', date: '2026-05-02', customerId: 'c', cancelled: false, channelId: 'ch', lines: [{ productId: 'p', desc: 'Candle', qty: 3, price: 200, gst: 5 }] }],
    customers: [{ id: 'c', name: 'Meera', state: 'Gujarat' }], channels: [{ id: 'ch', name: 'Instagram', feePct: 0 }],
  } as unknown as State
  it('profit by product, channel and customer', () => {
    expect(salesBy(st, 'product', '2026-05')[0]).toMatchObject({ name: 'Candle', qty: 3, revenue: 600, cost: 300, profit: 300 })
    expect(salesBy(st, 'channel', 'all')[0].name).toBe('Instagram'); expect(salesBy(st, 'customer', '2026-06').length).toBe(0)
  })
  it('partners: stock and costs net of cancelled', () => {
    const s2 = { ...st, partners: [{ id: 'a', name: 'A' }], ledger: [{ id: 'l1', partnerId: 'a', kind: 'bill_paid', amount: 500, countsAs: 'capital', note: 'Rent', date: '2026-05-01' }, { id: 'l2', partnerId: 'a', kind: 'bill_paid', amount: 200, countsAs: 'capital', note: 'Stock bought', date: '2026-05-01' }, { id: 'l3', partnerId: 'a', kind: 'money_out', amount: 500, countsAs: 'capital', note: 'Undo: cost cancelled', date: '2026-05-02', ref: 'l1' }] } as unknown as State
    expect(partnerSpend(s2, 'all')[0]).toMatchObject({ costs: 0, bought: 200 })
  })
  it('low product that cannot be restocked', () => {
    const r = restockBlocked(st); expect(r.length).toBe(1); expect(r[0].short).toEqual(['Wax'])
  })
  it('order short of stock', () => {
    const p = st.products[0]; const have = st.movements.filter(m => m.itemId === p.itemId).reduce((a, m) => a + m.qty, 0)
    const o = { id: 'o', customerId: 'c', lines: [{ productId: p.id, qty: have + 4, price: 1 }], done: false }
    expect(orderShort(st, o)).toEqual([{ name: p.name, short: 4 }])
    expect(orderShort(st, { ...o, lines: [{ productId: p.id, qty: have, price: 1 }] })).toEqual([])
  })
  it('vendors on costs join suppliers by name', () => {
    const s2 = { ...st, suppliers: [{ id: 's1', name: 'Wax Co' }], expenses: [{ id: 'e1', category: 'Freight', amount: 100, date: '2026-05-02', vendor: ' wax  co ' }, { id: 'e2', category: 'Rent', amount: 50, date: '2026-05-03', vendor: 'Landlord Ravi' }] } as unknown as State
    expect(payees(s2).map(p => p.name)).toEqual(['Wax Co', 'Landlord Ravi']); expect(vendorCosts(s2, 'Wax Co').length).toBe(1)
  })
})

describe('cancelled purchases', () => {
  it('drop out of spending, the list and the average cost', () => {
    const rcpt: Movement = { id: 'r1', itemId: 'i1', placeId: 'p1', qty: 2, unitCost: 100, kind: 'receipt', at: '2026-12-14' }
    const rev: Movement = { id: 'x1', itemId: 'i1', placeId: 'p1', qty: -2, kind: 'adjustment', note: 'void:r1', at: '2026-12-14' }
    const live = { ...base, movements: [rcpt] }; const gone = { ...base, movements: [rcpt, rev] }
    expect(stockBought(live, '2026-12')).toBe(200); expect(stockRows(live)).toHaveLength(1)
    expect(stockBought(gone, '2026-12')).toBe(0); expect(stockRows(gone)).toHaveLength(0)
    expect(avgCost(gone, 'i1')).toBeUndefined(); expect(stockOf(gone, 'i1')).toBe(0)
  })
})
