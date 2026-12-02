
const path = require('path');

require('dotenv').config({
  path: path.join(__dirname, '../.env')
});

const mongoose = require('mongoose');

const Libro = require('../models/Libro');
const Autor = require('../models/Autor');
const Genero = require('../models/Genero');

// Si no se indica --aplicar, solo se simulan los cambios
const aplicarCambios = process.argv.includes('--aplicar');

// Relaciones de los 12 libros
const relaciones = [
  {
    titulo: '1984',
    autor: 'George Orwell',
    genero: 'Ciencia Ficción / Distopía'
  },
  {
    titulo: 'Cien años de soledad',
    autor: 'Gabriel García Márquez',
    genero: 'Realismo Mágico'
  },
  {
    titulo: 'Diez negritos',
    autor: 'Agatha Christie',
    genero: 'Misterio / Policial'
  },
  {
    titulo: 'El camino de los reyes',
    autor: 'Brandon Sanderson',
    genero: 'Fantasía Épica'
  },
  {
    titulo: 'El resplandor',
    autor: 'Stephen King',
    genero: 'Terror'
  },
  {
    titulo: 'Orgullo y prejuicio',
    autor: 'Jane Austen',
    genero: 'Romance Clásico'
  },
  {
    titulo: 'La casa de los espíritus',
    autor: 'Isabel Allende',
    genero: 'Realismo Mágico'
  },
  {
    titulo: 'Tokyo Blues',
    autor: 'Haruki Murakami',
    genero: 'Ficción Contemporánea / Surrealismo'
  },
  {
    titulo: 'El Señor de los Anillos: La Comunidad del Anillo',
    autor: 'J.R.R. Tolkien',
    genero: 'Fantasía Clásica'
  },
  {
    titulo: 'Yo, Robot',
    autor: 'Isaac Asimov',
    genero: 'Ciencia Ficción Robótica'
  },
  {
    titulo: 'Rayuela',
    autor: 'Julio Cortázar',
    genero: 'Literatura Experimental / Ficción Absurda'
  },
  {
    titulo: 'Frankenstein',
    autor: 'Mary Shelley',
    genero: 'Terror Gótico'
  }
];

// Generar URL de portada mediante el ISBN
function generarPortada(isbn) {
  if (!isbn) return '';

  const isbnLimpio = String(isbn)
    .replace(/[^0-9X]/gi, '');

  if (![10, 13].includes(isbnLimpio.length)) {
    return '';
  }

  return `https://covers.openlibrary.org/b/isbn/${isbnLimpio}-L.jpg?default=false`;
}

async function completarLibros() {

  try {

    if (!process.env.MONGO_URI) {
      throw new Error('No se encontró MONGO_URI en el .env');
    }

    await mongoose.connect(process.env.MONGO_URI);

    console.log('\nMongoDB Atlas conectado');
    console.log('Base de datos:', mongoose.connection.name);

    // Evitar modificar otra base de datos
    if (mongoose.connection.name !== 'libreria_comunidad') {
      throw new Error('La base de datos no es libreria_comunidad');
    }

    console.log(
      aplicarCambios
        ? 'MODO: APLICAR CAMBIOS\n'
        : 'MODO: SIMULACIÓN\n'
    );

    const operaciones = [];
    const resumen = [];
    const errores = [];

    // Primero validar todas las relaciones
    for (const relacion of relaciones) {

      const [libros, autores, generos] = await Promise.all([

        Libro.find({
          titulo: relacion.titulo
        }).lean(),

        Autor.find({
          nombre_completo: relacion.autor
        }).lean(),

        Genero.find({
          nombre_genero: relacion.genero,
          activo: true
        }).lean()

      ]);

      if (
        libros.length !== 1 ||
        autores.length !== 1 ||
        generos.length !== 1
      ) {

        errores.push(
          `Relación inexistente o duplicada: ${relacion.titulo}`
        );

        continue;
      }

      const libro = libros[0];
      const autor = autores[0];
      const genero = generos[0];

      // No sobrescribir relaciones existentes diferentes
      if (
        (libro.autor &&
          String(libro.autor) !== String(autor._id)) ||
        (libro.genero &&
          String(libro.genero) !== String(genero._id))
      ) {

        errores.push(
          `Relación existente diferente: ${libro.titulo}`
        );

        continue;
      }

      const cambios = {};

      // Completar únicamente los campos faltantes
      if (!libro.autor) {
        cambios.autor = autor._id;
      }

      if (!libro.genero) {
        cambios.genero = genero._id;
      }

      if (!libro.portadaUrl) {

        const portada = generarPortada(libro.isbn);

        if (portada) {
          cambios.portadaUrl = portada;
        }
      }

      const necesitaCambios =
        Object.keys(cambios).length > 0;

      resumen.push({
        Libro: libro.titulo,
        Autor: autor.nombre_completo,
        Genero: genero.nombre_genero,
        Estado: necesitaCambios
          ? 'Pendiente de actualizar'
          : 'Ya completo'
      });

      if (necesitaCambios) {

        // Comprobar que los campos sigan vacíos al actualizar
        const filtro = { _id: libro._id };

        for (const campo of Object.keys(cambios)) {
          filtro[campo] = { $in: [null, ''] };
        }

        operaciones.push({
          updateOne: {
            filter: filtro,
            update: {
              $set: cambios
            }
          }
        });
      }
    }

    console.table(resumen);

    // No aplicar cambios si hay inconsistencias
    if (errores.length > 0) {

      console.error('\nSe encontraron inconsistencias:');

      errores.forEach(error => {
        console.error('-', error);
      });

      throw new Error(
        'Actualización cancelada. Revisa las inconsistencias.'
      );
    }

    console.log('Libros revisados:', resumen.length);
    console.log('Libros por actualizar:', operaciones.length);

    // Aplicar solamente cuando se indique --aplicar
    if (aplicarCambios && operaciones.length > 0) {

      // Usar la colección directamente para evitar
      // conversiones de los filtros de campos vacíos
      const resultado = await Libro.collection.bulkWrite(
        operaciones
      );

      console.log('\nActualización finalizada');
      console.log('Documentos encontrados:', resultado.matchedCount);
      console.log('Documentos modificados:', resultado.modifiedCount);

      if (resultado.matchedCount !== operaciones.length) {
        console.warn(
          'Algunos documentos cambiaron durante la operación. Revisa nuevamente.'
        );
      }

    } else if (!aplicarCambios) {

      console.log('\nSimulación finalizada.');
      console.log('No se modificó ningún documento.');
      console.log('Para aplicar los cambios ejecuta:');
      console.log('node scripts/completarLibros.js --aplicar');

    } else {

      console.log('\nTodos los libros están completos.');

    }

  } catch (error) {

    console.error('\nError:', error.message);
    process.exitCode = 1;

  } finally {

    await mongoose.disconnect();
    console.log('\nConexión cerrada.');

  }
}

completarLibros();
