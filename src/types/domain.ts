export type Role = 'admin' | 'tesorero' | 'secretario' | 'socio';

export type ModuleKey =
  | 'dashboard'
  | 'socios'
  | 'solicitudes'
  | 'usuarios'
  | 'categorias'
  | 'calendario'
  | 'actividades'
  | 'inscripciones'
  | 'contabilidad'
  | 'ingresos'
  | 'gastos'
  | 'subvenciones'
  | 'presupuestos'
  | 'documentacion'
  | 'informes'
  | 'auditoria'
  | 'galeria'
  | 'web_contenido'
  | 'noticias';

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  telefono?: string;
  role: Role;
  activo: boolean;
  socioId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Socio {
  id: string;
  numeroSocio: string;
  uid?: string;
  nombre: string;
  apellidos: string;
  dni: string;
  email: string;
  telefono: string;
  direccion: string;
  categoriaId: string;
  cuotaMensual: number;
  tarifaId?: string;
  tarifaNombre?: string;
  estado: 'activo' | 'inactivo' | 'baja';
  fechaAlta: string;
  iban?: string;
  notas?: string;
}

export interface SolicitudAlta {
  id: string;
  solicitanteUid: string;
  nombre: string;
  apellidos: string;
  dni: string;
  email: string;
  telefono: string;
  direccion: string;
  categoriaId: string;
  motivo?: string;
  estado: 'pendiente' | 'avisado' | 'aprobada' | 'rechazada';
  fechaSolicitud: string;
  revisadoPorUid?: string;
  fechaRevision?: string;
  observacionesRevision?: string;
}

export type CategoriaAmbito = 'socios' | 'actividades' | 'ingresos' | 'gastos' | 'documentacion';

export interface CategoriaDinamica {
  id: string;
  nombre: string;
  ambito: CategoriaAmbito;
  color: string;
  descripcion?: string;
  activa: boolean;
  orden: number;
}

export interface EventoCalendario {
  id: string;
  titulo: string;
  descripcion: string;
  fechaInicio: string;
  fechaFin: string;
  ubicacion: string;
  tipo: 'institucional' | 'social' | 'cultural' | 'junta';
  actividadId?: string;
  visibilidad: 'socios' | 'junta';
}

export interface Actividad {
  id: string;
  titulo: string;
  descripcion: string;
  categoriaId: string;
  fechaInicio: string;
  fechaFin: string;
  ubicacion: string;
  aforoMaximo: number;
  precioSocio: number;
  precioNoSocio?: number;
  estado: 'borrador' | 'publicada' | 'cerrada' | 'cancelada';
  accesoInscripcion: 'todos' | 'socios';
  periodicidad?: 'unica' | 'semanal' | 'mensual';
  diaSemana?: number; // 0 = Domingo, 1 = Lunes ... 6 = Sábado
  horaInicio?: string; // HH:mm
  horaFin?: string; // HH:mm
  fechasSuspendidas?: string[]; // YYYY-MM-DD
  imagenUrl?: string;
  responsable: string;
}

export interface Inscripcion {
  id: string;
  actividadId: string;
  actividadTitulo: string;
  socioId?: string;
  socioUid: string;
  socioNombre: string;
  contactoEmail?: string;
  contactoTelefono?: string;
  estado: 'confirmada' | 'lista_espera' | 'cancelada';
  pagado: boolean;
  importe: number;
  fechaInscripcion: string;
}

export interface AsientoContable {
  id: string;
  fecha: string;
  concepto: string;
  tipo: 'debe' | 'haber';
  cuenta: string;
  importe: number;
  referenciaModulo?: 'ingresos' | 'gastos' | 'subvenciones' | 'manual';
  referenciaId?: string;
  notas?: string;
}

export interface Ingreso {
  id: string;
  fecha: string;
  concepto: string;
  categoriaId: string;
  importe: number;
  metodoPago: 'transferencia' | 'efectivo' | 'domiciliacion' | 'tarjeta';
  socioId?: string;
  actividadId?: string;
  estado: 'cobrado' | 'pendiente';
  justificanteUrl?: string;
}

export interface Gasto {
  id: string;
  fecha: string;
  concepto: string;
  proveedor: string;
  categoriaId: string;
  importe: number;
  metodoPago: 'transferencia' | 'efectivo' | 'domiciliacion' | 'tarjeta';
  estado: 'pagado' | 'pendiente';
  numeroFactura?: string;
  justificanteUrl?: string;
}

