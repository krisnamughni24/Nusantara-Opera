# Nusantara Opera

A browser toy in which four chibi Indonesian animals (bass, tenor, alto, soprano) sing a cappella, inspired by Google's Blob Opera. The interface is in Indonesian.

## Run it

Open `index.html` in a browser. There is nothing to install or build, so any static host (GitHub Pages, Vercel, Netlify) can serve the folder as it is.

## What it does

- Drag the singers to make them sing, or pick a song and watch all four follow the score.
- Choose from 71 animals, each with its scientific name.
- Choose from 66 stages: 27 concert halls around the world, 38 landmarks (one for every Indonesian province) and the original forest.
- Pick from 156 songs: 62 Indonesian, with at least one for every province, 74 from elsewhere, and 20 popular songs from 1892–1927 in a Pop category.
- Set the volume of each voice, record the performance as audio only or as a landscape 16:9 video of the whole screen (everything except the corner buttons, with no pointer; on a tall phone screen the stage sits left and the controls right), write your own tune in Music Maker, and import or export MIDI.
- Every list is sorted A to Z within its category.
- Songs and audio recordings keep playing when you switch to another tab. A video recording pauses, since a hidden page draws nothing, and so does any sound the device itself stops; coming back then shows a "Dijeda" box to carry on.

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
| `tests/check-songs.js` | Checks every song and that each province has one: `node tests/check-songs.js` |

## Songs

Only traditional songs, melodies first published before 1929, and new pieces written for this project are included. Seven provinces with no traditional tune that could be checked (Banten, Kalimantan Timur, Gorontalo and the four newest Papuan provinces) have a new piece, credited as "Gubahan baru". The singers use vowels only, so no lyrics are stored.
