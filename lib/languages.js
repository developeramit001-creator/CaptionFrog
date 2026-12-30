// Initial targets use Latin or Devanagari scripts supported by the existing renderer.
export const LANGS = [['original','Original (spoken language)'],['hinglish','Hinglish (Roman)'],['hi','Hindi'],['en','English'],['es','Spanish'],['fr','French'],['de','German'],['it','Italian'],['pt','Portuguese'],['nl','Dutch'],['id','Indonesian'],['tr','Turkish'],['vi','Vietnamese'],['pl','Polish']];
export const isTarget = value => LANGS.some(([id]) => id === value);
