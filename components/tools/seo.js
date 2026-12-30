// Extra copy for each tool page. Keep every claim in step with what the tool really does.
export const SEO = {
  '/video-to-text': {
    uses: [['YouTube descriptions', 'Turn your spoken script into a description, chapters or a blog draft.'], ['Subtitle files', 'Download SRT or VTT and add it to YouTube or your video editor.'], ['Repurposing', 'Pull quotes and post captions from a Reel or podcast clip.']],
    faqs: [['What is the difference between TXT and SRT?', 'TXT is plain text. SRT and VTT also carry timings, so a video player can show each line at the right moment.']],
  },
  '/audio-noise-remover': {
    uses: [['Voice-overs', 'Reduce fan or AC noise behind a voice recorded at home.'], ['Podcasts and interviews', 'Make speech easier to follow before you publish.'], ['Lectures and voice notes', 'Clean a phone recording so the words are clearer.']],
    faqs: [['Which formats can I use?', 'MP3, WAV, M4A, FLAC, OGG and AAC audio. The cleaned file downloads as MP3.']],
  },
  '/video-noise-remover': {
    uses: [['Reels and Shorts', 'Reduce street or room noise behind your voice.'], ['Talking-head videos', 'Clean up fan, AC or hiss without filming again.'], ['Online classes', 'Make a recorded lesson easier to listen to.']],
    faqs: [['Can I hear the difference before downloading?', 'Yes. Switch between Before and After and listen.']],
  },
  '/video-to-mp3': {
    uses: [['Podcast from video', 'Publish the sound of a video interview as audio.'], ['Reuse a voice-over', 'Save your narration to use in another edit.'], ['Listen later', 'Keep a lecture or talk you recorded as a small audio file.']],
    faqs: [['Which video formats work?', 'MP4, MOV, WebM and MKV, up to 1 GB.']],
  },
  '/resize-video': {
    uses: [['Reels and Shorts (9:16)', 'Make a landscape video vertical.'], ['Instagram feed (4:5 or 1:1)', 'Fit a portrait or square post.'], ['YouTube (16:9)', 'Place a vertical clip in a widescreen frame.']],
    faqs: [['Will my video be cut off?', 'Only with Fill, which crops the edges. Blurred background and black borders keep the whole picture.']],
  },
};
