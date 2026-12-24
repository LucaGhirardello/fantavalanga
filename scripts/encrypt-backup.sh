#!/usr/bin/env bash
# Packs the database dump folder into one encrypted file (gpg, AES-256) and checks
# that it opens again with the same passphrase. Used by .github/workflows/db-backup.yml.
# Usage: BACKUP_PASSPHRASE=... scripts/encrypt-backup.sh <dump folder> <output file.gpg>
#        scripts/encrypt-backup.sh --check-passphrase   (only checks that it is usable)
# How to open the file: docs/BACKUP.md.
set -euo pipefail

# The encrypted file can be tried offline without limits, so the passphrase must be long.
if [ "$(printf '%s' "${BACKUP_PASSPHRASE:-}" | wc -m)" -lt 24 ]; then
  echo "::error::Secret BACKUP_PASSPHRASE is missing or shorter than 24 characters: no backup made (docs/BACKUP.md)"
  exit 1
fi
[ "${1:-}" = "--check-passphrase" ] && exit 0

src=$1
out=$2
decrypt() { gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --decrypt "$1" 3<<<"$BACKUP_PASSPHRASE"; }

rm -f "$out"
tar -C "$src" -czf - . |
  gpg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 --symmetric \
    --cipher-algo AES256 --s2k-mode 3 --s2k-digest-algo SHA512 --s2k-count 65011712 \
    --output "$out" 3<<<"$BACKUP_PASSPHRASE"

# Every file must come back identical, or the backup is useless.
check=$(mktemp -d)
trap 'rm -rf "$check"' EXIT
decrypt "$out" | tar -C "$check" -xzf -
diff -rq "$src" "$check" >/dev/null || { echo "::error::The encrypted backup does not match the dump"; exit 1; }
echo "OK encrypted backup, opened again and identical"
