# Story Character Asset Library

## Purpose

Keep recurring characters visually recognizable across chapters, scenes, and learning levels. Character identity is separate from chapter prose and from scene illustration assets.

## Current implementation

- Registry: `apps/web/src/features/story/model/story-characters.ts`
- Reusable portrait: `apps/web/src/features/story/components/StoryCharacter.vue`
- Season cast strip: `apps/web/src/features/story/components/StoryCastPanel.vue`

Every character has a stable ID, display name, narrative role, skin/hair/clothing palette, hair silhouette, default expression, and default pose. The current portraits are lightweight SVG vectors that match the existing editorial illustration palette and require no external image dependency.

## Cast

| Season | Stable IDs | Narrative roles |
|---|---|---|
| A2 · A New Beginning | learner, mia, alex, ben, sam, eva | learner, cafe friend, manager, housemate, rental contact, English-course classmate |
| B1 · Finding My Place | learner, tom, leila, leo | learner, community-project partner, new resident, cafe colleague |
| B2 · The Turning Point | learner, alex, nina, daniel, olivia | learner, team manager, three project colleagues |

Character descriptions follow the current story bible. The learner avatar stays deliberately generic so the learner can identify with the protagonist without a forced gender or fixed name.

## Continuity rules

1. Keep character IDs stable when names, relationships, or outfits appear in later chapters.
2. Change clothing only when the story timeline supports a wardrobe change; preserve each character's base palette and silhouette.
3. Use expression and pose to communicate a scene beat. Avoid adding new characters solely to decorate a scene.
4. Keep the same person visually consistent across SVG, raster, GIF, and video assets. Generated assets require editorial continuity review before publication.
5. Do not infer sensitive identity traits from names. Palette choices are illustration design decisions, not biographical claims.

## Future asset variants

When replacing vector portraits with generated artwork, retain the same IDs and add reviewed variants for portrait, full-body, neutral, speaking, listening, happy, concerned, and working poses. Store source, rights, prompt/version, dimensions, and review status in the asset manifest.
