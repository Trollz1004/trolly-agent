#!/bin/sh
# Lane boundary pre-push hook.
#
# Installed as .git/hooks/pre-push in each lane repo. It refuses a push that
# would cross the lane boundary, regardless of what the agent believes.
#
# NSFW lane: may push to youandinotai/*, may NOT push to Trollz1004/*.
# SFW lane:  may push to Trollz1004/*, may NOT push to youandinotai/*.
#
# git calls this hook with the remote name as $1 and the remote URL as $2, so
# the check is against the remote actually being pushed to. A cross-lane
# remote left on the repo for reference does NOT block a same-lane push.
#
# The owner is parsed from the remote URL so both URL forms are caught:
#   https://github.com/OWNER/repo.git
#   git@github.com:OWNER/repo.git

LANE=$(git config --local --get lane.identity 2>/dev/null)
[ -n "$LANE" ] || exit 0

block() {
  echo "LANE BLOCK: the $LANE lane may not push to a $2 repo."
  echo "  remote: $1 -> $3"
  echo "  $2 owns the other lane. Refusing the push."
  exit 1
}

# Owner of one remote URL, or empty if it is not a github.com URL.
owner_of() {
  echo "$1" | sed -n 's#^[^:]*://github\.com/\([^/]*\)/.*#\1#p; s#^[^@]*@github\.com:\([^/]*\)/.*#\1#p'
}

# $2 is the remote being pushed to. Fall back to every configured remote only
# if git did not pass a URL, so the check can never be skipped.
URL="$2"
if [ -n "$URL" ]; then
  REMOTES="$1 $2"
else
  REMOTES=$(git remote 2>/dev/null | while read -r r; do
    printf '%s %s\n' "$r" "$(git remote get-url --push "$r" 2>/dev/null)"
  done)
fi

for entry in $REMOTES; do
  case "$entry" in
    -*) continue ;;
  esac
  OWNER=$(owner_of "$entry")
  [ -n "$OWNER" ] || continue
  case "$LANE" in
    nsfw)
      if [ "$OWNER" = "Trollz1004" ]; then
        block "$entry" "Trollz1004" "$entry"
      fi
      ;;
    sfw)
      if [ "$OWNER" = "youandinotai" ]; then
        block "$entry" "youandinotai" "$entry"
      fi
      ;;
  esac
done
exit 0
