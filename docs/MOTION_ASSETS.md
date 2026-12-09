# Story Motion & Media Direction

## Visual direction

Use the existing hand-crafted story illustrations as the visual baseline: warm editorial storybook scenes, muted blue and sage green, warm cream, restrained rust accents, soft natural light, and readable composition. Keep characters, locations, props, and palette consistent across chapters so the story feels like one world.

## Motion language

- Ambient loops: rain, steam, foliage, water, passing transport, and changing light. Keep movement slow and peripheral.
- Story beats: use short transitions when a chapter, decision, or relationship state changes. Reserve stronger movement for meaningful narrative events.
- Learning UI: keep reading, word lookup, and recall controls calm and stable. Motion must never obscure text or become a prerequisite for understanding.
- Use one or two animated layers per illustration. Avoid constant camera shake, fast zooms, and decorative motion competing with reading.

## Media format

1. SVG and CSS for small ambient loops and interface feedback.
2. WebP/AVIF for static scene art and chapter posters.
3. WebM with MP4 fallback for short cinematic scene clips; provide a poster image.
4. GIF for small previews or simple loops where broad compatibility is more useful than file size.

The current first pass animates existing SVG scenes only. Video and generated GIF assets can be added chapter by chapter after their visual continuity, file size, and narrative purpose are reviewed.

## Accessibility and performance

- Respect `prefers-reduced-motion`; keep a complete static scene when motion is reduced.
- Never autoplay audio. Video loops should be muted, inline, and accompanied by a poster.
- Lazy-load non-critical video and defer off-screen media.
- Keep motion subtle on mobile and avoid large files in the initial page bundle.
- Preserve captions and meaningful alternative text for every scene.

## Asset organization

Place future story media under `apps/web/public/media/story/<level>/<chapter>/`. Use descriptive kebab-case filenames and keep a small manifest alongside each batch with: asset type, chapter, scene, duration, poster, caption/alt text, source, rights, file size, and editorial review status.

AI-generated media remains a draft until checked for character continuity, scene accuracy, visual artifacts, and consistency with the published chapter.


## Versioned scene media

Scene revisions may include an optional `media` object with `type`, `src`, `poster`, and `alt`. Paths must be root-relative and stay under `/media/story/`; remote URLs, traversal segments, query strings, and mismatched extensions are rejected by the content importer.

- `image`: WebP, AVIF, PNG, or JPEG.
- `gif`: GIF plus a static image poster.
- `video`: WebM or MP4 plus a static image poster. Playback is muted, inline, and looped.
- Reduced-motion preferences use the poster for GIF and video content.
- Files are committed under `apps/web/public/media/story/<level>/<chapter>/`; the Content Studio stores the path in the immutable chapter revision. Uploading binary media through the Content Studio remains future work.

The first A2 arrival scene continues to use the animated built-in SVG from the previous iteration. This establishes the scene loop before adding a reviewed GIF/video clip.
