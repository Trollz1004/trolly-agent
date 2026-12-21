#!/bin/sh
# Lane boundary pre-push hook.
#
# Installed as .git/hooks/pre-push in each lane repo. It refuses a push whose
# target remote is owned by any GitHub account other than this lane's own,
# regardless of what the agent believes.
#
# The lane's own account is resolved, in order, from:
#   git config --local lane.ownAccount                        (explicit setting)
#   git config --local credential.https://github.com.username (set by lane-init)
#   the built-in default "youandinotai"                       (this lane)
#
# git calls this hook with the remote name as $1 and the remote URL as $2, so
# the check is against the remote actually being pushed to. A reference remote
# left on the repo for another account does NOT block a same-lane push.
#
# The owner is parsed from the remote URL so both URL forms are caught:
#   https://github.com/OWNER/repo.git
#   git@github.com:OWNER/repo.git

LANE=$(git config --local --get lane.identity 2>/dev/null)
[ -n "$LANE" ] || exit 0

OWN_ACCOUNT=$(git config --local --get lane.ownAccount 2>/dev/null)
[ -n "$OWN_ACCOUNT" ] || OWN_ACCOUNT=$(git config --local --get credential.https://github.com.username 2>/dev/null)
[ -n "$OWN_ACCOUNT" ] || OWN_ACCOUNT=youandinotai

block() {
  echo "LANE BLOCK: the $LANE lane may only push to its own account ($OWN_ACCOUNT)."
  echo "  remote: $1 -> $2"
  echo "  The remote is owned by another account. Refusing the push."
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
  OWNER=$(owner_of "$URL")
  if [ -n "$OWNER" ] && [ "$OWNER" != "$OWN_ACCOUNT" ]; then
    block "$1" "$URL"
  fi
  exit 0
fi

for remote in $(git remote 2>/dev/null); do
  case "$remote" in
    -*) continue ;;
  esac
  remote_url=$(git remote get-url --push "$remote" 2>/dev/null)
  OWNER=$(owner_of "$remote_url")
  if [ -n "$OWNER" ] && [ "$OWNER" != "$OWN_ACCOUNT" ]; then
    block "$remote" "$remote_url"
  fi
done
exit 0
