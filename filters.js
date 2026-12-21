// Не змінюємо власні інструкції автоматично. Якщо збіг є, дорослий редагує рецепт.
window.KQFilter = function filter(q, excluded, parser = window.KQParser) {
  if (!q || !q.steps.length) return null;
  const matches = ids => ids.some(id => excluded.includes(id));
  const gone = new Set(), without = [];
  if (q.custom && q.steps.some(s => matches(parser.ingInfo(s.text).al))) return null;
  for (const [j,g] of q.ingr.entries()) {
    if (!matches(g.al) && !(q.custom && matches(parser.ingInfo(g.label).al))) continue;
    // У шашличках змішаний крок з виноградом. Не показуємо неповну інструкцію.
    if (q.custom || !g.opt || q.a === 'q3') return null;
    gone.add(j);
    without.push(g.label);
  }
  const ingr = q.ingr.filter((_, j) => !gone.has(j));
  let steps = q.steps.filter(s => !gone.has(s.need));
  if (!steps.length || (!ingr.length && q.ingr.length)) return null;
  if (gone.size) {
    // Фото повної страви може містити виключений продукт на будь-якому кроці.
    steps = steps.map(s => ({...s, img:null, icons:s.mom ? ['ic_mom'] :
      [ingr.find(g => g.a === q.ingr[s.need]?.a)?.img || 'ic_kid']}));
  }
  return {...q, ingr, steps, without, img:gone.size ? ingr[0].img : q.img};
};
