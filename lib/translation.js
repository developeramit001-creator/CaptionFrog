// Translated words are estimates within the original phrase boundaries, not speech timestamps.
export function alignTranslation(groups, texts) {
  if (groups.length !== texts.length) throw new Error('Translation alignment failed.');
  return groups.flatMap((g,i) => {
    const tokens=texts[i].trim().split(/\s+/u).filter(Boolean);
    const start=g[0].timestamp[0], end=g[g.length-1].timestamp[1];
    if (!tokens.length || !(end>start)) throw new Error('Invalid translated phrase.');
    // Preserve source timing for equal counts; otherwise interpolate across source word slots.
    if (tokens.length === g.length) {
      return tokens.map((text,j)=>({text,timestamp:[...g[j].timestamp],uncertain:true}));
    }
    const boundary = k => {
      if (k <= 0) return start;
      if (k >= g.length) return end;
      const index = Math.floor(k), fraction = k-index;
      const left = g[index].timestamp[0];
      const right = index+1 < g.length ? g[index+1].timestamp[0] : end;
      return left+(right-left)*fraction;
    };
    return tokens.map((text,j)=>({text,timestamp:[boundary(j*g.length/tokens.length),boundary((j+1)*g.length/tokens.length)],uncertain:true}));
  });
}
export function phraseGroups(words) {
  const groups=[]; let group=[];
  for (const w of words) {
    if (group.length && (group.length>=24 || w.timestamp[0]-group[group.length-1].timestamp[1]>0.8)) { groups.push(group); group=[]; }
    group.push(w);
    if (/[.!?।]$/.test(w.text)) {groups.push(group);group=[];}
  }
  if(group.length) groups.push(group);
  return groups;
}