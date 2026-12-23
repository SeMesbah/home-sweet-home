// What they carry through the house, in the colours of THINGS. front: seen from the front, side: they look right. Mug and book are in people-parts.mjs.
import { part } from './doing-parts.mjs';

const KETTLE = [
  '....oooo.....', '...oBBBBo....', '..oBooooBo...', '..oBobboBo.oo', '..ooccccooooCo', '.occhhcccckoko', '.ocChccccckCo.', '.occccccccko..', '..okcccckko...', '...ooooooo....',
].map((r) => r.padEnd(14, '.'));
const RECORD = ['..onnnnno..', '.onNnnnnno.', 'ooooooooooo', 'oRRRRRRRRro', 'oRRiiiiRRro', 'oRiInnIiRro', 'oRinbbniRro', 'oRiInnIiRro', 'oRRiiiiRRro', 'oRRRRRRRRro', 'orbbbrrrrro', 'ooooooooooo'];
const CANNED = ['...oooo.......', '..oBBBBo...oo.', '.oBo..oBo.oDdo', '.oBoooooooDdo.', '..oDDDDDdDdo..', '..oDDDDDddo...', '..oDDDDdddo...', '..oDDDDdddo...', '..oddddddo....', '...oooooo.....'];
const LOG = ['.oooooooooooo.', 'oWWWWwWWWWWoio', 'owwwwwwqwwoiWo', 'owqqwwwwwwoWio', 'oqwwwwqqwqoiio', '.oooooooooooo.'];
const BAG = ['.oIoooIo.', 'oiiiiiiIo', 'oiiiiiiIo', 'oiiUUiUIo', 'oiUnUUUIo', 'oiiUUiUIo', 'oiiiiiiIo', 'oIIIIIIIo', '.ooooooo.'];
const TRAY = ['...oEEooEEooEEo...', '..oEeeEoeeEoeeEo..', 'oooooooooooooooooo', 'oWWWWWWWWWWWWWWWWo', '.owwwwwwwwwwwwwwo.', '..oooooooooooooo..'];
const PLATE = ['..oEEooEEo..', '.oEeeEoeeEo.', 'oooooooooooo', 'oWWWWWWWWWWo', '.owwwwwwwwo.', '..oooooooo..'];

const LONG_LOG = ['.oooooooooooooooooo.', 'oWWWWWwWWWWWWWWWWoio', 'owwwwwwqwwwwqwwwoiWo', 'owqqwwwwwwwwwwwwoWio', 'oqwwwwwwqqwwwwqqoiio', '.oooooooooooooooooo.'];
/** Over the lower edge of log and tray, when both hands carry them. */
export const FINGERS = { her: part([4, 22], ['ss........SS', 'sS........SS', 'oo........oo']), him: part([3, 22], ['sss........SSS', 'sSS........SSS', 'ooo........ooo']) };

/** `under`: the hands carry it from below, so it is drawn behind them; `hang`: it hangs from the hand. */
export const CARRIED = {
  teapot: { front: part([4, 21], KETTLE), side: part([11, 21], KETTLE) },
  wateringCan: { front: part([4, 21], CANNED), side: part([11, 21], CANNED) },
  record: { front: part([4, 14], RECORD), side: part([11, 14], RECORD) },
  log: { front: part([0, 18], LONG_LOG), side: part([9, 18], LOG) },
  catFood: { front: part([5, 15], BAG), side: part([12, 15], BAG) },
  tray: { front: part([1, 18], TRAY), side: part([12, 18], PLATE) },
};
/** Offered while kneeling: the log goes into the fire, the food falls into the bowl (two pictures). */
export const GIVEN = {
  log: [part([17, 24], LOG)],
  catFood: [
    part([16, 21], ['..ooooo...', '.oiiiiIo..', 'oiUUiUiIo.', 'oiUnUUiiIo', '.oUUiUiiIo', '..oiiiiIo.', '...ooIIo..', '....eoo...', '...e.e....', '....e.....', '...e.e....']),
    part([16, 21], ['..ooooo...', '.oiiiiIo..', 'oiUUiUiIo.', 'oiUnUUiiIo', '.oUUiUiiIo', '..oiiiiIo.', '...ooIIo..', '...e.oo...', '....e.....', '...e.e....', '....e.....']),
  ],
  tray: [part([17, 24], PLATE)],
};
