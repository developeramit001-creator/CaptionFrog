// Translated words are estimates within the original phrase boundaries, not speech timestamps.
export function alignTranslation(groups, texts) {
  if (groups.length !== texts.length) throw new Error('Translation alignment failed.');
  return groups.flatMap((g,i) => {
    const tokens=texts[i].trim().split(/\s+/u).filter(Boolean);
    const start=g[0].timestamp[0], end=g[g.length-1].timestamp[1];
    if (!tokens.length || !(end>start)) throw new Error('Invalid translated phrase.');
    return tokens.map((text,j)=>({text,timestamp:[start+(end-start)*j/tokens.length,j===tokens.length-1?end:start+(end-start)*(j+1)/tokens.length],uncertain:true}));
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
