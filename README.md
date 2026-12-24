# SEMNAL · CE-5
Implementare independentă (clean-room), neafiliată cu Steven Greer sau CE5 Contact. Licență Apache-2.0.

## Pornire (Node.js 24+, fără dependențe)
    node server.mjs        # http://localhost:8080
Variabile: PORT, HOST (implicit 127.0.0.1), DB, TRUST_PROXY=1 (în spatele unui reverse proxy).

Pentru telefon este obligatoriu HTTPS (locație, busolă, instalare): puneți un reverse proxy (nginx, Caddy) în față.
`public/index.html` merge și singur, offline, fără rețea de membri.

## Moderare
    node admin.mjs             # raportări
    node admin.mjs sterge ID   # șterge un profil

## Date personale (înainte de lansare publică)
Se stochează: pseudonim, hash de token, zonă aproximativă (~11 km), ultima activitate, mesaje, întâlniri, raportări.
Profilurile inactive se șterg după 1 an, mesajele după 90 de zile. Operatorul trebuie să publice o notă de informare GDPR
cu datele sale de contact și să asigure moderarea.

## Versiunea 0.3
ACUM! + notă vocală, identificator de cer, planificator, jurnal orb, triangulație, cameră de veghe, fișă PDF, oră de întoarcere.
Surse externe (opționale): CelesTrak (sateliți), Open-Meteo (nori; verificați condițiile lor de utilizare).
Include satellite.js (MIT, vezi LICENSE-satellite.js). `src/` conține sursele deja înglobate în `public/index.html`.
Sesiunile de grup stochează locația exactă și se șterg după 7 zile: menționați asta în nota GDPR.

## Versiunea 0.4
Antrenor, sectoare de cer, calibrare pe repere, arhivă publică anonimă, schimb prin QR (fără internet), analiză de clip, avioane.
- Avioane: date adsb.lol, licență ODbL (păstrați atribuirea). API-ul lor se poate schimba; variabila ADSB schimbă sursa.
- Arhiva nu păstrează autorul, locul sau textul; nu permite retragere individuală. Menționați în nota GDPR.
- Include jsQR (Apache-2.0) și qrcode-generator (MIT), vezi fișierele LICENSE-*.

## Versiunea 0.5
Mod „Seara mea” (restul filelor în „Avansat”), un singur cartonaș de răspuns, verificare înainte de plecare, marcare la strigăt sau din căști.

## Versiunea 0.6 (revizie de securitate și corectitudine)
Înainte de lansare: HTTPS obligatoriu prin reverse proxy (cu TRUST_PROXY=1 doar în spatele lui), copii de siguranță ale bazei de date,
notă GDPR (include: raportările se păstrează 180 de zile și pot conține pseudonimul reclamat), moderator desemnat.
Limite cunoscute: 18+ este doar declarat; mesajele nu sunt criptate capăt la capăt; datele din telefon (jurnal, token) nu sunt criptate;
limitele de cereri sunt în memorie și se resetează la repornire.

## Versiunea 0.7
- Mesaje criptate capăt la capăt (ECDH P-256 + AES-GCM) cu cod de siguranță. Pe alt dispozitiv sau după ștergerea datelor, mesajele vechi nu mai pot fi citite.
- Serverul fiind cel care distribuie codul aplicației și cheile publice, comparați codul de siguranță în persoană.
- Parolă opțională pentru datele din telefon (PBKDF2 + AES-GCM). Parola uitată = date pierdute.
- Moderare: `node admin.mjs`. Confidențialitate: `/confidentialitate` (variabile OPERATOR și CONTACT).
- Instalare: `deploy/` (Caddy cu HTTPS, systemd, copie de siguranță).
- Dezvoltare: sursele sunt în `src/`; `npm run build`, `npm test`, `npm run test:browser`.

## Limbi

Interfața, ghidajul vocal, fișa de sesiune și pagina de confidențialitate: română, engleză, franceză, italiană, spaniolă, portugheză, germană, maghiară. Limba se alege din antet sau cu `?lang=hu`.

Dicționarul este în `src/i18n/*.txt`: un rând pe text, `ro|en|fr|it|es|pt|de|hu`; `{}` = parte variabilă (tradusă dacă e cunoscută), `{u}` = text al utilizatorului (netradus). După modificări: `node build.mjs`.
