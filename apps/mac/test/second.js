run({
  async 'Entries and settings are there after a restart'() {
    await until('Start focus', () => find('Start focus'));
    const entries = await stored('sessions');
    const [settings] = await stored('settings');
    expect(
      entries.some(({ type }) => type === 'focus'),
      `${entries.length} entries`,
    );
    expect(settings?.rhythm === 'custom', `rhythm is ${settings?.rhythm}`);
    expect(settings.custom.focus === 2, `focus is ${settings.custom.focus} minutes`);
    return `${entries.length} entries`;
  },
  async 'Looking back opens'() {
    await tap('Menu');
    await tap('Looking back');
    await tap('Your data');
    await until('the export', () => find('Export everything'));
    await snapshot('7 your data');
  },
  async 'A backup is saved'() {
    await tap('Export everything');
    const [saved] = await until('the file', async () => {
      const files = await events('saved home-sweet-home-backup-');
      return files.length && files;
    });
    const panel = (await events('panel')).join(', ');
    if (!/^panel shown for home-sweet-home-backup-[\d-]+\.json$/.test(panel))
      throw new Warning(`${saved}, but ${panel}`);
    return saved;
  },
  async 'A backup is read again'() {
    const field = document.querySelector('input[type="file"]');
    const label = field.closest('label').querySelector('span').textContent;
    await tap(label, 'label span');
    if (!document.body.textContent.includes('Done.')) {
      field.scrollIntoView({ block: 'nearest' });
      const box = field.getClientRects()[0];
      await ask({ do: 'click', x: box.x + 20, y: box.y + box.height / 2 });
    }
    await until('the import', () => document.body.textContent.includes('added or updated'));
  },
  async 'Odd messages do no harm'() {
    for (const message of ['nonsense', '{}', '{"type":"session","session":7}', '{"type":"alert"}'])
      window.sweetHome.post(message);
    window.sweetHome.post(
      JSON.stringify({ type: 'save', name: '../../../.evil.sh', mime: 'x', content: 'harmless' }),
    );
    const [saved] = await until('the file', async () => {
      const files = (await events('saved')).slice(1);
      return files.length && files;
    });
    expect(saved === 'saved evil.sh', saved);
    expect(!(await state()).sessionRuns, 'a session was made up');
  },
  async 'Links open outside'() {
    await tap('Support', 'nav button');
    await tap('findahelpline.com', 'a');
    await tap(document.querySelector('a[href^="tel:"]').textContent, 'a');
    const opened = await events('opened');
    expect(opened.length === 2, `opened: ${opened.join(', ')}`);
    expect(opened[0].startsWith('opened https://') && opened[1].startsWith('opened tel:'), opened);
    await closePanel();
    return opened.join(', ');
  },
  async 'Nothing else can be opened in the window'() {
    const before = (await events('opened')).length;
    for (const address of ['https://example.com/', 'file:///etc/hosts', 'data:text/html,x']) {
      location.href = address;
      await wait(0.5);
    }
    expect(!window.open('https://example.com/'), 'a second window opened');
    await wait(0.5);
    expect(location.href === 'homesweethome://localhost/', `address is ${location.href}`);
    expect(find('Start focus'), 'the page is gone');
    expect((await events('opened')).length === before, 'a script opened the browser');
    const stopped = await events('refused');
    expect(stopped.includes('refused https://example.com/'), `refused: ${stopped.join(', ')}`);
    problems.length = 0;
    return stopped.join(', ');
  },
  async 'Full screen'() {
    if (!document.fullscreenEnabled) throw new Warning('The page may not fill the screen.');
    await tap('Menu');
    await tap('Full screen');
    try {
      await until('the full screen', () => document.fullscreenElement, 6);
    } catch (error) {
      throw new Warning(error.message);
    }
    await wait(2);
    await snapshot('8 full screen');
    await document.exitFullscreen();
    await wait(2);
  },
});
