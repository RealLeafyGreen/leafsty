export function fuzzyScore(query: string, target: string): number {
    const q = query.trim().toLowerCase();
    const t = target.trim().toLowerCase();
    if (!q) return 1;
    if (!t) return 0;
  
    if (t === q) return 1000;
    if (t.startsWith(q)) return 800 - (t.length - q.length);
    if (t.includes(q)) return 600 - t.indexOf(q);
  
    let qi = 0;
    let score = 0;
    let consecutive = 0;
  
    for (let ti = 0; ti < t.length && qi < q.length; ti++) {
      if (t[ti] === q[qi]) {
        qi++;
        consecutive++;
        score += 10 + consecutive * 8;
        if (ti === 0 || t[ti - 1] === " " || t[ti - 1] === "-" || t[ti - 1] === "_") {
          score += 15; // Word-boundary bonus
        }
      } else {
        consecutive = 0;
      }
    }
  
    return qi === q.length ? score : 0;
  }
  
  export function fuzzyFilterAndSort<T>(
    items: T[],
    query: string,
    getFields: (item: T) => string[]
  ): T[] {
    const q = query.trim();
    if (!q) return items;
  
    const scored: Array<{ item: T; score: number }> = [];
    for (const item of items) {
      let best = 0;
      for (const field of getFields(item)) {
        if (!field) continue;
        const s = fuzzyScore(q, field);
        if (s > best) best = s;
      }
      if (best > 0) {
        scored.push({ item, score: best });
      }
    }
  
    scored.sort((a, b) => b.score - a.score);
    return scored.map((entry) => entry.item);
  } 