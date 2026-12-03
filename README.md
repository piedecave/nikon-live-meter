# Nikon Z6 III · Live Meter

Assistente fotografico per Nikon Z6 III, utilizzabile in Safari su iPhone e dal browser su computer. L’app riunisce un esposimetro di supporto, la guida ai profili U1–U3 e **Pratica di luce**, un laboratorio per imparare a gestire l’esposizione attraverso prove e confronti.

[Abrire Live Meter](https://piedecave.github.io/nikon-live-meter/) · [Andare al laboratorio](https://piedecave.github.io/nikon-live-meter/pratica/) · [Aprire le 36 schede in PDF](https://piedecave.github.io/nikon-live-meter/pratica/assets/schede-fotografiche.pdf)

## Live Meter

1. Scegli un **Preset** e una **Scena per la stima EV**. In alto trovi subito tempo, diaframma e ISO suggeriti. Usa **Copia valori** per portarli negli appunti.
2. Usa lo stesso pulsante per **Avvia fotocamera** e **Ferma fotocamera**. Per una misura puntuale, scegli **Spot al tocco** in **Zona di misura**, poi tocca il punto nell’anteprima. Con il video attivo puoi usare **Blocca lettura** per tenere fermi EV, tempo, diaframma e ISO.
3. Apri **Parametri di scatto** per cambiare diaframma, limiti ISO, tempo minimo o compensazione. La compensazione parte da **0 EV**.
4. Apri **Istogramma e dettaglio EV** per consultare i dati della lettura, le esposizioni equivalenti e il comando **Invia lettura a Scriptable**. Quest’ultimo richiede lo script `Nikon Live Import`.

I valori suggeriti sono punti di partenza da verificare sulla Nikon. La correzione tonale live è sperimentale, perché l’iPhone regola automaticamente la luminosità del video.

### Calibrazione

Avvia la fotocamera in **Live** ed entra in **Calibrazione**. La fotocamera resta attiva mentre passi da una schermata all’altra.

1. Inquadra la stessa scena con iPhone e Nikon. Sulla Nikon usa la modalità **M** con **ISO Auto disattivato**.
2. Nel menu **Riferimento da salvare**, scegli **Lettura singola** oppure una scena guidata tra luminosa, intermedia e poco illuminata.
3. Inserisci tempo, diaframma e ISO di uno scatto correttamente esposto, poi premi **Salva riferimento**. Con le scene guidate il selettore passa alla prossima scena mancante.

Le calibrazioni già salvate restano disponibili nello stesso browser. Ogni riferimento è associato a sorgente video, zoom e zona di misura.

### Guida Nikon

Apri **Guida Nikon** per ricette, tecniche, calcolo da una lettura Nikon e profili U1–U3. Per la stima EV da scena e le esposizioni equivalenti, usa **Live**.

## Pratica di luce

Seleziona **Pratica** dalla navigazione di Live Meter. Il laboratorio è disponibile senza accesso alla fotocamera e senza una Nikon collegata.

| Sezione | Cosa puoi fare |
| --- | --- |
| **Laboratorio** | Modifica ISO, tempo di posa, diaframma e fuoco su una scena di prova. L’EV relativo indica quanto cambia l’esposizione rispetto alle impostazioni iniziali della scena. |
| **Esercizio** | Scegli una delle sei prove guidate nel Laboratorio. Leggi la consegna sotto il selettore e premi **Cattura prova** per ricevere un riscontro. Seleziona **Prova libera** per esercitarti senza consegna. |
| **Schede** | Cerca per genere o tecnica in 37 schede in italiano, inclusa [Luminarie](https://piedecave.github.io/nikon-live-meter/pratica/?scheda=luminarie#schede). Il PDF con indice cliccabile raccoglie le 36 schede originali. |
| **Confronto** | Affianca le ultime due prove della sessione. Per due scatti simulati, l’app evidenzia quali impostazioni sono cambiate. |

### Primo esercizio

1. In **Laboratorio**, apri il selettore **Esercizio**, scegli **Congela il movimento** e cattura una prima prova alle impostazioni iniziali.
2. Imposta **1/500 s**, **ISO 200** e **f/5,6**, poi premi di nuovo **Cattura prova**.
3. Apri **Confronto**. Rispetto alla prima prova, il tempo è dimezzato e gli ISO sono raddoppiati. L’esposizione relativa rimane a **0 EV**.

Con **Usa fotocamera** puoi aggiungere al confronto un fotogramma reale. Il telefono gestisce l’esposizione dei fotogrammi. I controlli ISO, tempo, diaframma e fuoco operano sulla simulazione.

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
| [`pratica/`](pratica/) | Laboratorio, esercizi, schede e PDF |
| [`manifest.webmanifest`](manifest.webmanifest), [`sw.js`](sw.js) | Configurazione dell’app web e cache offline |

Le schede rielaborano gli scenari di [Camera Settings](https://camerasettings.com/settings/). La scena del simulatore è un’immagine originale generata per l’app. Per ulteriori dettagli, consulta [LEGGIMI.md](LEGGIMI.md).
