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
      imagenUrl: '/images/salon-centenario.jpg',
      pieFoto: 'Salón tradicional del Centro Cultural Casino España.',
    },
    {
      id: 'cap-2',
      pestana: 'Salones y Azulejos',
      epoca: 'Patrimonio Arquitectónico',
      titulo: 'Zócalos de cerámica, madera noble y luz natural',
      contenido:
        'Nuestros salones conservan la estética clásica andaluza con zócalos de azulejo en tonos verdes, crema y tierra, acompañados de mobiliario de tertulia y espacios pensados para el ajedrez, el dominó y la lectura pausada.',
      imagenUrl: '/images/salon-billar.jpg',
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
  horarioGeneralDiario: 'Lunes a viernes: 09:00 – 14:00 y 16:00 – 20:00 · Sábados: 09:00 – 14:00',
  actividadesDiarias: [
    {
      id: 'diaria-1',
      titulo: 'Salón de Billar',
      detalle: 'Partidas diarias entre socios en nuestra mesa reglamentaria.',
      horario: 'L-V 09:00–14:00 y 16:00–20:00 · Sáb 09:00–14:00',
      activa: true,
    },
    {
      id: 'diaria-2',
      titulo: 'Dominó y Juegos de Salón',
      detalle: 'Mesas tradicionales de dominó, cartas y juegos de sobremesa.',
      horario: 'Lunes a viernes · 16:00 – 20:00',
      activa: true,
    },
    {
      id: 'diaria-3',
      titulo: 'Ajedrez y Biblioteca',
      detalle: 'Tableros permanentes, prensa del día y fondo de lectura.',
      horario: 'L-V 09:00–14:00 y 16:00–20:00 · Sáb 09:00–14:00',
      activa: true,
    },
    {
      id: 'diaria-4',
      titulo: 'Tertulia y Convivencia',
      detalle: 'Punto de encuentro social en los salones de azulejos.',
      horario: 'L-V 09:00–14:00 y 16:00–20:00 · Sáb 09:00–14:00',
      activa: true,
    },
  ],
  faqs: [
    {
      id: 'faq-1',
      pregunta: '¿Cómo funciona la cuota de socio?',
      respuesta:
        'La cuota general es de 10 €/mes. Además, la entidad puede aplicar tarifas o promociones específicas (como oferta de bienvenida o tarifa de grupo/familiar) según acuerdo de la Junta Directiva. Desde el Área de Socios podrás consultar el estado de tus cuotas en todo momento.',
      activa: true,
    },
    {
      id: 'faq-2',
      pregunta: '¿Qué ventajas tiene hacerse socio?',
      respuesta:
        'Como socio disfrutas de acceso diario a los salones nobles (billar, ajedrez, dominó y tertulia), uso de la biblioteca, participación en campeonatos y actividades reservadas a socios, precios preferentes en eventos y acceso al Área Privada de Socios.',
      activa: true,
    },
    {
      id: 'faq-3',
      pregunta: '¿Cómo puedo reservar un salón o proponer una actividad?',
      respuesta:
        'La disponibilidad y reserva de salones para reuniones, celebraciones o actividades culturales se gestiona a través de Secretaría o la Junta Directiva en horario de apertura, indicando la fecha prevista y el tipo de evento.',
      activa: true,
    },
    {
      id: 'faq-4',
      pregunta: '¿Cómo es el proceso de alta?',
      respuesta:
        'Solo tienes que completar el formulario de solicitud en esta página. Secretaría revisará tus datos, se pondrá en contacto contigo para confirmar el alta y, una vez aprobada, podrás acceder al Área de Socios.',
      activa: true,
    },
  ],
};
