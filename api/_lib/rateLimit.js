const DAILY_LIMIT = 60

export async function checkRateLimit(supabaseAdmin, userId) {
  const startOfDay = new Date()
  startOfDay.setUTCHours(0, 0, 0, 0)
  const { count, error } = await supabaseAdmin.from('assistant_messages')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('role', 'user').gte('created_at', startOfDay.toISOString())
  if (error) throw error
  return (count ?? 0) < DAILY_LIMIT
}
