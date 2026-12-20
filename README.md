# Nusantara Opera

A browser toy in which four chibi Indonesian animals (bass, tenor, alto, soprano) sing a cappella, inspired by Google's Blob Opera. The interface is in Indonesian.

## Run it

Open `index.html` in a browser. There is nothing to install or build, so any static host (GitHub Pages, Vercel, Netlify) can serve the folder as it is.

## What it does

- Drag the singers to make them sing, or pick a song and watch all four follow the score.
- Choose from 71 animals, each with its scientific name.
- Choose from 65 stages: 27 concert halls around the world and 38 landmarks, one for every Indonesian province.
- Set the volume of each voice, record the performance, write your own tune in Music Maker, and import or export MIDI.

## Files

| File | Contents |
| --- | --- |
| `index.html` | Page, styles, voices (Web Audio), player and catalogues |
| `satwa.js` | Animals |
| `venue.js`, `panggung.js` | Concert halls, outside and inside |
| `nusantara.js` | Indonesian landmarks |
| `lagu.js` | Songs |
| `studio.js` | Recording, Music Maker and MIDI |
| `icon.svg`, `icon-32.png`, `icon-180.png` | Browser tab and home screen icons |
| `tests/check-songs.js` | Checks every song: `node tests/check-songs.js` |

## Songs

Only traditional songs, melodies first published before 1929, and new pieces written for this project are included. The singers use vowels only, so no lyrics are stored.
