# Story media

Place reviewed static images, GIF loops, and short video files in this directory, organized by level and chapter:

- `a2/a2-01/`
- `b1/b1-01/`
- `b2/b2-01/`

Chapter scene JSON stores root-relative paths such as `/media/story/a2/a2-01/bus-stop-loop.gif`. GIF and video scenes require a static poster image for reduced-motion preferences and playback fallback. Keep video muted and short; never add autoplay audio.

The chapter Content Studio validates the media type, local path, file extension, poster, and alternative text before a draft can be saved.

The CMS media catalog scans this directory (including audio and SRT/VTT files) and records references from saved story revisions, including drafts and historical versions. It is read-only. Files with no recorded story references may still be used elsewhere; do not delete based solely on the catalog. Browser-local intensive listening imports remain separate.