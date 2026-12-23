/** Every text of the patterns page, in one place. */
import type { Family, Pattern } from '../insights/patterns';
import type { ImportProblem } from '../data/backup';

const WEEKDAYS = [
  'Sundays',
  'Mondays',
  'Tuesdays',
  'Wednesdays',
  'Thursdays',
  'Fridays',
  'Saturdays',
];
const PARTS: Record<string, string> = {
  morning: 'in the morning',
  afternoon: 'in the afternoon',
  evening: 'in the evening',
  night: 'at night',
};
const TOPIC: Record<string, string> = {
  work: 'work is on your mind',
  people: 'people are on your mind',
  health: 'health is on your mind',
  money: 'money is on your mind',
  nothing: 'nothing much is on your mind',
};

const one = (n: number) => n.toFixed(1);
const count = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
const entries = (n: number) => count(n, 'entry', 'entries');
const higher = (p: Pattern) => (p.inside > p.outside ? 'higher' : 'lower');
const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

function sentence(p: Pattern): string {
  const numbers = `(average ${one(p.inside)} against ${one(p.outside)} out of 10)`;
  const start = `Anxiety tends to be ${higher(p)}`;
  switch (p.family) {
    case 'breaks':
    case 'breathing': {
      const change = p.outside < p.inside ? 'lower' : 'higher';
      const when =
        p.family === 'breaks'
          ? 'at the end of a break than at its start'
          : 'after breathing than before';
      return `Anxiety tends to be ${change} ${when} (average ${one(p.outside)} against ${one(p.inside)} out of 10).`;
    }
    case 'dayPart':
      return `${start} ${PARTS[p.key]} than at other times ${numbers}.`;
    case 'weekday':
      return `${start} on ${WEEKDAYS[Number(p.key)]} than on other days ${numbers}.`;
    case 'topic':
      return `${start} when ${TOPIC[p.key]} than when you pick something else ${numbers}.`;
    case 'sleep':
      return `${start} on days after poor sleep than after good sleep ${numbers}.`;
    case 'caffeine':
      return `${start} when you have had a lot of caffeine than when you have had little ${numbers}.`;
    case 'tension':
      return `${start} when your body feels tense than when it feels loose ${numbers}.`;
  }
}

const BARS: Record<Family, (key: string) => [string, string]> = {
  breaks: () => ['Start of break', 'End of break'],
  breathing: () => ['Before', 'After'],
  dayPart: (key) => [capital(key), 'Other times'],
  weekday: (key) => [WEEKDAYS[Number(key)] ?? '', 'Other days'],
  topic: (key) => [capital(key), 'Other topics'],
  sleep: () => ['Poor sleep', 'Good sleep'],
  caffeine: () => ['A lot', 'A little'],
  tension: () => ['Tense', 'Loose'],
};

