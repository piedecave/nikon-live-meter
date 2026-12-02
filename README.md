# Nikon Z6 III · Live Meter

Assistente fotografico per Nikon Z6 III, utilizzabile in Safari su iPhone e dal browser su computer. L’app riunisce un esposimetro di supporto, la guida ai profili U1–U3 e **Pratica di luce**, un laboratorio per imparare a gestire l’esposizione attraverso prove e confronti.

[Abrire Live Meter](https://piedecave.github.io/nikon-live-meter/) · [Andare al laboratorio](https://piedecave.github.io/nikon-live-meter/pratica/) · [Aprire le 36 schede in PDF](https://piedecave.github.io/nikon-live-meter/pratica/assets/schede-fotografiche.pdf)

## Pratica di luce

Seleziona **Pratica** dalla navigazione di Live Meter. Il laboratorio è disponibile senza accesso alla fotocamera e senza una Nikon collegata.

| Sezione | Cosa puoi fare |
| --- | --- |
| **Laboratorio** | Modifica ISO, tempo di posa, diaframma e fuoco su una scena di prova. L’EV relativo indica quanto cambia l’esposizione rispetto alle impostazioni iniziali della scena. |
| **Esercizi** | Completa sei prove guidate su movimento, profondità di campo, ritratto, ISO e alte luci. Premi **Cattura prova** per ricevere un riscontro. |
| **Schede** | Cerca per genere o tecnica in 36 schede in italiano. Ogni scheda propone impostazioni di partenza, una prova da fare sul campo e un collegamento alla fonte. Puoi aprire anche il PDF con indice cliccabile. |
| **Confronto** | Affianca le ultime due prove della sessione. Per due scatti simulati, l’app evidenzia quali impostazioni sono cambiate. |

### Primo esercizio

1. Apri **Esercizi → Congela il movimento** e cattura una prima prova alle impostazioni iniziali.
2. Imposta **1/500 s**, **ISO 200** e **f/5,6**, poi premi di nuovo **Cattura prova**.
3. Apri **Confronto**. Rispetto alla prima prova, il tempo è dimezzato e gli ISO sono raddoppiati. L’esposizione relativa rimane a **0 EV**.

Con **Usa fotocamera** puoi aggiungere al confronto un fotogramma reale. Il telefono gestisce l’esposizione dei fotogrammi. I controlli ISO, tempo, diaframma e fuoco operano sulla simulazione.

## Live Meter e guida Nikon

1. In **Live**, seleziona un preset e premi **Avvia fotocamera** per usare la misurazione tonale. Sono disponibili lettura Matrix, centrale e spot.
2. In **Impostazioni**, regola la scena, i limiti ISO e le priorità di scatto. Per calibrare il riferimento EV, inserisci tempo, diaframma e ISO letti sulla Nikon per la stessa scena e premi **Calibra EV**. È disponibile anche la calibrazione guidata su tre scene.
3. In **Guida U1–U3**, consulta ricette di scatto, tecniche e indicazioni per salvare i profili sulla fotocamera.

I valori suggeriti sono punti di partenza da verificare sulla Nikon. La correzione tonale live è sperimentale, perché la fotocamera dell’iPhone regola automaticamente la luminosità del video. **Invia lettura a Scriptable** richiede lo script `Nikon Live Import`.

## Safari, privacy e uso offline

- Per la fotocamera serve una pagina HTTPS o, durante lo sviluppo, `localhost`. Autorizza il video quando Safari lo chiede.
- Per aggiungere l’app alla schermata Home di iPhone, aprila in Safari e seleziona **Condividi → Aggiungi alla schermata Home**.
- Dopo il primo caricamento online e l’attivazione della cache, laboratorio, esercizi, schede e PDF sono consultabili offline. I collegamenti alle fonti esterne richiedono Internet.
- Video e fotogrammi sono elaborati nel browser. La calibrazione EV e i progressi sono salvati per quel browser. Le due prove del confronto vengono conservate solo durante la sessione della pagina.

## Avvio locale

Dalla radice del repository, con Python 3 installato:

```sh
python3 -m http.server 8000
```

Apri [localhost:8000](http://localhost:8000/). Il laboratorio è disponibile in [localhost:8000/pratica/](http://localhost:8000/pratica/). L’app è statica e non richiede una procedura di compilazione. Il sito pubblico è distribuito da GitHub Pages dalla radice del ramo `main`.

| Percorso | Contenuto |
| --- | --- |
| [`index.html`](index.html), [`app.js`](app.js) | Interfaccia e calcolo di Live Meter |
| [`guida.html`](guida.html) | Ricette e profili Nikon |
| [`pratica/`](pratica/) | Laboratorio, esercizi, 36 schede e PDF |
| [`manifest.webmanifest`](manifest.webmanifest), [`sw.js`](sw.js) | Configurazione dell’app web e cache offline |

Le schede rielaborano gli scenari di [Camera Settings](https://camerasettings.com/settings/). La scena del simulatore è un’immagine originale generata per l’app. Per ulteriori dettagli, consulta [LEGGIMI.md](LEGGIMI.md).
