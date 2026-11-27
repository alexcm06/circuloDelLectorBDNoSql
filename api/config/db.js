require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const libroRoutes = require('./routes/libroRoutes');
const autorRoutes = require('./routes/autorRoutes');
const generoRoutes = require('./routes/generoRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ mensaje: 'API Círculo Lector activa' });
});

app.use('/api/libros', libroRoutes);
app.use('/api/autores', autorRoutes);
app.use('/api/generos', generoRoutes);

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('BD NoSQL conectada');
    app.listen(PORT, () => {
      console.log(`Server API http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Error al conectar BD:', error.message);
  });