export const patternsText = {
  title: 'Looking back',
  close: 'Back',
  nav: 'Sections',
  sections: {
    week: 'This week',
    patterns: 'Patterns',
    soundTest: 'Sound test',
    data: 'Your data',
    support: 'Support',
  },
  loading: 'Opening your notes…',
  failed: 'Your entries could not be read. Check that this browser allows site data.',

  week: {
    focus: (minutes: number, days: number) =>
      minutes ? `You focused for ${minutes} min on ${count(days, 'day')}.` : 'No focus time yet.',
    breaks: (taken: number, offered: number) =>
      offered ? `You took ${taken} of ${count(offered, 'break')}.` : 'No breaks have come up yet.',
    checkIns: (n: number, anxiety: number | null) =>
      anxiety === null
        ? 'No check-ins. That is fine.'
        : `${count(n, 'check-in')}, with anxiety around ${one(anxiety)} out of 10.`,
    chart: 'Focus minutes over the past seven days',
    day: (date: number) => new Date(date).toLocaleDateString('en', { weekday: 'short' }),
    dayValue: (date: number, minutes: number) =>
      `${new Date(date).toLocaleDateString('en', { weekday: 'long' })}: ${minutes} min`,
    questionTitle: 'Something to write about',
    questions: [
      'When did you feel most at ease this week?',
      'What took more energy than you expected?',
      'What is one thing you want less of next week?',
      'Who or what helped you this week?',
      'What did you finish that deserves a moment?',
      'What kept coming back to your mind?',
      'When did a break do you good?',
      'What would make next Monday a little easier?',
    ],
    questionNote: 'On paper or anywhere you like. Nobody else needs to see it.',
    checkTitle: 'About the check-ins',
    check: 'Do they help, or do they feel like too much?',
    helps: 'They help',
    tooMuch: 'Too much, turn them off',
    thanks: 'Thank you. You will be asked again next week.',
    off: 'Check-ins are off.',
    turnOn: 'Turn them on',
  },

  patterns: {
    intro:
      'Patterns show what tends to go together, not what causes what. They come from your break check-ins.',
    families: {
      breaks: 'Before and after breaks',
      breathing: 'Before and after breathing',
      dayPart: 'Time of day',
      weekday: 'Day of the week',
      topic: 'What is on your mind',
      sleep: 'Sleep',
      caffeine: 'Caffeine',
      tension: 'Body tension',
    } satisfies Record<Family, string>,
    sentence,
    bars: (p: Pattern) => BARS[p.family](p.key),
    rests: (p: Pattern) =>
      p.family === 'breaks'
        ? `Rests on ${count(p.insideCount, 'break')} with a check-in at both ends.`
        : p.family === 'breathing'
          ? `Rests on ${count(p.insideCount, 'breathing pause')} with a check-in before and after.`
          : `Rests on ${entries(p.insideCount)}, compared with ${p.outsideCount}.`,
    scale: 'Bars run from 0 to 10.',
    nothing: (family: Family, n: number) =>
      family === 'breaks'
        ? `Nothing clear yet, from ${count(n, 'break')}.`
        : family === 'breathing'
          ? `Nothing clear yet, from ${count(n, 'breathing pause')}.`
          : `Nothing clear yet, from ${entries(n)}.`,
    needs: (family: Family, n: number) =>
      family === 'breaks'
        ? `${count(n, 'more break')} with a check-in at both ends, and this can be compared.`
        : family === 'breathing'
          ? `${count(n, 'more breathing pause')} with a check-in before and after, and this can be compared.`
          : `At least ${count(n, 'more entry', 'more entries')}, on different days.`,
  },

  soundTest: {
    intro:
      'Which of two sounds goes with better focus for you? The app gives each of the next 16 focus rounds one of them, eight each in mixed order. After each round you rate your focus from 1 to 5.',
    expect:
      'You can hear which sound is playing, so what you expect can influence your ratings. Treat the result as a hint, not as proof.',
    first: 'First sound',
    second: 'Second sound',
    same: 'Pick two different sounds.',
    start: 'Start the test',
    running: (done: number, of: number) => `${done} of ${of} rounds rated`,
    waiting: 'The next focus round plays one of the two. Come back here any time.',
    stop: 'Stop this test',
    stopAsk: 'Stop for good? The ratings stay in your data.',
    stopYes: 'Yes, stop',
    stopNo: 'Keep going',
    stopped: (done: number) => `Stopped after ${count(done, 'rating')}, so no sound is named.`,
    ratingsTitle: 'Every rating',
    noRatings: 'No ratings yet.',
    rating: (round: number, name: string, value: number) =>
      `Round ${round}: ${name}, ${value} of 5`,
    round: 'Round',
    averages: 'Average rating out of 5',
    gap: (gap: number) => `Average gap: ${one(Math.abs(gap))} points.`,
    interval: (low: number, high: number, a: string, b: string) =>
      `The 90% interval for the gap (${a} minus ${b}) runs from ${one(low)} to ${one(high)}.`,
    verdict: {
      tooEarly: 'Too early to say.',
      noClearDifference: 'No clear difference between the two.',
      winner: (name: string) => `Your focus ratings were higher with ${name}.`,
    },
    again: 'Start a new test',
  },

  data: {
    intro: 'Everything stays in this browser. Nothing is sent anywhere.',
    due: 'A gentle reminder: your last backup is more than 30 days old.',
    dueFirst: 'A gentle reminder: your entries go back over 30 days and have no backup yet.',
    last: (time: number) =>
      `Last backup: ${new Date(time).toLocaleDateString('en', { dateStyle: 'long' })}.`,
    never: 'No backup yet.',
    exportTitle: 'Keep a copy',
    exportJson: 'Export everything',
    exportCsv: 'Export check-ins (CSV)',
    plain: 'The files are not encrypted. Anyone who opens them can read your notes.',
    importTitle: 'Bring a copy back',
    importJson: 'Import a backup file',
    importNote: 'Entries are merged with what is here. Nothing is removed.',
    imported: (n: number) => `Done. ${count(n, 'record')} added or updated.`,
    problems: {
      tooLarge: 'This file is larger than 10 MB, so it was not read. Nothing was changed.',
      notJson: 'This file is damaged or is not a backup. Nothing was changed.',
      foreign: 'This file is not a Nook backup. Nothing was changed.',
      damaged: 'This backup is damaged. Nothing was changed.',
    } satisfies Record<ImportProblem, string>,
    importFailed: 'The import did not work. Nothing was changed.',
    deleteTitle: 'Start over',
    delete: 'Delete everything',
    deleteWarning:
      'This removes every session, check-in, sound test and setting from this browser. It cannot be undone. You may want to export a copy first.',
    deleteYes: 'Yes, delete everything for good',
    deleteNo: 'Keep my data',
    deleted: 'Everything was deleted.',
    failed: 'That did not work. Please try again.',
  },

  support: {
    title: 'If things feel too heavy',
    intro:
      'You do not have to sit with it alone. Talking to someone can help, and you do not need a special reason to call.',
    notHelp: 'Nook is a cozy focus timer. It is no replacement for help from a person.',
    danger: 'If your life or someone else’s is in danger, call the emergency number now.',
    emergency: 'In the European Union the emergency number is',
    other: 'Another country? Find a helpline at',
    otherName: 'findahelpline.com',
    lines: 'Crisis lines by country',
    checked: (date: string) =>
      `Numbers checked on ${date} on the pages linked below. They can change.`,
    source: 'Source',
    languages: 'Languages',
  },
};
