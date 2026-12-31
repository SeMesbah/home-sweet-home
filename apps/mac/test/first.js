/** Long enough to hear the sound first, short enough to end while the window is hidden. */
const FOCUS_MINUTES = 2;
let startedAt = 0;
/** Which files of recorded notes the page got. Without them other instruments would play. */
const recorded = [];
const load = window.fetch;
window.fetch = async (...args) => {
  const answer = await load(...args);
  const name = /([a-zA-Z]+)-[^/]*\.bin$/.exec(answer.url)?.[1];
  if (name) recorded.push(`${name} ${answer.status}`);
  return answer;
};

async function hideFor(seconds) {
  await ask({ do: 'close' });
  await wait(1);
  expect(!(await state()).visible, 'the window is still there');
  const seen = document.visibilityState;
  const gap = await wait(seconds);
  return { gap, seen };
}

async function reopen() {
  await ask({ do: 'reopen' });
  await wait(1);
  expect((await state()).visible, 'the window did not come back');
}

run({
  async 'The page loads, with its own font'() {
    await until('Start focus', () => find('Start focus'));
    await document.fonts.ready;
    expect(document.title === 'Home Sweet Home', `title is ${document.title}`);
    expect(document.fonts.check('16px "Jersey 15"'), 'the font is missing');
    expect(location.href === 'homesweethome://localhost/', `address is ${location.href}`);
  },
  async 'What this WebKit has'() {
    return JSON.stringify({
      browser: navigator.userAgent,
      secure: isSecureContext,
      locks: !!navigator.locks,
      storage: !!navigator.storage?.persist,
      randomUUID: !!crypto.randomUUID,
      checkVisibility: !!Element.prototype.checkVisibility,
      fullScreen: document.fullscreenEnabled,
      floatingWindow: !!window.documentPictureInPicture,
      property: CSS.supports('syntax', '*') || !!CSS.registerProperty,
    });
  },
  async 'The page counts as secure'() {
    if (!isSecureContext) throw new Warning('It does not, so the page uses its fallbacks.');
  },
  async 'The page has a way to speak to the app'() {
    expect(typeof window.sweetHome?.post === 'function', 'sweetHome is missing');
  },
  async 'The security policy lets the page work'() {
    expect(refused.length === 0, refused.join('\n'));
  },
  async 'The security policy blocks inline scripts, eval and other sites'() {
    const script = document.createElement('script');
    script.textContent = 'window.inlineRan = true';
    document.head.append(script);
    expect(!window.inlineRan, 'an inline script ran');
    // From a timer, so that no tool that drives the page lends it more rights.
    await new Promise((done) => setTimeout(done));
    let evaluated = false;
    try {
      evaluated = (0, eval)('true');
    } catch {
      // This is what should happen.
    }
    expect(!evaluated, 'eval ran');
    const reached = await fetch('https://example.com/', { mode: 'no-cors' }).then(
      () => true,
      () => false,
    );
    expect(!reached, 'another site was reached');
    await until('two refusals', () => refused.length >= 2, 3);
    problems.length = 0;
    return refused.join('\n');
  },
  async 'Only the files of the page are served'() {
    const page = await fetch('/');
    expect(page.ok, `the page answers ${page.status}`);
    const policy = page.headers.get('Content-Security-Policy');
    expect(policy?.includes("script-src 'self'"), `policy is ${policy}`);
    for (const path of [
      '/_headers',
      '/nothing.js',
      '/../Info.plist',
      '/%2e%2e/%2e%2e/Info.plist',
      '/assets/..%2f..%2f..%2fInfo.plist',
      '//etc/hosts',
    ]) {
      const answer = await fetch(`homesweethome://localhost${path}`).catch(() => ({ ok: false }));
      expect(!answer.ok, `${path} was served`);
    }
    const sent = await fetch('/', { method: 'POST', body: 'x' }).catch(() => ({ ok: false }));
    expect(!sent.ok, 'a POST was answered');
    await wait(0.5);
    problems.length = 0;
  },
  async 'The house is drawn'() {
    const canvas = await until('the picture', () => document.querySelector('canvas.room'));
    return until('more than 20 colours', () => {
      if (!canvas.width) return '';
      const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
      const colours = new Set(new Uint32Array(data.buffer)).size;
      return colours > 20 ? `${colours} colours, ${canvas.width}x${canvas.height}` : '';
    });
  },
  async 'Snapshot of the start'() {
    await wait(1);
    await snapshot('1 start');
  },
  async 'MENU opens with a click'() {
    await tap('Menu');
    await until('the menu', () => document.querySelector('.game-menu'));
    await wait(1);
    await snapshot('2 menu');
    await closePanel();
  },
  async 'SETTINGS opens, and the rhythm can be changed'() {
    await tap('Settings');
    await until('the settings', () => document.querySelector('.settings-menu'));
    await wait(1);
    await snapshot('3 settings');
    // The first of the two lists is the sound for focus.
    await tap('Lo-fi café', '.choices label');
    await tap('Listen', '.listen');
    await until('the four files of the café', () => new Set(recorded).size >= 4, 40);
    await wait(2);
    await tap('Magical library', '.choices label');
    await until('the files of the library', () => new Set(recorded).size >= 9, 40);
    await wait(2);
    await tap('Steady calm', '.choices label');
    await wait(0.5);
    await tap('Rhythm', '[role="tab"]');
    await tap('Custom', '.choices label');
    const minutes = await until('the minutes', () => document.querySelector('.custom input'));
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(
      minutes,
      FOCUS_MINUTES,
    );
    minutes.dispatchEvent(new Event('input', { bubbles: true }));
    await wait(0.5);
    await snapshot('4 rhythm');
    await closePanel();
  },
  async 'Start focus works'() {
    await tap('Start focus');
    startedAt = Date.now();
    await until('Focus', () => heading() === 'Focus');
    await until('the app to know', async () => (await state()).sessionRuns);
    const { title } = await state();
    expect(/^0[12]:\d\d Focus$/.test(title), `the window is called ${title}`);
    await wait(2);
    await snapshot('5 focus');
  },
  async 'The files of the recorded instruments arrive'() {
    await until('nine files', () => new Set(recorded).size >= 9, 40);
    const names = [
      'cafeKit',
      'cellos',
      'chimes',
      'contrabass',
      'flute',
      'grand',
      'harp',
      'vibraphone',
      'violins',
    ];
    const found = [...new Set(recorded)].sort().join(', ');
    expect(found === names.map((name) => `${name} 200`).join(', '), found);
    return found;
  },
  async 'The sound can be heard'() {
    const began = ear?.context.currentTime ?? 0;
    try {
      await until('sound above -50 dB', () => level() > -50, 40);
    } catch (error) {
      const clock = `sound is ${ear?.context.state}, its clock moved ${((ear?.context.currentTime ?? 0) - began).toFixed(1)} s, level ${level()} dB`;
      if (!hasSpeaker) throw new Warning(`This Mac has no sound device: ${clock}`);
      throw new Error(`${error.message}: ${clock}`);
    }
    return `${level().toFixed(1)} dB at ${ear.context.sampleRate} Hz`;
  },
  async 'Timer and sound go on while the window is closed'() {
    const seconds = Math.max(60, FOCUS_MINUTES * 60 + 15 - (Date.now() - startedAt) / 1000);
    const { gap, seen } = await hideFor(seconds);
    const loud = level();
    const measured = `${seconds.toFixed(0)} s, page ${seen}, longest wait for the next second ${gap.toFixed(1)} s, ${loud.toFixed(1)} dB`;
    expect(heading() === 'Break', `the break did not begin: ${heading()}, ${measured}`);
    expect(gap < 3, `the clock stood still: ${measured}`);
    if (hasSpeaker) expect(loud > -60, `the sound stopped: ${measured}`);
    return measured;
  },
  async 'The break is announced'() {
    expect((await events('alert Time to rest')).length === 1, 'no alert came');
  },
  async 'The Dock icon brings the window back'() {
    await reopen();
    await wait(2);
    await snapshot('6 break');
  },
  async 'The timer also goes on without sound'() {
    await tap('Settings');
    await tap('Sound', '[role="tab"]');
    await tap('Silence', 'fieldset:has(input[name="rest"]) .choices label');
    await closePanel();
    await wait(4);
    const { gap } = await hideFor(60);
    const measured = `longest wait for the next second ${gap.toFixed(1)} s, ${level().toFixed(0)} dB`;
    await reopen();
    if (gap >= 3) throw new Warning(`Late: ${measured}`);
    return measured;
  },
  async 'A session ends and is stored'() {
    await tap('Menu');
    await tap('End session');
    await until('Start focus', () => find('Start focus'));
    await until('the app to know', async () => !(await state()).sessionRuns);
    const focus = await until('the entry', async () =>
      (await stored('sessions')).find(({ type }) => type === 'focus'),
    );
    expect(focus.outcome === 'completed', `the round was ${focus.outcome}`);
    const late = (focus.actualMs / 1000 - FOCUS_MINUTES * 60).toFixed(1);
    return `${(await stored('sessions')).length} entries, focus ${late} s off`;
  },
});
