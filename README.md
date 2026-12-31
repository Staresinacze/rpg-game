# Můj přehrávač na pozadí

Responzivní statická webová stránka pro přehrávání vlastních MP3, MP4 a přímých audio/video streamů. Funguje v prohlížeči na Androidu, počítači i iPhonu a nepoužívá YouTube.

## Spuštění

1. Nasaď statickou stránku na GitHub Pages nebo Vercel.
2. Otevři stránku a v úvodním menu vyber **Vlastní soubor** nebo **Přímý odkaz**.
3. Vyber soubor z zařízení, nebo zadej přímý odkaz na mediální soubor a spusť přehrávání.
4. Pro lokální test spusť `python3 -m http.server 8000` a otevři `http://localhost:8000`.

Přímý odkaz musí ukazovat přímo na mediální soubor, ne na webovou stránku.

## Přehrávání na pozadí

Stránka používá natívní HTML5 audio/video přehrávač a Media Session API. Pro nejspolehlivější přehrávání na pozadí na iPhone a iPadu použij audio soubory. U videí může iOS přehrávání po přepnutí aplikace nebo zamčení obrazovky zastavit.

## Soubory

- `index.html` — úvodní menu a rozhraní stránky
- `style.css` — responzivní vzhled pro mobily, tablety a počítače
- `app.js` — navigace v menu, otevírání médií a ovládání přehrávače
