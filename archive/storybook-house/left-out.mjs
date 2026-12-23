// What must go from today's drawing in src/scene/house, so that nothing is drawn twice: from the first text up to and including the second.
export const LEFT_OUT = [
  { file: 'house/kitchen.ts', what: 'kettle and its steam in things(); the loaf stays', from: '  box(p, 85, top - 8, 11, 7, 0xc07038, 3);', to: "0xd8cce0 : 0x948aa8);\n    }\n  });\n" },
  { file: 'house/music.ts', what: 'the two ellipses of the record in gramophone()', from: '  // the record\n', to: '0xd8434e);\n' },
  { file: 'house/music.ts', what: 'the call of notes() in drawBehind (and the function)', from: '  gramophone(p);\n  notes(p);\n}', to: '}', keep: '  gramophone(p);\n}' },
  { file: 'house/computer.ts', what: 'the lit screen at the end of computer(); the glass behind it stays', from: '  // the screen: lines of text and a small creature\n', to: "      my + 5,\n    );\n  });\n" },
];
