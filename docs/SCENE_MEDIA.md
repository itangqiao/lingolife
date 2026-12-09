# Chapter scene media

Scene revisions can include an optional media object with `type`, `src`, `poster`, and `alt`. References are stored inside the immutable `StoryRevision.payload` JSON and travel through the existing Content Studio draft/review/publish workflow.

## Supported formats

- Static image: WebP, AVIF, PNG, JPEG.
- Animated image: GIF plus a static poster.
- Short video: WebM or MP4 plus a static poster. Playback is muted, inline, and looped.

All media paths must be root-relative and remain under `/media/story/`. The importer rejects remote URLs, traversal segments, query strings, mismatched extensions, and references to files missing from the web public directory. GIF and video content uses its poster when `prefers-reduced-motion: reduce` is active.

Place reviewed files under `apps/web/public/media/story/<level>/<chapter>/`, then set the path and alternative text in the chapter editor. Binary uploads through the editor remain future work.
