// Guida dell'app di cantiere 0.5.0 (30/12/2026): filmato (si vede con la rete) e guida illustrata (resta sul telefono).
// Gli stessi testi fanno il manuale in PDF. `film` lo scrive il montaggio: durata, peso e inizio dei capitoli.
'use strict';
window.GUIDA = {
  capitoli: [
    { id: 'aprire', titolo: 'Aprire il cantiere', img: 'casa',
      passi: ['Tocca il link che ti ha mandato l\'ufficio. Non c\'è niente da installare e non servono password.', 'La prima volta aspetta qualche secondo: il cantiere si copia sul telefono.', 'Quando in alto leggi «va anche senza rete», puoi lavorare anche dove il telefono non prende.'],
      note: ['Per ritrovarlo subito: su iPhone e iPad tocca Condividi e poi «Aggiungi alla schermata Home»; su Android apri il menu del browser e scegli «Aggiungi a schermata Home» o «Installa». Fallo dopo aver aperto il link, e la prima volta apri l\'icona con la rete.', 'Il link contiene la chiave del cantiere: non girarlo a chi non lavora con te.', 'Se l\'ufficio prepara una versione nuova, compare «C\'è un aggiornamento»: toccalo. I tuoi rilievi restano.'] },
    { id: 'misura', titolo: 'Misurare quello che è fatto', img: 'misura',
      passi: ['Tocca Misura, poi l\'elemento sul modello. Se non lo vedi, usa «Cerca nell\'elenco».', 'Scegli quanto è fatto in totale a oggi: 25, 50, 75, 100 % o un altro valore. La quantità la sa già il modello.', 'Controlla la data, aggiungi una foto se serve, e tocca «Salva la misura».'],
      note: ['La percentuale è il totale a oggi, non quello che hai fatto in giornata. Se ieri era il 50 % e oggi hai finito, segna 100 %.', 'I colori: bianco da fare, arancio in parte, verde fatto, azzurro a corpo, grigio senza una misura propria.', 'Per molti elementi uguali: nell\'elenco cerca o filtra, poi tocca «Misura insieme».', 'La voce a corpo ha una percentuale sola: vale per tutta la voce, non per il singolo elemento.'] },
    { id: 'segnala', titolo: 'Segnalare un problema', img: 'segnala',
      passi: ['Tocca Segnala e poi l\'elemento. Se il problema non riguarda un elemento, tocca «Senza elemento».', 'Scegli: nota, difetto o non conformità.', 'Scrivi due parole o fai una foto. Per difetti e non conformità indica entro quando e a carico di chi.', 'Tocca «Salva la segnalazione».'],
      note: ['«Da chiudere» elenca i difetti ancora aperti. Quando uno è sistemato tocca «È stata riparata» e fai la foto: resta aperto finché in ufficio non lo verificano.', 'Le foto si riducono da sole e perdono la posizione GPS.'] },
    { id: 'controlla', titolo: 'Controllare con la lista', img: 'lista',
      passi: ['Tocca Controlla e poi l\'elemento: compaiono le liste adatte.', 'Rispondi punto per punto: Sì, No o Non serve. Dove si misura, scrivi il valore: se è fuori limite il No si segna da solo.', 'Se rispondi No, scrivi che cosa non va o fai una foto. Poi tocca «Salva la lista».'],
      note: ['Puoi interrompere e riprendere: le risposte restano.', 'Il pulsante Controlla c\'è solo se l\'ufficio ha messo delle liste nel cantiere.'] },
    { id: 'sicurezza', titolo: 'Fare l\'ispezione di sicurezza', img: 'sicurezza', nofilm: true,
      passi: ['Tocca Sicurezza e poi «Fai l\'ispezione». Trovi solo i punti che servono ai lavori in corso.', 'Rispondi Sì, No o Non serve. Se in cantiere si fa altro, in fondo aggiungi i suoi punti.', 'Con un No scrivi che cosa non va, fai una foto e indica chi lo risolve ed entro quando.', 'Tocca «Salva l\'ispezione» e poi «Manda in ufficio».'],
      note: ['Se c\'è pericolo immediato, prima fai allontanare le persone e avvisa il coordinatore. L\'app non avvisa nessuno da sola.', 'Per un pericolo visto fuori dall\'ispezione usa «Segnala un problema».', 'In «Assegnati a me» trovi i problemi col tuo nome. Quando ne hai sistemato uno tocca «È stato risolto» e fai la foto: lo chiude il coordinatore, dopo averlo visto.', 'Puoi interrompere e riprendere: le risposte restano.'] },
    { id: 'giornale', titolo: 'Scrivere il giornale', img: 'giornale',
      passi: ['Tocca Giornale: il giorno è già quello di oggi.', 'Segna il meteo, quanti operai c\'erano per ogni impresa e i mezzi.', 'Scrivi che cosa si è fatto, una lavorazione per riga, e i materiali arrivati con il numero della bolla.', 'Tocca «Salva la giornata».'],
      note: ['Quello che scrivi si conserva da solo, anche se chiudi l\'app a metà.', 'Per correggere una giornata, riapri il giornale su quel giorno e salva di nuovo.', 'Negli altri fatti non scrivere nomi di infortunati né dati sulla salute.'] },
    { id: 'modello', titolo: 'Guardare modello e tavole', img: 'modello',
      passi: ['Tocca «Modello e tavole». Un dito gira, due dita ingrandiscono e spostano.', 'I tasti sul modello: inquadra tutto, piani e discipline, taglia, cammina dentro, misura una distanza.', 'Cerca trova un elemento per nome. Toccandolo si leggono i suoi dati, e da lì puoi misurarlo o segnalarlo.', 'Tavole apre i disegni in PDF: si ingrandiscono con due dita o con il tasto +.'],
      note: ['La distanza presa sul modello è quella di progetto: sul posto comanda il metro.'] },
    { id: 'manda', titolo: 'Mandare i rilievi in ufficio', img: 'manda',
      passi: ['Quando torna la rete, nella prima schermata tocca «Manda in ufficio».', 'Tocca «Scegli come mandarlo» e scegli e-mail o messaggio. Parte un solo file con tutto dentro.', 'Quando l\'hai spedito, tocca «Sì, mandato».'],
      note: ['Se al posto di «Scegli come mandarlo» trovi «Salva il file», il file va fra i download: allegalo tu a un\'e-mail.', 'Il file è cifrato: si apre solo con PVM, in ufficio.', 'Quello che mandi è una proposta: in contabilità entra quando il direttore dei lavori lo conferma.', 'Se hai sbagliato, tocca Rivedi e togli il rilievo prima di mandarlo.'] },
  ],
  film: {"alto": {"file": "film_telefono.mp4", "durata": 338, "mb": 13.3, "capitoli": [0.0, 52.1, 129.8, 171.3, 207.1, 241.3, 301.0]}, "largo": {"file": "film.mp4", "durata": 340, "mb": 9.0, "capitoli": [0.0, 52.1, 126.0, 167.5, 203.3, 237.7, 295.0]}},
};
