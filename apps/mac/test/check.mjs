/** Prints what the test runs of the app found, and fails if anything did. */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';

const MARKS = { passed: '✅', warning: '⚠️', failed: '❌' };
const lines = [];
let failures = 0;

function tell(run, { name, result, detail }) {
  lines.push(`${MARKS[result]} ${name}${detail ? `: ${detail.replaceAll('\n', ' | ')}` : ''}`);
  if (result === 'failed') failures++;
  if (result !== 'passed') {
    // GitHub shows these beside the run. A line break would end the message.
    const kind = result === 'failed' ? 'error' : 'warning';
    console.log(`::${kind} title=${run}::${name}%0A${detail.replaceAll('\n', '%0A')}`);
  }
}

for (const folder of process.argv.slice(2)) {
  const run = basename(folder);
  const read = (file) =>
    existsSync(`${folder}/${file}`) ? readFileSync(`${folder}/${file}`, 'utf8') : '';
  const { notes = [], events = [], finished = false } = JSON.parse(read('results.json') || '{}');
  lines.push('', `### ${run}`, '');
  for (const note of notes) tell(run, note);
  const code = read('exit-code').trim();
  tell(run, {
    name: 'The app came to its end, and closing its window quit it',
    result: finished && code === '0' ? 'passed' : 'failed',
    detail: finished && code === '0' ? '' : `finished: ${finished}, exit code ${code}`,
  });
  lines.push('', 'What the app did:', ...events.map((event) => `- ${event}`));
  const log = read('app.log').trim();
  if (log) lines.push('', 'What it printed:', '```', log.slice(-4000), '```');
}

const report = lines.join('\n');
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `${report.replaceAll(/^([✅⚠❌])/gmu, '- $1')}\n`,
  );
process.exitCode = failures ? 1 : 0;
