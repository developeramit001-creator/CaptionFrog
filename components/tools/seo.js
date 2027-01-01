// Extra copy for each tool page. Keep every claim in step with what the tool really does.
export const SEO = {
  '/ai-caption-generator': {
    uses: [['Instagram Reels', 'Bold word-by-word captions that people can follow with the sound off.'], ['YouTube Shorts and videos', 'Burn captions into the video or upload the SRT file.'], ['Teaching and talking-head clips', 'Make spoken points easier to follow and highlight key words.']],
    faqs: [['How do I add Hinglish captions to a Reel?', 'Upload the video, choose Hinglish, generate captions, fix any spelling and export the MP4.']],
  },
  '/video-to-text': {
    uses: [['YouTube descriptions', 'Turn your spoken script into a description, chapters or a blog draft.'], ['Subtitle files', 'Download SRT or VTT and add it to YouTube or your video editor.'], ['Repurposing', 'Pull quotes and post captions from a Reel or podcast clip.']],
    faqs: [['Can I make Hinglish subtitles from a Hindi video?', 'Yes. Choose Hinglish when generating captions to get Hindi speech written in Roman letters, then review the spelling.'], ['What is the difference between TXT and SRT?', 'TXT is plain text. SRT and VTT also carry timings, so a video player can show each line at the right moment.']],
  },
  '/audio-noise-remover': {
    uses: [['Voice-overs', 'Reduce fan or AC noise behind a voice recorded at home.'], ['Podcasts and interviews', 'Make speech easier to follow before you publish.'], ['Lectures and voice notes', 'Clean a phone recording so the words are clearer.']],
    faqs: [['How do I remove fan or AC noise from a recording?', 'Upload the recording, run the noise remover, compare the result with the original, then download the cleaned MP3.'], ['Which formats can I use?', 'MP3, WAV, M4A, FLAC, OGG and AAC audio. The cleaned file downloads as MP3.']],
  },
  '/video-noise-remover': {
    uses: [['Reels and Shorts', 'Reduce street or room noise behind your voice.'], ['Talking-head videos', 'Clean up fan, AC or hiss without filming again.'], ['Online classes', 'Make a recorded lesson easier to listen to.']],
    faqs: [['Does removing noise change my video picture?', 'The noise remover works on the sound. The original video stream is copied when compatible with MP4; otherwise it may be re-encoded, which can affect picture quality.'], ['Can I hear the difference before downloading?', 'Yes. Switch between Before and After and listen.']],
  },
  '/video-to-mp3': {
    uses: [['Podcast from video', 'Publish the sound of a video interview as audio.'], ['Reuse a voice-over', 'Save your narration to use in another edit.'], ['Listen later', 'Keep a lecture or talk you recorded as a small audio file.']],
    faqs: [['How do I convert MP4 to MP3?', 'Upload the MP4, choose a quality in the editor, press Create MP3 and download the file.'], ['Which video formats work?', 'MP4, MOV, WebM and MKV, up to 1 GB.']],
  },
  '/resize-video': {
    uses: [['Reels and Shorts (9:16)', 'Make a landscape video vertical.'], ['Instagram feed (4:5 or 1:1)', 'Fit a portrait or square post.'], ['YouTube (16:9)', 'Place a vertical clip in a widescreen frame.']],
    faqs: [['How do I make a landscape video vertical?', 'Upload it, choose the 9:16 frame and pick blurred background, black borders or crop.'], ['Will my video be cut off?', 'Only with Fill, which crops the edges. Blurred background and black borders keep the whole picture.']],
  },
};
