# Můj přehrávač

Responzivní statická webová stránka pro vlastní MP3, MP4, přímé streamy a YouTube playlisty. Funguje v prohlížeči na Androidu, počítači i iPhonu.

## Spuštění

1. Nasaď statickou stránku na GitHub Pages nebo Vercel.
2. Otevři stránku a v úvodním menu vyber **Vlastní soubor**, **Přímý odkaz** nebo **YouTube playlist**.
3. U vlastních médií vyber soubor nebo zadej přímý odkaz. U YouTube playlistu vlož odkazy na videa jeden na řádek.
4. Pro lokální test spusť `python3 -m http.server 8000` a otevři `http://localhost:8000`.

Přímý odkaz musí ukazovat přímo na mediální soubor, ne na webovou stránku.

## YouTube playlist

YouTube playlist používá oficiální YouTube IFrame API. Odkazy se načtou do seznamu a přehrají se v embedded YouTube přehrávači. Nepřímé streamy se z YouTube neextrahují. Na iPhone bez YouTube Premium nemusí přehrávání na pozadí fungovat.

## Přehrávání na pozadí

Vlastní média používají natívní HTML5 audio/video přehrávač a Media Session API. Pro nejspolehlivější přehrávání na pozadí na iPhone a iPadu použij audio soubory. U videí a YouTube playlistů může iOS přehrávání po přepnutí aplikace nebo zamčení obrazovky zastavit.

## Soubory

- `index.html` — úvodní menu a rozhraní stránky
- `style.css` — responzivní vzhled pro mobily, tablety a počítače
- `app.js` — navigace v menu, vlastní média a YouTube playlist
