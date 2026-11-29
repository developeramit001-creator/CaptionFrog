'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { STYLES, FONTS } from '../lib/styles';

import {
  buildCaptions,
  capText,
  decodeAudio,
  encodeWav,
  retext,
  toSRT,
} from '../lib/captions';

import { buildASS, exportVideo } from '../lib/export';

const DEBUG = process.env.NODE_ENV !== 'production';

const LANGS = [
  ['hinglish', 'Hinglish (Roman)'],
  ['hi', 'हिंदी (Devanagari)'],
  ['en', 'English'],
];

const save = (blob, name) => {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);

  a.href = url;
  a.download = name;
  a.click();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const fam = (f) => ({
  fontFamily: `'${f}', 'Hind', sans-serif`,
});

export default function Page() {
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState('');

  const [lang, setLang] = useState('hinglish');

  const [caps, setCaps] = useState([]);
  const [captionLang, setCaptionLang] = useState('hinglish');

  const [st, setSt] = useState(STYLES[0]);
  const [pos, setPos] = useState({ x: 50, y: 72 });
  const [scale, setScale] = useState(100);

  const [busy, setBusy] = useState('');
  const [prog, setProg] = useState(0);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');

  const [t, setT] = useState(0);
  const [vh, setVh] = useState(400);
  const [tab, setTab] = useState('style');
  const [drag, setDrag] = useState(false);

  const vref = useRef(null);
  const box = useRef(null);
  useEffect(() => {
    let id;

    const loop = () => {
      const v = vref.current;

      if (v) {
        setT(v.currentTime);
        setVh(v.clientHeight || 400);
      }

      id = requestAnimationFrame(loop);
    };

    id = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  // ==========================================
  // VIDEO UPLOAD
  // ==========================================

  const pick = (f) => {
    if (!f || busy) return;

    setFile(f);
    setUrl(URL.createObjectURL(f));
    setCaps([]);
    setErr('');
    setNote('');
    setT(0);
    setProg(0);
  };

  async function generate() {
    if (!file || busy) return;
    setErr(''); setNote(''); setProg(0);
    try {
      setBusy('Reading audio…');
      const audio = await decodeAudio(file);
      const duration = Math.min(audio.length / 16000,
        Number.isFinite(vref.current?.duration) ? vref.current.duration : Infinity);
      setBusy('Generating captions with Gemini…');
      const fd = new FormData();
      const wav = encodeWav(audio);
      if (DEBUG) console.log('[Gemini audio]', { videoDuration: vref.current?.duration, audioDuration: audio.length / 16000, samples: audio.length, wavBytes: wav.size });
      fd.append('file', wav, 'audio.wav');
      fd.append('mode', lang);
      const r = await fetch('/api/transcribe', { method: 'POST', body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Caption generation failed. Please try again.');
      if (DEBUG) {
        console.log('[Gemini] Original and converted output', j.debug);
        console.table(j.words);
      }
      const nextCaps = buildCaptions(j.words, lang, duration);
      if (!nextCaps.length) throw new Error('No valid word timestamps returned.');
      if (DEBUG) {
        console.log('[Gemini] Final captions', nextCaps);
        console.log('[Gemini] SRT', toSRT(nextCaps));
      }
      setNote(j.warn || '');
      setCaps(nextCaps); setCaptionLang(lang); setTab('captions'); setProg(1);
      if (vref.current) vref.current.currentTime = 0;
    } catch (e) {
      setErr(e.message === 'Failed to fetch' ? 'Network error. Check your internet connection.' : e.message);
    } finally { setBusy(''); }
  }

  // ==========================================
  // EXPORT VIDEO
  // ==========================================

  async function exportMp4() {
    if (!file || !caps.length || busy) {
      return;
    }

    setErr('');
    setProg(0);
    setBusy('Loading video engine…');

    try {
      const v = vref.current;
      const dev = captionLang === 'hi';

      if (!v?.videoWidth || !v?.videoHeight) {
        throw new Error('Video is not ready.');
      }

      const ass = buildASS(
        caps,
        st,
        { ...pos, scale },
        v.videoWidth,
        v.videoHeight,
        dev
      );

      console.log(
        '[CaptionForge] Generated ASS:',
        ass
      );

      setBusy(
        'Rendering video… keep this tab open'
      );

      const blob = await exportVideo({
        file,
        ass,
        fonts: [dev ? 'Hind' : st.font],
        onProgress: setProg,
      });

      save(
        blob,
        file.name.replace(/\.[^.]+$/, '') +
        '-captioned.mp4'
      );

      setProg(1);
    } catch (e) {
      console.error(
        '[CaptionForge] Export Error:',
        e
      );

      setErr('Export failed: ' + e.message);
    } finally {
      setBusy('');
    }
  }

  // ==========================================
  // DRAG CAPTIONS
  // ==========================================

  const startMove = (e) => {
    e.preventDefault();

    if (!box.current) return;

    setDrag(true);

    const r =
      box.current.getBoundingClientRect();

    const s = {
      px: e.clientX,
      py: e.clientY,
      ...pos,
    };

    const mv = (m) =>
      setPos({
        x: Math.min(
          100,
          Math.max(
            0,
            s.x +
            ((m.clientX - s.px) /
              r.width) *
            100
          )
        ),

        y: Math.min(
          100,
          Math.max(
            0,
            s.y +
            ((m.clientY - s.py) /
              r.height) *
            100
          )
        ),
      });

    const up = () => {
      setDrag(false);

      window.removeEventListener(
        'pointermove',
        mv
      );

      window.removeEventListener(
        'pointerup',
        up
      );

      window.removeEventListener(
        'pointercancel',
        up
      );
    };

    window.addEventListener(
      'pointermove',
      mv
    );

    window.addEventListener(
      'pointerup',
      up
    );

    window.addEventListener(
      'pointercancel',
      up
    );
  };

  // ==========================================
  // RESIZE CAPTIONS
  // ==========================================

  const startResize = (e) => {
    e.preventDefault();
    e.stopPropagation();

    setDrag(true);

    const s = {
      px: e.clientX,
      sc: scale,
    };

    const mv = (m) =>
      setScale(
        Math.round(
          Math.min(
            250,
            Math.max(
              30,
              s.sc +
              (m.clientX - s.px) * 0.6
            )
          )
        )
      );

    const up = () => {
      setDrag(false);

      window.removeEventListener(
        'pointermove',
        mv
      );

      window.removeEventListener(
        'pointerup',
        up
      );

      window.removeEventListener(
        'pointercancel',
        up
      );
    };

    window.addEventListener(
      'pointermove',
      mv
    );

    window.addEventListener(
      'pointerup',
      up
    );

    window.addEventListener(
      'pointercancel',
      up
    );
  };

  // ==========================================
  // ACTIVE CAPTION
  // ==========================================

  const ci = useMemo(
    () =>
      caps.findIndex(
        (c) =>
          t >= c.start &&
          t < c.end
      ),
    [caps, t]
  );

  const cur = caps[ci];

  const fs = vh * 0.06 * (scale / 100);

  const upd = (k, v) =>
    setSt((s) => ({
      ...s,
      [k]: v,
    }));

  const ai = cur
    ? cur.words.reduce(
      (a, w, i) =>
        t >= w.s ? i : a,
      0
    )
    : 0;

  // ==========================================
  // UPLOAD SCREEN
  // ==========================================

  if (!file) {
    return (
      <>
        <header className="top">
          <span className="brand">
            CaptionForge
          </span>
        </header>

        <main className="hero">
          <h1>
            Captions that stop the scroll.
          </h1>

          <p>
            Upload a video. Get animated,
            word-by-word subtitles in Hindi,
            English or Hinglish.
          </p>

          <label
            className="drop"
            onDragOver={(e) =>
              e.preventDefault()
            }
            onDrop={(e) => {
              e.preventDefault();

              pick(
                e.dataTransfer.files[0]
              );
            }}
          >
            <input
              type="file"
              accept="video/*"
              hidden
              onChange={(e) =>
                pick(e.target.files[0])
              }
            />

            <b>Drop a video here</b>

            <div className="msg">
              or click to choose a file
            </div>
          </label>
        </main>
      </>
    );
  }

  const shown = cur
    ? st.anim === 'reveal'
      ? cur.words.slice(0, ai + 1)
      : cur.words
    : [];

  // ==========================================
  // MAIN EDITOR
  // ==========================================

  return (
    <>
      <header className="top">
        <span className="brand">
          CaptionForge
        </span>

        <div
          className="row"
          style={{ margin: 0 }}
        >
          <button
            className="btn ghost"
            disabled={!!busy}
            onClick={() => {
              setFile(null);
              setUrl('');
              setCaps([]);
              setErr('');
              setNote('');
              setProg(0);
              setT(0);
            }}
          >
            New video
          </button>

          <button
            className="btn ghost"
            disabled={
              !caps.length || !!busy
            }
            onClick={() =>
              save(
                new Blob(
                  [toSRT(caps)],
                  {
                    type: 'text/plain;charset=utf-8',
                  }
                ),
                'captions.srt'
              )
            }
          >
            Download SRT
          </button>

          <button
            className="btn"
            disabled={
              !caps.length || !!busy
            }
            onClick={exportMp4}
          >
            Export video
          </button>
        </div>
      </header>

      <div className="app">

        {/* LEFT PANEL */}

        <section className="col">
          <div className="tabs">
            {[
              ['style', 'Styles'],
              ['captions', 'Captions'],
            ].map(([k, n]) => (
              <button
                key={k}
                className={
                  'tab' +
                  (tab === k ? ' on' : '')
                }
                onClick={() => setTab(k)}
              >
                {n}
              </button>
            ))}
          </div>

          {tab === 'style' ? (
            <div className="grid">
              {STYLES.map((s) => (
                <div
                  key={s.id}
                  className={
                    'sty' +
                    (
                      st.id === s.id
                        ? ' on'
                        : ''
                    )
                  }
                  onClick={() => setSt(s)}
                  tabIndex={0}
                  style={{
                    ...fam(s.font),

                    fontWeight:
                      s.bold ? 800 : 400,

                    textTransform:
                      s.upper
                        ? 'uppercase'
                        : 'none',

                    fontSize: 19,

                    color: s.c1,

                    background:
                      s.box || '#1e1e27',

                    WebkitTextStroke:
                      s.sw
                        ? `${s.sw * 14
                        }px ${s.stroke}`
                        : 0,

                    paintOrder: 'stroke fill',
                  }}
                >
                  The{' '}

                  <span
                    style={{
                      color: s.c2,
                      margin: '0 .25em',
                    }}
                  >
                    quick
                  </span>

                  {' '}fox
                </div>
              ))}
            </div>
          ) : caps.length ? (
            caps.map((c, i) => (
              <input
                key={i}
                className={
                  'capin' +
                  (i === ci ? ' live' : '')
                }
                value={capText(c)}
                onFocus={() => {
                  if (vref.current) {
                    vref.current.currentTime =
                      c.start + 0.01;
                  }
                }}
                onChange={(e) =>
                  setCaps((a) =>
                    a.map((x, j) =>
                      j === i
                        ? retext(
                          x,
                          e.target.value
                        )
                        : x
                    )
                  )
                }
              />
            ))
          ) : (
            <div className="msg">
              Generate captions to edit them here.
            </div>
          )}
        </section>

        {/* VIDEO PREVIEW */}

        <section className="col stage">
          <div
            className="vw"
            ref={box}
          >
            <video
              ref={vref}
              src={url}
              controls
              playsInline
              preload="metadata"
            />

            {cur && (
              <div
                className={
                  'cap' +
                  (drag ? ' drag' : '')
                }
                onPointerDown={startMove}
                style={{
                  left: `${pos.x}%`,
                  top: `${pos.y}%`,

                  width: 'auto',
                  maxWidth: '88%',

                  ...fam(
                    captionLang === 'hi'
                      ? 'Hind'
                      : st.font
                  ),

                  fontSize: fs,

                  fontWeight:
                    st.bold ? 800 : 400,

                  textTransform:
                    st.upper
                      ? 'uppercase'
                      : 'none',

                  color: st.c1,

                  WebkitTextStroke:
                    st.sw
                      ? `${fs * st.sw
                      }px ${st.stroke}`
                      : 0,

                  paintOrder: 'stroke fill',

                  textShadow:
                    st.glow
                      ? `0 0 ${fs * 0.4
                      }px ${st.c2}`
                      : 'none',

                  background:
                    st.box || 'transparent',

                  padding:
                    st.box
                      ? `${fs * 0.12
                      }px ${fs * 0.3
                      }px`
                      : 0,

                  borderRadius: fs * 0.3,
                }}
              >
                <span
                  key={ci}
                  className={
                    'in ' +
                    (
                      st.anim === 'slide'
                        ? 'l-slide'
                        : st.anim === 'fade'
                          ? 'l-fade'
                          : ''
                    )
                  }
                >
                  {shown.map((w, i) => {
                    const on = i === ai;

                    return (
                      <span
                        key={i}
                        className={
                          on &&
                            (
                              st.anim === 'pop' ||
                              st.anim === 'reveal'
                            )
                            ? 'a-pop'
                            : ''
                        }
                        style={{
                          color:
                            on && !st.box
                              ? st.c2
                              : st.c1,
                        }}
                      >
                        {w.t}

                        {
                          i < shown.length - 1
                            ? ' '
                            : ''
                        }
                      </span>
                    );
                  })}
                </span>

                <span
                  className="hdl"
                  onPointerDown={startResize}
                />
              </div>
            )}
          </div>

          {busy && (
            <div
              style={{ width: '70%' }}
            >
              <div className="msg">
                {busy}
              </div>

              <div className="bar">
                <i
                  style={{
                    width: `${prog * 100}%`,
                  }}
                />
              </div>
            </div>
          )}

          {note && (
            <div className="note">
              {note}
            </div>
          )}

          {err && (
            <div
              className="msg"
              style={{
                color: '#ff6b6b',
              }}
            >
              {err}
            </div>
          )}
        </section>

        {/* RIGHT PANEL */}

        <section className="col">

          <div className="lbl">
            Language
          </div>

          <div className="f">
            <select
              value={lang}
              disabled={!!busy}
              onChange={(e) =>
                setLang(e.target.value)
              }
            >
              {LANGS.map(([v, n]) => (
                <option
                  key={v}
                  value={v}
                >
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div className="lbl">
            Transcription Engine
          </div>

          <div className="f">Gemini 3.5 Transcribe</div>
          <button
            className="btn"
            style={{
              width: '100%',
              marginTop: 14,
            }}
            disabled={!!busy}
            onClick={generate}
          >
            {caps.length
              ? 'Regenerate captions'
              : 'Generate captions'}
          </button>

          <div className="lbl">
            Drag the caption on the video
            to move it. Drag its corner dot
            to resize.
          </div>

          <div className="lbl">
            Position X / Y (%)
          </div>

          <div className="f">
            <input
              type="number"
              min="0"
              max="100"
              value={Math.round(pos.x)}
              onChange={(e) =>
                setPos({
                  ...pos,
                  x: +e.target.value,
                })
              }
            />

            <input
              type="number"
              min="0"
              max="100"
              value={Math.round(pos.y)}
              onChange={(e) =>
                setPos({
                  ...pos,
                  y: +e.target.value,
                })
              }
            />
          </div>

          <div className="lbl">
            Text size {scale}%
          </div>

          <input
            type="range"
            min="30"
            max="250"
            value={scale}
            onChange={(e) =>
              setScale(+e.target.value)
            }
            style={{
              width: '100%',
            }}
          />

          <div className="lbl">
            Font
          </div>

          <div className="f">
            <select
              value={st.font}
              onChange={(e) =>
                upd('font', e.target.value)
              }
            >
              {Object.keys(FONTS)
                .filter((f) => f !== 'Hind')
                .map((f) => (
                  <option key={f}>
                    {f}
                  </option>
                ))}
            </select>
          </div>

          <div className="lbl">
            Animation
          </div>

          <div className="f">
            <select
              value={st.anim}
              onChange={(e) =>
                upd('anim', e.target.value)
              }
            >
              {[
                ['pop', 'Word pop'],
                ['reveal', 'Word by word'],
                ['slide', 'Slide up'],
                ['fade', 'Fade in'],
                ['none', 'None'],
              ].map(([v, n]) => (
                <option
                  key={v}
                  value={v}
                >
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div className="lbl">
            Text / highlight / box colour
          </div>

          <div className="f">
            <input
              type="color"
              value={st.c1}
              onChange={(e) =>
                upd('c1', e.target.value)
              }
            />

            <input
              type="color"
              value={st.c2}
              onChange={(e) =>
                upd('c2', e.target.value)
              }
            />

            {st.box && (
              <input
                type="color"
                value={st.box}
                onChange={(e) =>
                  upd('box', e.target.value)
                }
              />
            )}
          </div>
        </section>
      </div>
    </>
  );
}
