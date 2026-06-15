import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

// Fetches per-section row counts for the nav badges. Returns {} until loaded.
export function useCounts(userId) {
  const [counts, setCounts] = useState({});

  useEffect(() => {
    if (!userId) return;
    let active = true;

    const headCount = (table) =>
      supabase.from(table).select('id', { count: 'exact', head: true }).eq('user_id', userId);

    (async () => {
      try {
        const [posts, companies, people, lists] = await Promise.all([
          headCount('posts'),
          headCount('target_companies'),
          headCount('target_people'),
          headCount('lists'),
        ]);
        if (!active) return;
        setCounts({
          posts: posts.count ?? 0,
          empresas: companies.count ?? 0,
          personas: people.count ?? 0,
          listas: lists.count ?? 0,
        });
      } catch {
        if (active) setCounts({});
      }
    })();

    return () => { active = false; };
  }, [userId]);

  return counts;
}
