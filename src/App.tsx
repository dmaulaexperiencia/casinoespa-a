import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { SociosPage } from './pages/SociosPage';
import { SolicitudesPage } from './pages/SolicitudesPage';
import { UsuariosPage } from './pages/UsuariosPage';
import { CategoriasPage } from './pages/CategoriasPage';
import { CalendarioPage } from './pages/CalendarioPage';
import { ActividadesPage } from './pages/ActividadesPage';
import { InscripcionesPage } from './pages/InscripcionesPage';
import { ContabilidadPage } from './pages/ContabilidadPage';
import { MovimientosPage } from './pages/MovimientosPage';
import { SubvencionesPage } from './pages/SubvencionesPage';
import { PresupuestosPage } from './pages/PresupuestosPage';
import { DocumentacionPage } from './pages/DocumentacionPage';
import { InformesPage } from './pages/InformesPage';
import { AuditoriaPage } from './pages/AuditoriaPage';
import { PublicHomePage } from './pages/PublicHomePage';
import { GaleriaAdminPage } from './pages/GaleriaAdminPage';
import { WebContenidoAdminPage } from './pages/WebContenidoAdminPage';
import { NoticiasAdminPage } from './pages/NoticiasAdminPage';
import type { ModuleKey } from './types/domain';

function ProtectedModule({
  module,
  children,
}: {
  module: ModuleKey;
  children: React.ReactNode;
}) {
  const { canRead } = useAuth();
  if (!canRead(module)) {
    return <Navigate to="/panel" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  const { firebaseUser, profile, loading, configured } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-earth-50 text-forest-900">
        <p className="font-display text-2xl">Cargando CasinoEspaña...</p>
      </div>
    );
  }

  const isAuthenticated = Boolean(configured && firebaseUser && profile && profile.activo);

  return (
    <Routes>
      <Route path="/" element={<PublicHomePage />} />
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/panel" replace /> : <LoginPage />}
      />

      {isAuthenticated ? (
        <Route element={<Layout />}>
          <Route path="/panel" element={<DashboardPage />} />
          <Route
            path="/socios"
            element={
              <ProtectedModule module="socios">
                <SociosPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/solicitudes"
            element={
              <ProtectedModule module="solicitudes">
                <SolicitudesPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/usuarios"
            element={
              <ProtectedModule module="usuarios">
                <UsuariosPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/categorias"
            element={
              <ProtectedModule module="categorias">
                <CategoriasPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/calendario"
            element={
              <ProtectedModule module="calendario">
                <CalendarioPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/actividades"
            element={
              <ProtectedModule module="actividades">
                <ActividadesPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/inscripciones"
            element={
              <ProtectedModule module="inscripciones">
                <InscripcionesPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/galeria"
            element={
              <ProtectedModule module="galeria">
                <GaleriaAdminPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/noticias"
            element={
              <ProtectedModule module="noticias">
                <NoticiasAdminPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/web-contenido"
            element={
              <ProtectedModule module="web_contenido">
                <WebContenidoAdminPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/contabilidad"
            element={
              <ProtectedModule module="contabilidad">
                <ContabilidadPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/ingresos"
            element={
              <ProtectedModule module="ingresos">
                <MovimientosPage kind="ingreso" />
              </ProtectedModule>
            }
          />
          <Route
            path="/gastos"
            element={
              <ProtectedModule module="gastos">
                <MovimientosPage kind="gasto" />
              </ProtectedModule>
            }
          />
          <Route
            path="/subvenciones"
            element={
              <ProtectedModule module="subvenciones">
                <SubvencionesPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/presupuestos"
            element={
              <ProtectedModule module="presupuestos">
                <PresupuestosPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/documentacion"
            element={
              <ProtectedModule module="documentacion">
                <DocumentacionPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/informes"
            element={
              <ProtectedModule module="informes">
                <InformesPage />
              </ProtectedModule>
            }
          />
          <Route
            path="/auditoria"
            element={
              <ProtectedModule module="auditoria">
                <AuditoriaPage />
              </ProtectedModule>
            }
          />
          <Route path="*" element={<Navigate to="/panel" replace />} />
        </Route>
      ) : (
        <Route path="*" element={<Navigate to="/" replace />} />
      )}
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
