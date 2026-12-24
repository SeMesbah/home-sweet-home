#!/bin/bash
# Starts the built app twice with a script inside the page and prints what the scripts found.
# Takes about seven minutes. Everything is written to apps/mac/build/test.
set -uo pipefail
cd "$(dirname "$0")"
name='Home Sweet Home'
app="../build/$name.app"
out="$(cd ../build && pwd)/test"
rm -rf "$out"

if system_profiler SPAudioDataType | grep -q 'Default Output Device: Yes'; then
  speaker=true
else
  speaker=false
  echo '::warning::This Mac has no sound device, so silence is not counted as a failure.'
fi

for which in first second; do
  mkdir -p "$out/$which"
  script="$out/$which.js"
  { echo "const hasSpeaker = $speaker;"; cat tools.js "$which.js"; } > "$script"
  "$app/Contents/MacOS/$name" --test "$script" "$out/$which" > "$out/$which/app.log" 2>&1 &
  running=$!
  # The whole screen shows what a picture of the page cannot: the window, its title and any question
  # that macOS asks.
  sleep 45
  screencapture -x "$out/$which/screen.png" || true
  wait "$running"
  echo $? > "$out/$which/exit-code"
done
node check.mjs "$out/first" "$out/second"
