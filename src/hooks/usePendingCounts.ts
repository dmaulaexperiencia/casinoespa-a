import { useEffect, useState } from 'react';
import { subscribeCollection, where } from '../services/firestoreService';
import { useAuth } from '../context/AuthContext';
import type { Inscripcion, SolicitudAlta, UserProfile } from '../types/domain';

export interface PendingCounts {
  pendingSolicitudes: number;
  pendingUsuarios: number;
  pendingInscripciones: number;
  totalPending: number;
}

/**
 * Suscripción en tiempo real al número de solicitudes de alta pendientes y
 * usuarios pendientes de activación. Solo consulta Firestore si el usuario
 * autenticado tiene rol admin o secretario.
 */
export function usePendingCounts(): PendingCounts {
  const { firebaseUser, profile, configured } = useAuth();
  const isStaff = Boolean(
    configured &&
      firebaseUser &&
      profile?.activo &&
      (profile.role === 'admin' || profile.role === 'secretario')
  );

  const [pendingSolicitudes, setPendingSolicitudes] = useState(0);
  const [pendingUsuarios, setPendingUsuarios] = useState(0);
  const [pendingInscripciones, setPendingInscripciones] = useState(0);

  useEffect(() => {
    if (!isStaff) {
      setPendingSolicitudes(0);
      setPendingUsuarios(0);
      setPendingInscripciones(0);
      return;
    }

    const u1 = subscribeCollection<SolicitudAlta>(
      'solicitudes',
      (items) => setPendingSolicitudes(items.length),
      () => setPendingSolicitudes(0),
      [where('estado', '==', 'pendiente')]
    );

    const u2 = subscribeCollection<UserProfile>(
      'users',
      (items) => setPendingUsuarios(items.length),
      () => setPendingUsuarios(0),
      [where('activo', '==', false)]
    );

    const u3 = subscribeCollection<Inscripcion>(
      'inscripciones',
      (items) =>
        setPendingInscripciones(
          items.filter((i) => i.estado === 'lista_espera' || (i.estado === 'confirmada' && !i.pagado))
            .length
        ),
      () => setPendingInscripciones(0),
      [where('estado', 'in', ['confirmada', 'lista_espera'])]
    );

    return () => {
      u1();
      u2();
      u3();
    };
  }, [isStaff]);

  return {
    pendingSolicitudes,
    pendingUsuarios,
    pendingInscripciones,
    totalPending: pendingSolicitudes + pendingUsuarios + pendingInscripciones,
  };
}
