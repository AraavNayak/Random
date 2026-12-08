#!/bin/bash
# Starts PostgreSQL 18 (PostGIS) on port 5433 if it is not already up, then the map server.
cd "$(dirname "$0")/.."
PG=/opt/homebrew/opt/postgresql@18/bin
DATA=/opt/homebrew/var/postgresql@18
if ! "$PG/pg_isready" -h 127.0.0.1 -p 5433 >/dev/null 2>&1; then
  LC_ALL=en_US.UTF-8 "$PG/postgres" -D "$DATA" -p 5433 &
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    "$PG/pg_isready" -h 127.0.0.1 -p 5433 >/dev/null 2>&1 && break
    sleep 0.3
  done
fi
exec node server/index.js
