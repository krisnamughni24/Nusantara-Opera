# Nusantara Opera

A browser toy in which four chibi Indonesian animals (bass, tenor, alto, soprano) sing a cappella, inspired by Google's Blob Opera. The interface is in Indonesian.

## Run it

Open `index.html` in a browser. There is nothing to install or build, so any static host (GitHub Pages, Vercel, Netlify) can serve the folder as it is.

## What it does

- Drag a singer up and down to change the note and sideways to change the vowel, or pick a song and watch all four follow the score, rising and falling with the notes and leaning left and right with the vowels.
- Choose from 71 animals, each with its scientific name.
- Choose from 66 stages: 27 concert halls around the world, 38 landmarks (one for every Indonesian province) and the original forest.
- Pick from 223 songs in seven categories: Indonesia (62, with at least one for every province), Anak-anak (children's songs, 20), Dunia (world folk songs, 34), Rohani (Christmas and sacred songs, 28), Klasik (classical, 20), Pop & Film (old popular and film songs, 40) and Perang & Mars (war songs and marches, 19, among them First World War songs and Russian marches). All are in the public domain (a few, such as Singin' in the Rain, only in the United States). World songs carry their original titles. The song list shows everything at once or one category, ordered by category, A to Z or length.
- The whole app is one fixed landscape 16:9 frame (stage on top, player and four-part score in a panel below) that scales to fit any screen, windows included. A phone held upright is asked to turn, as in Nusantara Music, with a "Tetap tegak saja" button to carry on upright. The Layar button goes full screen where the browser allows it.
- Set the volume of each voice, record the performance as audio only or as a 16:9 video of the whole frame (everything except the corner buttons, with no pointer), play the takes back and save them.
- Open a .mid file to have the quartet sing it, or save the current song as MIDI.
- The gear beside the player opens the settings: main volume and theme (follow the device, light or dark). Space plays and pauses. The last song, its tempo and the settings are remembered on the device.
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
| `studio.js` | Recording, MIDI, settings and full screen |
| `icon.svg`, `icon-32.png`, `icon-180.png` | Browser tab and home screen icons |
| `tests/check-songs.js` | Checks every song, that each province has one, and that every song sits in exactly one category: `node tests/check-songs.js` |

## Songs

Only traditional songs, melodies first published before 1929, and new pieces written for this project are included. Seven provinces with no traditional tune that could be checked (Banten, Kalimantan Timur, Gorontalo and the four newest Papuan provinces) have a new piece, credited as "Gubahan baru". The singers use vowels only, so no lyrics are stored. A tune with words keeps the vowels of its words; every other line, and every tune without words, is given vowels by the arranger in `lagu.js`, which walks each voice across the vowels phrase by phrase. The arranger also lets the tenor and alto move between two shapes of each chord, so they step up and down instead of holding one note. Indonesian songs form their own category; every other song is placed by name in one of the six other categories in the `KINDS` table of `lagu.js`. The Perang & Mars melodies come from flutetunes.com and John Chambers' ABC collection; their chords are written for this project.
