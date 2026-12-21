#!/bin/sh
# Copy the web app from the main project into the Apple project.
set -e
cd "$(dirname "$0")"
rm -rf www
cp -R ../www www
rm -f www/icon-512.png www/sitemap.xml
rm -rf www/read   # the pages for search engines (tools/make_chapter_pages.mjs) are for the website only
echo "www synced"
