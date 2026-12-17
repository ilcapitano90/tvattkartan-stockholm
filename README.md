# Tvättkartan Stockholm

Mobilanpassad webbapp över OKQ8:s abonnemangstvättar i Stockholms län. Stationsdata kontrollerades den 17 december 2026.

## Starta eller publicera

Packa upp filerna. För lokal provkörning, kör `python3 -m http.server 8000` i katalogen med `index.html`. Öppna sedan `http://localhost:8000` på samma dator.

För kostnadsfri publicering via GitHub Pages:

1. Skapa ett GitHub-repo som får vara publikt. GitHub Pages på GitHub Free kräver ett publikt repo. Ladda endast upp den här appens filer.
2. Lägg webbprojektets filer i rotkatalogen på grenen `main`. Behåll de relativa sökvägarna och inkludera `.nojekyll`.
3. Öppna **Settings → Pages**, välj **Deploy from a branch**, `main` och `/(root)`.
4. Öppna HTTPS-adressen som GitHub visar. Aktivera **Enforce HTTPS** om alternativet visas.

Alternativt kan filerna läggas på en annan statisk HTTPS-värd. Ingen byggprocess, serverkod, API-nyckel eller egen inloggning behövs. Ett publikt GitHub Pages-projekt är synligt för andra.

Källa [GitHub Docs](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Lägg till på iPhones hemskärm

Öppna webbappens HTTPS-adress i Safari. Tryck på **Dela → Lägg till på hemskärmen**. Slå på **Öppna som webbapp** och tryck på **Lägg till**. Ge platsåtkomst när du själv trycker på **Visa min position** eller **Närmast**. Efter en första lyckad inläsning kan appen visa sparade stationer offline. Gatukartan och Waze behöver nätåtkomst.

Källa [Apple Support](https://support.apple.com/sv-se/guide/iphone/iphea86e5236/ios).

## Kontroll av stationer

- OKQ8:s rikstäckande filter visade 223 Auto, 214 Tvätta med app och 51 Snabbtvätt. Sökningen omfattade hela filtrerade listorna. Koordinaterna kontrollerades för ett område runt länet, med marginal utanför länsgränsen. Stationsort, adress och kartläge jämfördes med länets 26 kommuner, inklusive Salem och Vaxholm där ingen kvalificerad station hittades. Ingen officiell gränspolygon användes för en separat maskinell kontroll.
- Automattvätt kräver träff i både Automattvätt och Tvätta med app. OKQ8:s kundservice hänvisar automattvättskunder till stationerna i appen. Abonnemangets funktion kontrollerades via offentliga OKQ8-källor. En betald provtvätt eller inloggad kontroll i OKQ8-appen utfördes inte.
- Snabbtvätt kräver träff i Snabbtvätt och att stationen omfattas av villkoren. Inget av OKQ8:s publicerade undantag ligger i länet.
- Resultat: 49 unika stationer i 24 kommuner. 47 har automattvätt och 13 har snabbtvätt. Elva har båda. Bandhagen Bärbogränd kunde inte bekräftas för abonnemanget och finns dokumenterad i datakällan utan kartnål.
- Koordinaterna kommer från OKQ8:s vägbeskrivningslänkar. Adress och tjänster jämfördes med de individuella OKQ8-sidorna där de var åtkomliga. Kartnålarna kan ligga vid stationens adresspunkt en bit från tvättporten. Norsborgs officiella adress saknar gatunummer. För snabbtvätten på Huddingevägen 367 kompletterades postnumret från Rekondguiden.
- OKQ8:s vanliga stationsöppettider visas separat. Tider i Biluthyrning har inte använts för bilens tvätt. När den enda listade tvätten har en uttrycklig dygnet runt-märkning används den för status. På stationer med flera abonnemangstvättar och ingen annan listad tvätt visar alla-filtret öppet om minst en anges vara öppen dygnet runt. För respektive tvätttyp visas okänt tills tiderna kan knytas till rätt typ.
- Inga datumstyrda avvikelser för själva tvätten kunde verifieras. Verifierade helgtider för själva stationen visas för sig. De publicerade jul- och nyårsdagarna har kopplats till närmast kommande helgperiod. Appen hämtar inte tillfälliga driftstopp.

### Källor

- [OKQ8:s stationsregister](https://www.okq8.se/hitta-station/)
- [OKQ8:s tvättabonnemang och undantag](https://www.okq8.se/tvatta-bilen/tvattabonnemang/)
- [Kundservice för automattvätt](https://kundservice.privat.okq8.se/biltvatt/Abonnemang-_automattv%C3%A4tt)
- [Villkor för automattvätt](https://www.okq8.se/om-okq8/legalt/villkor-automattvattsabonnemang/)
- [Länsstyrelsens kommunlista och karta](https://www.lansstyrelsen.se/stockholm/om-oss/om-lanet/kommuner-i-stockholms-lan.html)
- [Wazes djuplänkar](https://developers.google.com/waze/deeplinks)
- [OpenStreetMaps kartvillkor](https://operations.osmfoundation.org/policies/tiles/)
- [Leaflet](https://leafletjs.com/download)
- Individuella stationslänkar och verifieringsdatum finns i `stationsdata.js`.

## Uppdatera stationsinformationen

Ändra bara uppgifterna i `stationsdata.js` för normala datauppdateringar. Behåll stationens `id` och uppdatera `verifiedAt`. Sätt `washes.automat` eller `washes.snabb` först när abonnemangstypen är bekräftad för stationen. Saknade tider anges med `null`. Varje `week` har sju dagar i ordningen måndag–söndag. Varje dag innehåller noll eller fler intervall, exempelvis `[["06:00","22:00"]]`. En tom lista betyder stängt. För dygnet runt används `[["00:00","24:00"]]`. Lägg verifierade datumundantag under rätt tvätttyps `exceptions`, exempelvis `"2027-12-24": {"name":"Julafton","intervals":[["08:00","14:00"]]}`. Butikens undantag ligger separat under `stationExceptions`. Aktivera endast `atLeastOneRoundTheClock` om en abonnemangsberättigad tvätt uttryckligen omfattas av dygnet runt-märkningen. Uppdatera `checked` när hela underlaget kontrollerats på nytt och byt versionssuffix i `sw.js` vid publicering.

## Testat och återstående

- Automatiserade datatester och logiktester kördes för stationer och dubbletter, sökning, typer, öppetfilter, Waze-parametrar, avstånd, svensk sommar- och vintertid, öppningsgränser, nattpass och datumundantag.
- Simulerade gränssnittstester kördes för reservkartans nålar och zoom, stationskort, kart- och listväxling, sökfält, filtrering, urklippsanrop med bekräftelse och platsflöde med testkoordinat. Testytan använde 402 CSS-pixlars bredd. CSS innehåller säkra ytor för Dynamic Island och iPhones nederkant.
- Webbläsarrendering i Safari, OpenStreetMaps kartbilder på publicerad adress, verklig platsbehörighet, ett faktiskt urklipp, öppning i installerad Waze-app och installation på fysisk iPhone har ännu inte provats. 
 
Appen skickar inga GPS-koordinater för din position och sparar den endast i arbetsminnet. Kartleverantören får de vanliga tile-förfrågningarna för området som visas. Vid Waze-navigering överförs stationens koordinater. Det finns ingen analyskod. Webbappens offlinecache förhämtar inga kartbilder.
