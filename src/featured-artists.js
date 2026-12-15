// Verified against the iTunes artist lookup endpoint. Built-in quizzes use IDs
// because the search endpoint can return HTTP 403 to mobile browsers.
export const FEATURED_ARTISTS = [
  {
    "id": 159260351,
    "name": "Taylor Swift",
    "genre": "Pop"
  },
  {
    "id": 479756766,
    "name": "The Weeknd",
    "genre": "R&B/Soul"
  },
  {
    "id": 5468295,
    "name": "Daft Punk",
    "genre": "Dance"
  },
  {
    "id": 1065981054,
    "name": "Billie Eilish",
    "genre": "Alternative"
  },
  {
    "id": 271256,
    "name": "Drake",
    "genre": "Hip-Hop/Rap"
  },
  {
    "id": 62820413,
    "name": "Arctic Monkeys",
    "genre": "Alternative"
  },
  {
    "id": 262836961,
    "name": "Adele",
    "genre": "Pop"
  },
  {
    "id": 278873078,
    "name": "Bruno Mars",
    "genre": "Pop"
  },
  {
    "id": 1031397873,
    "name": "Dua Lipa",
    "genre": "Pop"
  },
  {
    "id": 290242959,
    "name": "Tame Impala",
    "genre": "Alternative"
  },
  {
    "id": 560289,
    "name": "The Strokes",
    "genre": "Alternative"
  },
  {
    "id": 368183298,
    "name": "Kendrick Lamar",
    "genre": "Hip-Hop/Rap"
  },
  {
    "id": 605800394,
    "name": "SZA",
    "genre": "R&B/Soul"
  },
  {
    "id": 3296287,
    "name": "Queen",
    "genre": "Rock"
  },
  {
    "id": 158038,
    "name": "Fleetwood Mac",
    "genre": "Rock"
  },
  {
    "id": 551695,
    "name": "David Bowie",
    "genre": "Rock"
  },
  {
    "id": 201955086,
    "name": "Calvin Harris",
    "genre": "Dance"
  },
  {
    "id": 298496035,
    "name": "Avicii",
    "genre": "Dance"
  },
  {
    "id": 372976,
    "name": "ABBA",
    "genre": "Pop"
  },
  {
    "id": 217005,
    "name": "Britney Spears",
    "genre": "Pop"
  },
  {
    "id": 217039,
    "name": "Backstreet Boys",
    "genre": "Pop"
  },
  {
    "id": 657515,
    "name": "Radiohead",
    "genre": "Alternative"
  }
];

export function featuredArtist(name) { return FEATURED_ARTISTS.find(a => a.name.toLowerCase() === name.toLowerCase()); }
