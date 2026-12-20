#!/usr/bin/env bash
# After the weekly sweep (tools/sweep.mjs): opens the issue "Weekly sweep: notes and links to look at" when the report has
# failures, or updates the open one. Nothing is posted for a clean week. A new issue, or a comment, is what GitHub emails
# the repository's watchers about; an edited body is silent, so a comment is only added when the list of problems changed.
# Usage: tools/sweep_issue.sh <report folder>      Needs GH_TOKEN (issues: write) and GITHUB_REPOSITORY.
set -u
dir="${1:-build/sweep}"
[ -f "$dir/report.json" ] || { echo "no report.json: nothing to post"; exit 0; }
n_fail=$(jq '.failures' "$dir/report.json"); fp=$(jq -r '.fingerprint' "$dir/report.json")
[ "$n_fail" -gt 0 ] || { echo "clean sweep"; exit 0; }
title="Weekly sweep: notes and links to look at"
run="${GITHUB_SERVER_URL:-https://github.com}/${GITHUB_REPOSITORY:-}/actions/runs/${GITHUB_RUN_ID:-}"
body="$(head -c 60000 "$dir/report.md")

The full list is in the \"sweep-report\" download of [this run]($run). Fix what is listed (or tell Claude to), then close this issue. Next Wednesday's sweep opens a new one if anything is still wrong.
<!-- sweep:$fp -->"
n=$(gh issue list --repo "$GITHUB_REPOSITORY" --state open --search "in:title \"$title\"" --json number --jq '.[0].number // empty')
if [ -z "$n" ]; then gh issue create --repo "$GITHUB_REPOSITORY" --title "$title" --body "$body"; exit $?; fi
old=$(gh issue view "$n" --repo "$GITHUB_REPOSITORY" --json body --jq .body | grep -o 'sweep:[0-9a-f]*' | tail -1)
if [ "$old" = "sweep:$fp" ]; then echo "same problems as the open issue #$n: left as it is"; exit 0; fi
gh issue edit "$n" --repo "$GITHUB_REPOSITORY" --body "$body"
gh issue comment "$n" --repo "$GITHUB_REPOSITORY" --body "The sweep of $(date -u '+%d %b %Y') found $n_fail thing(s) to look at, and the list changed since the last one. The report above is the new one: $run"
