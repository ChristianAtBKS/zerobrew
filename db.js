const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = process.env.DATABASE_PATH || path.join(__dirname, 'beers.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Fehler beim Öffnen der SQLite-Datenbank:', err.message);
  } else {
    console.log('Mit SQLite-Datenbank verbunden:', dbPath);
    initializeDatabase();
  }
});

function initializeDatabase() {
  db.serialize(() => {
    // Create beers table
    db.run(`
      CREATE TABLE IF NOT EXISTS beers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        brewery TEXT NOT NULL,
        type TEXT,
        rating INTEGER NOT NULL,
        comment TEXT,
        image TEXT,
        createdAt INTEGER NOT NULL
      )
    `, (err) => {
      if (err) {
        console.error('Fehler beim Erstellen der Tabelle:', err.message);
        return;
      }
      seedDataIfEmpty();
    });
  });
}

function seedDataIfEmpty() {
  db.get('SELECT COUNT(*) as count FROM beers', [], (err, row) => {
    if (err) {
      console.error('Fehler beim Zählen der Einträge:', err.message);
      return;
    }

    if (row.count === 0) {
      console.log('Datenbank ist leer. Fülle Zötler und Spaten als Standarddaten ein...');
      
      const seedBeers = [
        {
          id: 'zoetler_hefeweizen_seed',
          name: 'Hefeweizen Alkoholfrei',
          brewery: 'Zötler Bier',
          type: 'Hefeweizen',
          rating: 5,
          comment: 'Absolut beeindruckend! Dieser Weizen schmeckt so frisch und natürlich, man vergisst fast, dass er alkoholfrei ist. Feine Bananen- und Gewürznoten, cremiger Schaum – ein echter Genuss.',
          image: null,
          createdAt: Date.now() - 3600000
        },
        {
          id: 'spaten_alkoholfrei_seed',
          name: 'Alkoholfrei',
          brewery: 'Spaten',
          type: 'Lager',
          rating: 2,
          comment: 'Leider etwas enttäuschend. Der Geschmack wirkt flach und süßlich, ohne die typische Bitterness eines guten Lagers. Nicht das Schlechteste, aber definitiv nicht mein Favorit.',
          image: null,
          createdAt: Date.now() - 7200000
        }
      ];

      const stmt = db.prepare(`
        INSERT INTO beers (id, name, brewery, type, rating, comment, image, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);

      seedBeers.forEach((beer) => {
        stmt.run([
          beer.id,
          beer.name,
          beer.brewery,
          beer.type,
          beer.rating,
          beer.comment,
          beer.image,
          beer.createdAt
        ]);
      });

      stmt.finalize((err) => {
        if (err) {
          console.error('Fehler beim Befüllen der Standarddaten:', err.message);
        } else {
          console.log('Standarddaten erfolgreich in die SQLite-Datenbank geladen!');
        }
      });
    }
  });
}

module.exports = db;
