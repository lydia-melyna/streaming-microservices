const express = require('express');
const { Pool } = require('pg');
const app = express();
app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'streamingapp',
  user: process.env.DB_USER || 'admin',
  password: process.env.DB_PASSWORD || 'password123',
});

pool.query(`
  CREATE TABLE IF NOT EXISTS movies (
    id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    genre VARCHAR(100),
    director VARCHAR(150),
    year INTEGER,
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW()
  )
`).then(async () => {
  const count = await pool.query('SELECT COUNT(*) FROM movies');
  if (parseInt(count.rows[0].count) === 0) {
    await pool.query(`
      INSERT INTO movies (title, genre, director, year, description) VALUES
      ('Inception', 'Sci-Fi', 'Christopher Nolan', 2010, 'A thief who steals corporate secrets.'),
      ('The Dark Knight', 'Action', 'Christopher Nolan', 2008, 'Batman faces the Joker.'),
      ('Interstellar', 'Sci-Fi', 'Christopher Nolan', 2014, 'Explorers travel through a wormhole.'),
      ('Pulp Fiction', 'Crime', 'Quentin Tarantino', 1994, 'Lives of mob hitmen interweave.'),
      ('The Matrix', 'Sci-Fi', 'The Wachowskis', 1999, 'A hacker learns the true nature of reality.')
    `);
    console.log('Demo data inserted');
  }
  console.log('Table movies ready');
});

app.get('/', (req, res) => {
  res.json({ message: 'Catalog Service is running', status: 'ok' });
});

app.get('/movies', async (req, res) => {
  const { genre } = req.query;
  let result;
  if (genre) {
    result = await pool.query('SELECT * FROM movies WHERE LOWER(genre) = LOWER($1) ORDER BY id', [genre]);
  } else {
    result = await pool.query('SELECT * FROM movies ORDER BY id');
  }
  res.json(result.rows);
});

app.get('/movies/:id', async (req, res) => {
  const result = await pool.query('SELECT * FROM movies WHERE id = $1', [req.params.id]);
  if (result.rows.length === 0) return res.status(404).json({ error: 'Movie not found' });
  res.json(result.rows[0]);
});

app.post('/movies', async (req, res) => {
  const { title, genre, director, year, description } = req.body;
  if (!title || !genre) return res.status(400).json({ error: 'title and genre are required' });
  const result = await pool.query(
    'INSERT INTO movies (title, genre, director, year, description) VALUES ($1, $2, $3, $4, $5) RETURNING *',
    [title, genre, director, year, description]
  );
  res.status(201).json(result.rows[0]);
});

app.put('/movies/:id', async (req, res) => {
  const { title, genre, director, year, description } = req.body;
  const result = await pool.query(
    'UPDATE movies SET title=COALESCE($1,title), genre=COALESCE($2,genre), director=COALESCE($3,director), year=COALESCE($4,year), description=COALESCE($5,description) WHERE id=$6 RETURNING *',
    [title, genre, director, year, description, req.params.id]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Movie not found' });
  res.json(result.rows[0]);
});

app.delete('/movies/:id', async (req, res) => {
  const result = await pool.query('DELETE FROM movies WHERE id = $1 RETURNING *', [req.params.id]);
  if (result.rows.length === 0) return res.status(404).json({ error: 'Movie not found' });
  res.json({ message: 'Movie deleted' });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Catalog Service running on port ${PORT}`));