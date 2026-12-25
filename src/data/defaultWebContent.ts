import type { WebContenido } from '../types/domain';

export const DEFAULT_WEB_CONTENIDO: Omit<WebContenido, 'id'> = {
  nuestraCasaEyebrow: 'Nuestra Casa',
  nuestraCasaTitulo: 'Historia, espacios y vocación cultural',
  pilares: [
    {
      id: 'pilar-1',
      titulo: 'Patrimonio y Tradición',
      descripcion:
        'Punto de encuentro emblemático dedicado al fomento de las humanidades, la música, la convivencia cívica y la conservación de nuestras costumbres.',
      icono: 'landmark',
    },
    {
      id: 'pilar-2',
      titulo: 'Actividades y Talleres',
      descripcion:
        'Ciclos literarios, campeonatos sociales de salón, catas, excursiones culturales y encuentros intergeneracionales durante todo el año.',
      icono: 'users',
    },
    {
      id: 'pilar-3',
      titulo: 'Transparencia y Gestión',
      descripcion:
        'Los socios disponen de portal privado para consultar actas, inscribirse en actividades y mantenerse al día de la vida asociativa.',
      icono: 'book',
    },
  ],
  historiaEyebrow: 'Crónica e Identidad',
  historiaTitulo: 'Historia del Centro Cultural Casino España',
  historiaSubtitulo:
    'Un recorrido por nuestras raíces, nuestros salones de azulejo tradicional y el papel del Casino en la vida social y cultural.',
  capitulosHistoria: [
    {
      id: 'cap-1',
      pestana: 'Orígenes',
      epoca: 'Fundación y Raíces',
      titulo: 'El nacimiento de un punto de encuentro cívico',
      contenido:
        'Desde sus primeros años, el Centro Cultural Casino España nació con la vocación de ofrecer a los vecinos un lugar sereno donde compartir lectura, conversación, tertulias y juegos de salón. Generación tras generación, la sociedad ha sabido mantener vivo el espíritu de hospitalidad y respeto.',
      imagenUrl: '/images/interior-casino.jpg',
      pieFoto: 'Salón tradicional del Centro Cultural Casino España.',
    },
    {
      id: 'cap-2',
      pestana: 'Salones y Azulejos',
      epoca: 'Patrimonio Arquitectónico',
      titulo: 'Zócalos de cerámica, madera noble y luz natural',
      contenido:
        'Nuestros salones conservan la estética clásica andaluza con zócalos de azulejo en tonos verdes, crema y tierra, acompañados de mobiliario de tertulia y espacios pensados para el ajedrez, el dominó y la lectura pausada.',
      imagenUrl: '/images/interior-casino.jpg',
      pieFoto: 'Detalle de los zócalos cerámicos y mesas de tertulia.',
    },
    {
      id: 'cap-3',
      pestana: 'Vida Cultural',
      epoca: 'Cultura y Sociedad',
      titulo: 'Ajedrez, dominó, conferencias y música',
      contenido:
        'Como simboliza nuestro escudo —con la torre, el caballo de ajedrez, la ficha de dominó y el libro abierto—, el Casino impulsa torneos sociales, presentaciones literarias, conciertos y celebraciones abiertas a toda la localidad.',
      imagenUrl: '/images/logo-casino.png',
      pieFoto: 'Escudo oficial del Centro Cultural Casino España.',
    },
  ],
};
