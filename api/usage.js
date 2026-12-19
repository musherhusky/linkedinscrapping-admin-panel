import { verifyRequestUser, UnauthorizedError } from './_lib/auth.js'
import { createSupabaseAdmin } from './_lib/supabaseAdmin.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') { res.status(405).json({ error: 'Method not allowed' }); return }

  let supabaseAdmin
  try {
    supabaseAdmin = createSupabaseAdmin()
  } catch (err) {
    res.status(500).json({ error: 'server_misconfigured', message: err.message }); return
  }

  let userId
  try {
    ;({ userId } = await verifyRequestUser(req, { supabaseAdmin }))
  } catch (err) {
    if (err instanceof UnauthorizedError) { res.status(401).json({ error: err.message }); return }
    res.status(500).json({ error: 'auth_failed' }); return
  }

  try {
    const [weightsRes, planRes, targetsRes, ledgerRes] = await Promise.all([
      supabaseAdmin.from('credit_weights').select('source_type, credits'),
      supabaseAdmin
        .from('user_plans')
        .select('plan_id, status, plans(id, max_urls, max_terms)')
        .eq('user_id', userId)
        .in('status', ['trialing', 'active', 'past_due'])
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      Promise.all([
        supabaseAdmin.from('target_companies').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
        supabaseAdmin.from('target_people').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
        supabaseAdmin.from('target_search_terms').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('active', true),
      ]),
      supabaseAdmin
        .from('credit_ledger')
        .select('source_type, credits, entry_type')
        .eq('user_id', userId)
        .gte('entry_date', new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10)),
    ])

    const weights = Object.fromEntries((weightsRes.data || []).map(w => [w.source_type, w.credits]))
    const [compRes, peopleRes, termRes] = targetsRes

    const targets = {
      companies: compRes.count ?? 0,
      people: peopleRes.count ?? 0,
      terms: termRes.count ?? 0,
    }

    // Credits estimated from active targets (always up to date)
    const estimated = {
      companies: targets.companies * (weights.company ?? 1),
      people: targets.people * (weights.person ?? 2),
      terms: targets.terms * (weights.term ?? 5),
    }
    estimated.total = estimated.companies + estimated.people + estimated.terms

    // Credits actually consumed this month (from ledger)
    const ledger = ledgerRes.data || []
    const consumed = {
      companies: ledger.filter(e => e.source_type === 'company' && e.credits > 0).reduce((s, e) => s + Number(e.credits), 0),
      people: ledger.filter(e => e.source_type === 'person' && e.credits > 0).reduce((s, e) => s + Number(e.credits), 0),
      terms: ledger.filter(e => e.source_type === 'term' && e.credits > 0).reduce((s, e) => s + Number(e.credits), 0),
      manual_syncs: ledger.filter(e => e.entry_type === 'manual_sync').reduce((s, e) => s + Number(e.credits), 0),
    }
    consumed.total = consumed.companies + consumed.people + consumed.terms + consumed.manual_syncs

    const plan = planRes.data
    const planCredits = plan ? creditLimitForPlan(plan.plan_id) : null

    res.status(200).json({
      targets,
      weights: { company: weights.company ?? 1, person: weights.person ?? 2, term: weights.term ?? 5 },
      estimated_monthly_credits: estimated,
      consumed_this_month: consumed,
      plan: plan ? { id: plan.plan_id, status: plan.status, max_urls: plan.plans?.max_urls ?? null, max_terms: plan.plans?.max_terms ?? null, credit_limit: planCredits } : null,
    })
  } catch (err) {
    res.status(500).json({ error: 'usage_failed', message: err.message })
  }
}

function creditLimitForPlan(planId) {
  const limits = { free: 5, basic: 100, pro: 300, corporate: 800 }
  return limits[planId] ?? null
}
