#!/bin/bash
# Shows a log beside the run on GitHub, readable without signing in: the last lines in short, plain
# pieces, because GitHub drops long messages. Lines that begin with a date are the phone's own log.
plain() { tr -cd '\11\12\40-\176' | cut -c1-300 | sed 's/%/%25/g'; }
show() { split -l "$2" --filter='echo "::error title='"$1"'::$(awk "{ printf \"%s%%0A\", \$0 }")"'; }
grep -avE '^[0-9]{2}-[0-9]{2} |^::' "$1" | plain | tail -n 45 | show Output 9
grep -aE '^[0-9]{2}-[0-9]{2} ' "$1" | grep -aiE 'homesweethome|chromium|AndroidRuntime' | plain | tail -n 24 | show Phone 8