export interface Subvencion {
  id: string;
  titulo: string;
  organismo: string;
  expediente: string;
  importeSolicitado: number;
  importeConcedido: number;
  estado: 'en_estudio' | 'solicitada' | 'concedida' | 'justificada' | 'denegada';
  fechaSolicitud: string;
  fechaResolucion?: string;
  fechaJustificacionLimite?: string;
  notas?: string;
}

export interface Presupuesto {
  id: string;
  ejercicio: number;
  nombre: string;
  tipo: 'ingreso' | 'gasto';
  categoriaId: string;
  importeAsignado: number;
  importeEjecutado: number;
  notas?: string;
}

export type VisibilidadDocumento = 'socios' | 'junta' | 'tesoreria' | 'secretaria';

export interface Documento {
  id: string;
  titulo: string;
  descripcion: string;
  categoriaId: string;
  visibilidad: VisibilidadDocumento;
  archivoUrl: string;
  archivoNombre: string;
  storagePath?: string;
  fechaSubida: string;
  subidoPorUid: string;
  subidoPorNombre: string;
}

export interface InformeGuardado {
  id: string;
  titulo: string;
  tipo: 'economico' | 'socios' | 'actividades' | 'subvenciones' | 'integral';
  periodo: string;
  resumen: string;
  generadoPorUid: string;
  generadoPorNombre: string;
  fechaGeneracion: string;
}

export interface AuditLog {
  id: string;
  fecha: string;
  actorUid: string;
  actorEmail: string;
  actorRole: Role;
  modulo: ModuleKey;
  accion: 'crear' | 'editar' | 'eliminar' | 'aprobar' | 'rechazar' | 'exportar' | 'acceso';
  entidadId?: string;
  detalle: string;
}

export interface FotoGaleria {
  id: string;
  titulo: string;
  descripcion: string;
  categoria: string;
  imagenUrl: string;
  publica: boolean;
  fechaSubida: string;
  subidoPorUid: string;
  subidoPorNombre: string;
}

export type PilarIcono = 'landmark' | 'users' | 'book' | 'sparkles' | 'award' | 'calendar';

export interface PilarWeb {
  id: string;
  titulo: string;
  descripcion: string;
  icono: PilarIcono;
}

export interface CapituloHistoria {
  id: string;
  pestana: string;
  epoca: string;
  titulo: string;
  contenido: string;
  imagenUrl?: string;
  pieFoto?: string;
}

export interface ActividadDiaria {
  id: string;
  titulo: string;
  detalle: string;
  horario: string;
  activa: boolean;
}

export interface Noticia {
  id: string;
  titulo: string;
  resumen: string;
  fuente: 'casino' | 'facebook';
  enlaceExterno?: string;
  imagenUrl?: string;
  publica: boolean;
  fechaPublicacion: string;
  creadoPorUid: string;
  creadoPorNombre: string;
}

export interface WebContenido {
  id: string;
  nuestraCasaEyebrow: string;
  nuestraCasaTitulo: string;
  pilares: PilarWeb[];
  historiaEyebrow: string;
  historiaTitulo: string;
  historiaSubtitulo: string;
  capitulosHistoria: CapituloHistoria[];
  horarioGeneralDiario?: string;
  actividadesDiarias?: ActividadDiaria[];
  updatedAt?: string;
}

export interface TarifaCuota {
  id: string;
  nombre: string;
  tipo: 'general' | 'bienvenida' | 'grupo' | 'especial';
  importeMensual: number;
  descripcion?: string;
  activa: boolean;
}

export interface CuotaSocio {
  id: string;
  socioId: string;
  socioNombre: string;
  numeroSocio: string;
  periodo: string; // YYYY-MM
  importe: number;
  tarifaNombre?: string;
  estado: 'pendiente' | 'pagada';
  fechaEmision: string;
  fechaPago?: string;
  metodoPago?: 'transferencia' | 'efectivo' | 'domiciliacion' | 'tarjeta';
  notas?: string;
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Junta Directiva (Admin)',
  tesorero: 'Tesorería',
  secretario: 'Secretaría',
  socio: 'Socio',
};
