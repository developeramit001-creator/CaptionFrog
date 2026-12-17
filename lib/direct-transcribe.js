import { normalizeDeepgram } from './deepgram-normalize';
export async function directTranscribe(wav, duration) {
  const grant = await fetch('/api/deepgram-token', {method:'POST', cache:'no-store'});
  const token = await grant.json().catch(() => ({}));
  if (!grant.ok || !token.access_token) throw Object.assign(new Error(token.error || 'Direct transcription is unavailable.'), { retryAfter: token.retryAfter });
  const params = new URLSearchParams({model:'nova-3',language:'multi',punctuate:'true',smart_format:'false'});
  const response = await fetch('https://api.deepgram.com/v1/listen?' + params, {method:'POST',headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'audio/wav'},body:wav});
  if (!response.ok) throw new Error('Deepgram request failed ('+response.status+'). Please retry.');
  const result = normalizeDeepgram(await response.json(), (wav.size-44)/32000);
  return {...result,success:true,duration,text:result.words.map(w=>w.text).join(' '),textProvider:'Deepgram',uncertainWords:result.words.filter(w=>w.uncertain).length};
}
