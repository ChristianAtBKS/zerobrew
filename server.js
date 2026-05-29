const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS so the local frontend can speak to the backend
app.use(cors());

// Increase JSON limits for base64 images
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Serve static frontend files
app.use((req, res, next) => {
  // Disable caching for static assets to ensure latest version is served
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});
app.use(express.static(path.join(__dirname), { maxAge: 0 }));

/* ────────────────────────────────────────────────────
   API ENDPOINTS
   ──────────────────────────────────────────────────── */

// GET all beers
app.get('/api/beers', (req, res) => {
  const query = 'SELECT * FROM beers ORDER BY rating DESC, createdAt DESC';
  db.all(query, [], (err, rows) => {
    if (err) {
      console.error(err.message);
      return res.status(500).json({ error: 'Datenbankfehler beim Abrufen der Biere' });
    }
    res.json(rows);
  });
});

// POST a new beer
app.post('/api/beers', (req, res) => {
  const { id, name, brewery, type, rating, comment, image } = req.body;

  if (!name || !brewery || !rating) {
    return res.status(400).json({ error: 'Name, Brauerei und Bewertung sind Pflichtfelder' });
  }

  const query = `
    INSERT INTO beers (id, name, brewery, type, rating, comment, image, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `;
  const createdAt = Date.now();

  db.run(query, [id, name, brewery, type, rating, comment, image, createdAt], function (err) {
    if (err) {
      console.error(err.message);
      return res.status(500).json({ error: 'Fehler beim Speichern des Bieres' });
    }
    res.status(201).json({ id, name, brewery, type, rating, comment, image, createdAt });
  });
});

// PUT (update) an existing beer
app.put('/api/beers/:id', (req, res) => {
  const { id } = req.params;
  const { name, brewery, type, rating, comment, image } = req.body;

  if (!name || !brewery || !rating) {
    return res.status(400).json({ error: 'Name, Brauerei und Bewertung sind Pflichtfelder' });
  }

  // First fetch the existing beer to check if it exists and keep image if not provided
  db.get('SELECT * FROM beers WHERE id = ?', [id], (err, row) => {
    if (err) {
      console.error(err.message);
      return res.status(500).json({ error: 'Datenbankfehler beim Abrufen des Bieres' });
    }

    if (!row) {
      return res.status(404).json({ error: 'Bier nicht gefunden' });
    }

    const finalImage = image !== undefined ? image : row.image;

    const query = `
      UPDATE beers
      SET name = ?, brewery = ?, type = ?, rating = ?, comment = ?, image = ?
      WHERE id = ?
    `;

    db.run(query, [name, brewery, type, rating, comment, finalImage, id], function (err) {
      if (err) {
        console.error(err.message);
        return res.status(500).json({ error: 'Fehler beim Aktualisieren des Bieres' });
      }
      res.json({ id, name, brewery, type, rating, comment, image: finalImage });
    });
  });
});

// DELETE a beer
app.delete('/api/beers/:id', (req, res) => {
  const { id } = req.params;

  db.run('DELETE FROM beers WHERE id = ?', [id], function (err) {
    if (err) {
      console.error(err.message);
      return res.status(500).json({ error: 'Fehler beim Löschen des Bieres' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Bier nicht gefunden' });
    }
    res.json({ success: true, message: `Bier mit ID ${id} erfolgreich gelöscht` });
  });
});

// Fallback: serve index.html for all other routing requests
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`========================================`);
  console.log(` ZeroBrew Server läuft auf Port ${PORT}`);
  console.log(` Öffne http://localhost:${PORT} in deinem Browser`);
  console.log(`========================================`);
});
