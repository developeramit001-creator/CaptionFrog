const DEBUG = false;
function fail(message, status=502) { throw Object.assign(new Error(message), {status, safe:true}); }
function validateTimings(timings, tokens, duration) {
  const issues = [];

  if (!Array.isArray(timings)) {
    return [{ reason: 'Missing timings array' }];
  }

  if (timings.length !== tokens.length) {
    issues.push({
      reason: 'Incorrect word count',
      expected: tokens.length,
      received: timings.length,
    });
  }

  let previousEnd = 0;

  for (let i = 0; i < timings.length; i++) {
    const t = timings[i];

    if (!t || typeof t !== 'object') {
      issues.push({
        index: i,
        reason: 'Missing timing entry',
      });

      continue;
    }

    const reasons = [];

    if (t.i !== i) {
      reasons.push('Incorrect word index');
    }

    if (
      !Number.isFinite(t.start) ||
      !Number.isFinite(t.end)
    ) {
      reasons.push('Invalid timestamp value');
    }

    if (t.start < 0) {
      reasons.push('Negative start time');
    }

    if (t.end <= t.start) {
      reasons.push('End must be greater than start');
    }

    if (t.end > duration) {
      reasons.push('Timestamp exceeds audio duration');
    }

    if (t.start < previousEnd) {
      reasons.push('Timestamp overlaps previous word');
    }

    if (reasons.length) {
      issues.push({
        index: i,
        wordNumber: i + 1,
        word: tokens[i],
        wordIndex: t.i,
        start: t.start,
        end: t.end,
        previousEnd,
        audioDuration: duration,
        reasons,
      });
    }

    if (Number.isFinite(t.end)) {
      previousEnd = t.end;
    }
  }

  return issues;
}

export function normalizeDeepgram(result, duration) {
  const model = 'nova-3';
  const alt = result?.results?.channels?.[0]?.alternatives?.[0];
  const source = alt?.words;
  if (DEBUG) console.log('[DEEPGRAM RAW]', { duration, reportedDuration: result?.metadata?.duration, transcript: alt?.transcript, words: source ? JSON.stringify(source) : null });
  if (!Array.isArray(source) || !source.length) fail('Deepgram detected no speech.', 422);
  const tokens = source.map(w => String(w.punctuated_word || w.word || '').trim());
  const timings = source.map((w, i) => ({ i, start: w.start, end: w.end }));
  const corrected = new Set();
  for (let i = 0; i < timings.length; i++) {
    const t = timings[i];
    const next = timings[i + 1];
    if (!Number.isFinite(t.start) || !Number.isFinite(t.end) || t.start < 0 || t.end <= t.start) continue;
    const boundary = next && Number.isFinite(next.start) ? Math.min(duration, next.start) : duration;
    if (t.end > boundary && boundary > t.start && t.end - boundary <= 1) {
      console.warn('[DEEPGRAM TIMING CORRECTION]', { index: i, word: tokens[i], start: t.start, originalEnd: t.end, correctedEnd: boundary });
      t.end = boundary;
      corrected.add(i);
    }
  }
  const issues = validateTimings(timings, tokens, duration);
  const warnings = [];
  const words = [];
  for (let i = 0; i < tokens.length; i++) {
    const text = tokens[i], { start, end } = timings[i];
    const previous = words[words.length - 1];
    const invalid = !text || !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end > duration || (previous && start < previous.timestamp[1]);
    const reasons = [];
    if (invalid) reasons.push(!text ? 'Empty text' : 'Unusable or overlapping timing');
    if (corrected.has(i)) reasons.push('End timing corrected');
    if (/\s/.test(text)) reasons.push('Multiple words share one timing');
    if (typeof source[i].confidence === 'number' && source[i].confidence < 0.6) reasons.push('Low transcription confidence');
    if (reasons.length) warnings.push({ index: i, text, originalTimestamp: [source[i].start, source[i].end], reasons, omitted: Boolean(invalid) });
    if (invalid) continue;
    words.push({ text, timestamp: [start, end], uncertain: reasons.length > 0, originalTimestamp: [source[i].start, source[i].end], timingCorrected: corrected.has(i) });
  }
  if (warnings.length) console.warn('[DEEPGRAM REVIEW]', { issues, warnings });
  if (!words.length) fail('No usable timed captions were returned. Please regenerate captions.', 422);
  return { model, originalText: alt.transcript || tokens.join(' '), words, warnings };
}
