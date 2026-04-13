const express = require('express');
const axios = require('axios');
const app = express();
app.use(express.json());

// Base de données en mémoire
const watchlists = {};
// Structure : { userId: [ { movieId, title, addedAt, watched } ] }

// URL du catalog-service (surchargée par variable d'env dans Kubernetes)
const CATALOG_SERVICE_URL = process.env.CATALOG_SERVICE_URL || 'http://localhost:3001';

// GET / - Health check
app.get('/', (req, res) => {
  res.json({ message: 'Watchlist Service is running', status: 'ok' });
});

// GET /watchlist/:userId - Voir la watchlist d'un utilisateur
app.get('/watchlist/:userId', (req, res) => {
  const { userId } = req.params;
  const list = watchlists[userId] || [];
  res.json({ userId, movies: list, total: list.length });
});

// POST /watchlist/:userId - Ajouter un film à la watchlist
app.post('/watchlist/:userId', async (req, res) => {
  const { userId } = req.params;
  const { movieId } = req.body;

  if (!movieId) {
    return res.status(400).json({ error: 'movieId is required' });
  }

  try {
    // Appel inter-service : vérifier que le film existe dans le catalog
    const response = await axios.get(`${CATALOG_SERVICE_URL}/movies/${movieId}`);
    const movie = response.data;

    // Initialiser la watchlist si elle n'existe pas
    if (!watchlists[userId]) {
      watchlists[userId] = [];
    }

    // Vérifier si le film est déjà dans la watchlist
    const alreadyAdded = watchlists[userId].find(m => m.movieId === movieId);
    if (alreadyAdded) {
      return res.status(409).json({ error: 'Movie already in watchlist' });
    }

    // Ajouter le film
    const entry = {
      movieId,
      title: movie.title,
      genre: movie.genre,
      director: movie.director,
      year: movie.year,
      watched: false,
      addedAt: new Date()
    };
    watchlists[userId].push(entry);

    res.status(201).json({
      message: `"${movie.title}" added to watchlist`,
      entry
    });
  } catch (error) {
    res.status(404).json({ error: 'Movie not found in catalog' });
  }
});

// PUT /watchlist/:userId/:movieId - Marquer un film comme vu
app.put('/watchlist/:userId/:movieId', (req, res) => {
  const { userId, movieId } = req.params;
  const list = watchlists[userId];

  if (!list) return res.status(404).json({ error: 'Watchlist not found' });

  const movie = list.find(m => m.movieId === parseInt(movieId));
  if (!movie) return res.status(404).json({ error: 'Movie not in watchlist' });

  movie.watched = true;
  movie.watchedAt = new Date();
  res.json({ message: `"${movie.title}" marked as watched`, movie });
});

// DELETE /watchlist/:userId/:movieId - Supprimer un film de la watchlist
app.delete('/watchlist/:userId/:movieId', (req, res) => {
  const { userId, movieId } = req.params;
  const list = watchlists[userId];

  if (!list) return res.status(404).json({ error: 'Watchlist not found' });

  const index = list.findIndex(m => m.movieId === parseInt(movieId));
  if (index === -1) return res.status(404).json({ error: 'Movie not in watchlist' });

  const removed = list.splice(index, 1)[0];
  res.json({ message: `"${removed.title}" removed from watchlist` });
});

// GET /watchlist/:userId/watched - Voir les films déjà vus
app.get('/watchlist/:userId/watched', (req, res) => {
  const { userId } = req.params;
  const list = watchlists[userId] || [];
  const watched = list.filter(m => m.watched);
  res.json({ userId, watchedMovies: watched, total: watched.length });
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => {
  console.log(`Watchlist Service running on port ${PORT}`);
});