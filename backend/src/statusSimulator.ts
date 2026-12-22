import { prisma } from './db.js'

// DEMO ONLY: there is no real police/bank integration, so this moves open reports
// through realistic stages to show the tracking screen. Enable with DEMO_STATUS_SIM=true.
const NEXT: Record<string, (amount: number | null) => string | null> = {
  received: () => 'FIR filed',
  'FIR filed': (amount) => (amount ? 'funds-frozen' : 'under-investigation'),
  'funds-frozen': () => 'refunded',
  'under-investigation': () => 'closed',
}

export async function advanceReports() {
  const open = await prisma.report.findMany({ where: { status: { in: Object.keys(NEXT) } } })
  for (const r of open) {
    const next = NEXT[r.status]?.(r.amount)
    if (!next) continue
    const moneyStatus = next === 'funds-frozen' ? 'frozen' : next === 'refunded' ? 'refunded' : r.moneyStatus
    await prisma.report.update({
      where: { id: r.id },
      data: { status: next, moneyStatus, events: { create: { status: next } } },
    })
  }
}

export function startStatusSimulator(intervalMs = 20_000) {
  const timer = setInterval(() => advanceReports().catch((e) => console.error('status sim:', e)), intervalMs)
  timer.unref()
  console.log(`Demo status simulator on (every ${intervalMs / 1000}s)`)
  return timer
}
