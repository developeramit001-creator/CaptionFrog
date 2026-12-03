// Convert video audio into 16kHz mono audio
export async function decodeAudio(file) {
  const ac = new AudioContext({
    sampleRate: 16000,
  });

  try {
    const buf = await ac.decodeAudioData(
      await file.arrayBuffer()
    );

    const mono = new Float32Array(buf.length);

    for (
      let ch = 0;
      ch < buf.numberOfChannels;
      ch++
    ) {
      const samples = buf.getChannelData(ch);

      for (let i = 0; i < mono.length; i++) {
        mono[i] +=
          samples[i] / buf.numberOfChannels;
      }
    }

    // Ensure actual audio sample rate is 16kHz
    if (buf.sampleRate !== 16000) {
      const length = Math.max(
        1,
        Math.round(buf.duration * 16000)
      );

      const offline = new OfflineAudioContext(
        1,
        length,
        16000
      );

      const sourceBuffer = offline.createBuffer(
        1,
        mono.length,
        buf.sampleRate
      );

      sourceBuffer.copyToChannel(mono, 0);

      const source = offline.createBufferSource();

      source.buffer = sourceBuffer;

      source.connect(offline.destination);

      source.start(0);

      const rendered =
        await offline.startRendering();

      return new Float32Array(
        rendered.getChannelData(0)
      );
    }

    return mono;

  } finally {
    await ac.close();
  }
}

// Convert Deepgram words into caption groups
export function buildCaptions(
  words,
  lang,
  duration = Infinity,
  warnings = []
) {
  if (!Array.isArray(words)) {
    throw new Error(
      'Deepgram did not return valid caption data.'
    );
  }

  const ws = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];

    const t = String(
      w?.text || ''
    ).trim();

    const [s, e] = w?.timestamp || [];

    const prev = ws[ws.length - 1];

    // Validate timestamps
    // Never modify original Deepgram timings

    if (
      !t ||
      !Number.isFinite(s) ||
      !Number.isFinite(e) ||
      s < 0 ||
      e <= s ||
      e > duration ||
      (prev && s < prev.e)
    ) {
      console.error('[Invalid Caption Timing]', {
        wordNumber: i + 1,
        word: t,
        start: s,
        end: e,
        previousEnd: prev?.e,
        duration,
      });

      warnings.push({ index: i, text: t, originalTimestamp: w?.originalTimestamp || [s, e], reasons: ['Timing cannot be used in this video'], omitted: true });
      continue;
    }

    ws.push({
      t,

      // Original Deepgram timestamps
      s,
      e,

      uncertain: Boolean(w.uncertain),
    });
  }

  const caps = [];

  let cur = [];

  const flush = () => {
    if (!cur.length) {
      return;
    }

    caps.push({
      words: cur,

      // Original first word start
      start: cur[0].s,

      // Original last word end
      end: cur[cur.length - 1].e,

      uncertain: cur.some(
        w => w.uncertain
      ),
    });

    cur = [];
  };

  ws.forEach(w => {
    const prev = cur[cur.length - 1];

    // Maximum 3 words per caption
    // Create new caption after a natural pause

    if (
      prev &&
      (
        w.s - prev.e > 0.6 ||
        cur.length >= 3
      )
    ) {
      flush();
    }

    cur.push(w);

    // New caption after sentence punctuation

    if (/[.?!।]$/.test(w.t)) {
      flush();
    }
  });

  flush();

  return caps;
}

// Return caption text
export const capText = c =>
  c.words.map(w => w.t).join(' ');

// Edit caption text without changing timing
export function retext(cap, text) {
  const parts = String(text || '')
    .split(/\s+/)
    .filter(Boolean);

  if (!parts.length) {
    return cap;
  }

  // Preserve individual word timings
  // when word count remains unchanged

  if (parts.length === cap.words.length) {
    return {
      ...cap,

      words: cap.words.map((w, i) => ({
        ...w,
        t: parts[i],
      })),
    };
  }

  // When word count changes, preserve the
  // complete original caption interval.
  // Never generate artificial word timestamps.

  return {
    ...cap,

    words: [
      {
        t: parts.join(' '),
        s: cap.start,
        e: cap.end,
        uncertain: Boolean(cap.uncertain),
      },
    ],
  };
}

// Format SRT timestamp
const p2 = (n, length = 2) =>
  String(Math.floor(n)).padStart(
    length,
    '0'
  );

function formatSRTTime(seconds) {
  // Convert to milliseconds for SRT formatting
  // Does not modify original caption timestamps

  const totalMs = Math.round(
    seconds * 1000
  );

  const hours = Math.floor(
    totalMs / 3600000
  );

  const minutes = Math.floor(
    (totalMs % 3600000) / 60000
  );

  const secs = Math.floor(
    (totalMs % 60000) / 1000
  );

  const milliseconds = totalMs % 1000;

  return (
    `${p2(hours)}:` +
    `${p2(minutes)}:` +
    `${p2(secs)},` +
    `${p2(milliseconds, 3)}`
  );
}

// Export captions into SRT format
export function toSRT(caps) {
  return caps
    .map(
      (c, i) =>
        `${i + 1}\n` +
        `${formatSRTTime(c.start)} --> ` +
        `${formatSRTTime(c.end)}\n` +
        `${capText(c)}\n`
    )
    .join('\n');
}

// Convert Float32 audio to PCM WAV
export function encodeWav(
  f32,
  rate = 16000
) {
  const b = new ArrayBuffer(
    44 + f32.length * 2
  );

  const d = new DataView(b);

  const w = (offset, value) => {
    [...value].forEach((c, i) => {
      d.setUint8(
        offset + i,
        c.charCodeAt(0)
      );
    });
  };

  // WAV header

  w(0, 'RIFF');

  d.setUint32(
    4,
    36 + f32.length * 2,
    true
  );

  w(8, 'WAVEfmt ');

  d.setUint32(16, 16, true);

  // PCM audio

  d.setUint16(20, 1, true);

  // Mono channel

  d.setUint16(22, 1, true);

  // Sample rate

  d.setUint32(24, rate, true);

  // Byte rate

  d.setUint32(28, rate * 2, true);

  // Block alignment

  d.setUint16(32, 2, true);

  // 16-bit audio

  d.setUint16(34, 16, true);

  w(36, 'data');

  d.setUint32(
    40,
    f32.length * 2,
    true
  );

  // Write PCM samples

  for (let i = 0; i < f32.length; i++) {
    const x = Math.max(
      -1,
      Math.min(1, f32[i])
    );

    d.setInt16(
      44 + i * 2,

      x < 0
        ? x * 0x8000
        : x * 0x7fff,

      true
    );
  }

  return new Blob([b], {
    type: 'audio/wav',
  });
}