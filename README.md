# YouTube na pozadí

Jednoduchá statická webová stránka s YouTube přehrávačem pro iPhone a iPad.

## Spuštění

1. Nasaď statickou stránku na GitHub Pages nebo Vercel.
2. Otevři stránku a zadej odkaz na YouTube video.
3. Klikni na **Načíst a přehrát**.
4. Pro lokální test spusť `python3 -m http.server 8000` a otevři `http://localhost:8000`.

## Přehrávání na pozadí

Stránka používá oficiální YouTube IFrame Player API a Media Session API. Na iPhone a iPadu závisí přehrávání na pozadí na nastavení YouTube a iOS. Bez YouTube Premium nemusí přehrávání po přepnutí aplikace nebo zamčení obrazovky fungovat. Tato stránka nemůže omezení YouTube obejít.

## Soubory

- `index.html` — rozhraní stránky
- `style.css` — responzivní vzhled
- `app.js` — načítání videa a ovládání přehrávače
