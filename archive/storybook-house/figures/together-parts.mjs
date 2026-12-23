// Arms for the pictures of both. Side views look right and are mirrored for the one on the right.
import { part } from './doing-parts.mjs';

/** Dance: the near arms meet in the middle at shoulder height, the far hands hold on to the other's back and shoulder. */
export const DANCE = {
  her: {
    near: part([9, 17], ['.......oso', '.....oosSo', '.vvooyyvo.', 'vYyyyyvo..', 'vYyyyvo...', 'vyyvoo....', '.vv.......']),
    far: part([27, 17], ['oo.', 'sso', 'sSo']),
  },
  him: {
    near: part([8, 17], ['........oso', '......oosSo', '.rkooosssSo', 'rkkkxssSSo.', 'kkkkxSSoo..', 'okkxxoo....', '.oo........']),
    far: part([28, 23], ['oo.', 'Sso', 'Sso', 'oo.']),
  },
};
/** Handing over a mug: her hands and his meet at it. */
export const GIVE = {
  her: part([9, 19], ['vYyv........', 'vYyyvoo.....', 'vYyyyyyooo..', '.vvyyyyyvsso', '...oovvvvsSo', '........ooo.']),
  him: part([8, 19], ['orkko........', 'orkkkoo......', 'okkkkxsooo...', '.okkxsssssso.', '..oooSSSSsSo.', '.....oooooo..']),
};
/** A hug: his arms on her back, seen from behind her. At the canvas of him. */
export const HUG = {
  over: part([-6, 19], ['...........oookkk..', '......oooosskkkkkko', '..oosssssssskkkkkko', '.ossssssSSSSxkkkxo.', '.oSSSSooooooooooo..', '..oooo.............']),
  under: part([-8, 24], ['.ooo.....', 'osssooo..', 'oSssssSo.', '.ooSSSSo.', '...oooo..']),
};
/** Looking at the stars, seen from behind: his arm around her. At the canvas of him. */
export const AROUND = part([-14, 18], [
  '................ook', '............oookkkk', '.........ooskkkkkkk', '.....ooosssskkkkkx.', '..oossssssSSoxxxo..', '.ossssSSSoooooo....', '.oSSSooo...........', '..ooo..............',
]);
/** Bending to the screen: one hand on the shoulder of the one who sits. */
export const LEAN_ON = {
  her: part([11, 17], ['.........ooo.', '......ooossso', '..vvvooyvvsSo', '.vYYYYyyvvoo.', 'vYyyyyyvvo...', 'vyyyvvoo.....', '.vvv.........']),
};
