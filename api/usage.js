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
    const [planRes, [compRes, peopleRes, termRes]] = await Promise.all([
      supabaseAdmin
        .from('user_plans')
        .select('plan_id, status, plans(id, max_urls, max_terms, monthly_credits)')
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
    ])

    const plan = planRes.data

    res.status(200).json({
      targets: {
        companies: compRes.count ?? 0,
        people: peopleRes.count ?? 0,
        terms: termRes.count ?? 0,
      },
      plan: plan ? {
        id: plan.plan_id,
        status: plan.status,
        max_urls: plan.plans?.max_urls ?? null,
        max_terms: plan.plans?.max_terms ?? null,
        monthly_credits: plan.plans?.monthly_credits ?? null,
      } : null,
    })
  } catch (err) {
    res.status(500).json({ error: 'usage_failed', message: err.message })
  }
}
