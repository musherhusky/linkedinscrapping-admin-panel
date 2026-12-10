import { verifyRequestUser, UnauthorizedError } from './_lib/auth.js'
import { createSupabaseAdmin } from './_lib/supabaseAdmin.js'
import { createOpenRouterClient, getAssistantModel } from './_lib/openrouterClient.js'
import { getOrGenerateInsight } from './_lib/insights.js'

export default async function handler(req, res) {
  if (req.method !== 'GET') { res.status(405).json({ error: 'Method not allowed' }); return }

  let supabaseAdmin
  try {
    supabaseAdmin = createSupabaseAdmin()
  } catch (err) {
    res.status(500).json({
      error: 'server_misconfigured',
      message: err.message,
      debug: {
        hasUrl: !!process.env.SUPABASE_URL,
        hasViteUrl: !!process.env.VITE_SUPABASE_URL,
        hasKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
      },
    }); return
  }

  let userId
  try {
    ;({ userId } = await verifyRequestUser(req, { supabaseAdmin }))
  } catch (err) {
    if (err instanceof UnauthorizedError) { res.status(401).json({ error: err.message }); return }
    res.status(500).json({ error: 'auth_failed' }); return
  }

  const date = new Date().toISOString().slice(0, 10)
  console.log('[insights] userId:', userId, 'date:', date)
  try {
    const result = await getOrGenerateInsight({
      userId, date, supabaseAdmin,
      openrouter: createOpenRouterClient(), model: getAssistantModel(),
    })
    res.status(200).json(result)
  } catch (err) {
    res.status(500).json({ error: 'insights_failed', message: err.message })
  }
}
