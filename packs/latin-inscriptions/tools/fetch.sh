#!/bin/sh
# Fetch the Epigraphic Database Heidelberg inscriptions at the pinned version.
# Data: CC BY-SA 4.0, Epigraphic Database Heidelberg / Heidelberg University Library.
# About 660 MB. Usage: sh fetch.sh [target-dir]
set -e
COMMIT=45f166654ab4551a1954617a0df8e56fa7724ccb
DIR=${1:-edh-data}
git clone --filter=blob:none --no-checkout https://github.com/epigraphic-database-heidelberg/data.git "$DIR"
cd "$DIR"
git checkout -q "$COMMIT"
echo "EDH at $COMMIT in $DIR"
