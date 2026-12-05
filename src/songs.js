// Truck Wala FM — the playlist.
//
// `favourites` below are hand-picked 90s Bollywood songs; they play first.
// After them come the songs in songs.generated.json: famous 1990–2005 film
// songs collected from official label channels by `npm run playlist` (see
// scripts/build-playlist.mjs). Edit the favourites by hand; regenerate the
// rest with the script rather than editing the JSON.
//
// Each favourite's `videoId` is the official upload of that song from the
// label or producer's YouTube channel (named in the comment next to it). All
// were checked to exist, match the song and allow embedding.
//
// To swap a song, paste a different YouTube video ID: the 11 characters after
// "watch?v=" in the video's URL.
//
//   https://www.youtube.com/watch?v=XXXXXXXXXXX   →   videoId: 'XXXXXXXXXXX'
//
// Pasting the full link (youtube.com/watch?v=…, youtu.be/…, /shorts/…) works
// too; the app pulls the ID out of it.
//
// Songs with an empty or unreadable `videoId` still show in the list, marked
// "ID chahiye", but are skipped by play / previous / next. Pick videos whose
// owner allows embedding; the player will say so if a video is blocked.
//
// Only `title` and `videoId` are required; `film`, `year` and `singer` are
// shown when present.

import generated from './songs.generated.json'

const favourites = [
  {
    title: 'Tu Cheez Badi Hai Mast Mast',
    film: 'Mohra',
    year: 1994,
    singer: 'Udit Narayan, Kavita Krishnamurthy',
    videoId: 'bH_8yww6BAI', // Ishtar Music
  },
  {
    title: 'Tip Tip Barsa Paani',
    film: 'Mohra',
    year: 1994,
    singer: 'Udit Narayan, Alka Yagnik',
    videoId: 'BtlnpBb4O8E', // Ishtar Music (lyrical video)
  },
  {
    title: 'Pardesi Pardesi',
    film: 'Raja Hindustani',
    year: 1996,
    singer: 'Udit Narayan, Alka Yagnik, Sapna Awasthi',
    videoId: 'QKfGl39ZJWI', // Tips Official
  },
  {
    title: 'Chura Ke Dil Mera',
    film: 'Main Khiladi Tu Anari',
    year: 1994,
    singer: 'Kumar Sanu, Alka Yagnik',
    videoId: 'Yqj1_V90KJo', // Ishtar Music
  },
  {
    title: 'Tujhe Dekha Toh',
    film: 'Dilwale Dulhania Le Jayenge',
    year: 1995,
    singer: 'Lata Mangeshkar, Kumar Sanu',
    videoId: 'cNV5hLSa9H8', // YRF
  },
  {
    title: 'Ladki Badi Anjani Hai',
    film: 'Kuch Kuch Hota Hai',
    year: 1998,
    singer: 'Kumar Sanu, Alka Yagnik',
    videoId: 'WlWlGlvN4L4', // Sony Music India
  },
  {
    title: 'Chaiyya Chaiyya',
    film: 'Dil Se..',
    year: 1998,
    singer: 'Sukhwinder Singh, Sapna Awasthi',
    videoId: '9yGukg6SSZ4', // Ishtar Music (lyrical video)
  },
  {
    title: 'Mera Dil Bhi Kitna Pagal Hai',
    film: 'Saajan',
    year: 1991,
    singer: 'Kumar Sanu, Alka Yagnik',
    videoId: 'RVQsBlI35vw', // Ishtar Music (lyrical video)
  },
  {
    title: 'Dheere Dheere Se Meri Zindagi Mein Aana',
    film: 'Aashiqui',
    year: 1990,
    singer: 'Kumar Sanu, Anuradha Paudwal',
    videoId: 'KeyfUuXPOcY', // T-Series
  },
  {
    title: 'Ankhiyon Se Goli Maare',
    film: 'Dulhe Raja',
    year: 1998,
    singer: 'Sonu Nigam, Jaspinder Narula',
    videoId: 'rY_0SOlmrdY', // T-Series
  },
  {
    title: 'Ek Ladki Ko Dekha',
    film: '1942: A Love Story',
    year: 1994,
    singer: 'Kumar Sanu',
    videoId: 'fTauOK8J-U8', // Vidhu Vinod Chopra Films (the film's producer)
  },
  {
    title: 'Sochenge Tumhe Pyar',
    film: 'Deewana',
    year: 1992,
    singer: 'Kumar Sanu',
    videoId: 'lFdSi01tpYM', // Ishtar Music (lyrical video)
  },
]

const picked = new Set(favourites.map((song) => song.videoId))

export const songs = [
  ...favourites,
  ...generated.filter((song) => !picked.has(song.videoId)),
]
