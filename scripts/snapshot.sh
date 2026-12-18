#!/usr/bin/env bash
# Snapshots the database for the rclone backup (~/.config/rclone/backup.sh runs this hourly):
#   backup/yomi-srs.db                    latest, overwritten each run
#   backup/daily/yomi-srs-YYYY-MM-DD.db   one per day, kept 14 days
# Uses SQLite's online backup, so it's safe while the server is running.
# The WaniKani cache is left out: the server downloads it again after a restore.
set -euo pipefail
cd "$(dirname "$0")/.."

mkdir -p backup/daily
tmp=$(mktemp backup/.snapshot-XXXXXX)
trap 'rm -f "$tmp"' EXIT

sqlite3 data/yomi-srs.db ".backup '$tmp'"
sqlite3 "$tmp" "PRAGMA journal_mode = DELETE; DELETE FROM wk_subject; DELETE FROM meta WHERE key = 'wanikani'; VACUUM;" > /dev/null
[ "$(sqlite3 "$tmp" 'PRAGMA integrity_check')" = ok ]

mv "$tmp" backup/yomi-srs.db
cp backup/yomi-srs.db "backup/daily/yomi-srs-$(date +%F).db"
find backup/daily -name 'yomi-srs-*.db' -mtime +14 -delete
