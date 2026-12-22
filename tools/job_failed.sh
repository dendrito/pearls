#!/usr/bin/env bash
# Called by a workflow's last step when the job failed (if: failure()): opens the issue "<workflow> failed", or comments
# on it when one is already open, with a link to the run. GitHub emails the repository's watchers about a new issue or
# comment from github-actions, so a failure reaches Curió instead of waiting to be noticed.
# Needs GH_TOKEN (github.token with issues: write), GITHUB_REPOSITORY, GITHUB_WORKFLOW, GITHUB_SERVER_URL, GITHUB_RUN_ID. WHAT says what went wrong, when it isn't the usual.
set -u
title="$GITHUB_WORKFLOW failed"
run="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
body="The run of $(date -u '+%d %b %Y, %H:%M UTC') ${WHAT:-failed, so nothing from it was committed.} $run

Open the run, look at the step marked with a red cross, and fix what it says. Close this issue once a run succeeds."
n=$(gh issue list --repo "$GITHUB_REPOSITORY" --state open --search "in:title \"$title\"" --json number --jq '.[0].number // empty')
if [ -n "$n" ]; then gh issue comment "$n" --repo "$GITHUB_REPOSITORY" --body "$body"
else gh issue create --repo "$GITHUB_REPOSITORY" --title "$title" --body "$body"; fi
