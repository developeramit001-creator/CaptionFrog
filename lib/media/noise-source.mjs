// Keep the input immediately before the consecutive noise-removal operations.
export function noiseSource(source) {
  const versions = [...(source.trail || []), source];
  let i = versions.length - 1;
  while (i > 0 && versions[i].label === 'Noise removed') i--;
  return versions[i];
}
