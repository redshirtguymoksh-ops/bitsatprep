#!/bin/sh
# Publishes what is already committed: the whole project to "main",
# then the contents of public/ to "gh-pages" (the live site).
# It never forces. If anything looks out of step it stops and says why.
#
# Use:  sh tools/publish.sh
set -eu
cd "$(git rev-parse --show-toplevel)"

if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "STOP: there are changes that are not committed yet."; exit 1
fi

git fetch -q origin

if ! git merge-base --is-ancestor origin/main HEAD; then
  echo "STOP: GitHub has changes this copy does not have. Run: git merge origin/main"; exit 1
fi

if grep -rnIE 'FORM_LINK|^<<<<<<<|^>>>>>>>' public; then
  echo "STOP: a placeholder or merge marker is still in public/."; exit 1
fi

live_tree=$(git rev-parse 'origin/gh-pages^{tree}')
main_tree=$(git rev-parse 'origin/main:public')
if [ "$live_tree" != "$main_tree" ]; then
  echo "STOP: the live site does not match public/ on GitHub's main. Someone published another way. Check before going on."; exit 1
fi

git push -q origin HEAD:main
echo "main: pushed"

new_tree=$(git rev-parse 'HEAD:public')
if [ "$new_tree" = "$live_tree" ]; then
  echo "live site: no change in public/, nothing to publish"; exit 0
fi

msg=$(git log -1 --format=%B)
commit=$(git commit-tree "$new_tree" -p origin/gh-pages -m "$msg")
git push -q origin "${commit}:refs/heads/gh-pages"
echo "live site: published (takes up to about two minutes to show)"
