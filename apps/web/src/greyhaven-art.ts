import type {SceneId} from './exploration-night';
// Local, original environment illustrations. No external requests or unlicensed game assets.
// The stage retains its inline SVG as an offline/error fallback.
export const greyhavenArt:Record<SceneId,{background:string;subtitle:string}>={
 'black-kite':{background:'greyhaven/black-kite.svg',subtitle:'THE BLACK KITE / AFTER HOURS'},
 'rain-alley':{background:'greyhaven/rain-alley.svg',subtitle:'LOWER DISTRICT / RAIN'},
 'private-lounge':{background:'greyhaven/private-lounge.svg',subtitle:'PRIVATE LOUNGE / LAST SET'},
 'clocktower':{background:'greyhaven/clocktower.svg',subtitle:'CLOCKTOWER / HARBOR LIGHTS'}
};
