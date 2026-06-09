import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

export function usePlan(userId) {
  const [plan, setPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    loadPlan();
  }, [userId]);

  const loadPlan = async () => {
    try {
      const { data, error } = await supabase
        .from('user_plans')
        .select('*, plans(*)')
        .eq('user_id', userId)
        .in('status', ['trialing', 'active', 'past_due'])
        .single();
      console.log('[usePlan] data:', data, 'error:', error);
      setPlan(data || null);
    } catch (e) {
      console.log('[usePlan] catch:', e);
      setPlan(null);
    } finally {
      setPlanLoading(false);
    }
  };

  return { plan, planLoading };
}
