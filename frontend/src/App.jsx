import { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { ShieldAlert, Clock, LogOut, RefreshCw } from 'lucide-react';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Modulo01 from './components/Modulo01';
import Modulo02 from './components/Modulo02';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Footer from './components/Footer';

import Atl_nueva_alerta from './components/Atl_nueva_alerta';
import Alt_perfil_usuario from './components/Alt_perfil_usuario';
import Alt_Detalle_alerta from './components/Alt_Detalle_alerta';

import BackgroundNodes from './components/BackgroundNodes';
import './index.css';

const esRutaDetalleAlerta = () => {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash || '';
  const search = window.location.search || '';
  return (
    hash.includes('detalle-alerta') ||
    search.includes('detalle-alerta') ||
    new URLSearchParams(search).get('detalleAlerta') === '1'
  );
};

const obtenerVistaInicial = () => {
  if (esRutaDetalleAlerta()) return 'detalles';
  const path = window.location.pathname.replace('/', '');
  return path || 'dashboard';
};

function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [collapsed, setCollapsed] = useState(false);
  const [userData, setUserData] = useState(null);
  const [showInactivityModal, setShowInactivityModal] = useState(false);
  const [isNuevaAlertaOpen, setIsNuevaAlertaOpen] = useState(false);
  const [currentView, setCurrentView] = useState(obtenerVistaInicial);

  const warningTimerRef = useRef(null);
  const logoutTimerRef = useRef(null);

  const handleLogout = useCallback(() => {
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);

    localStorage.removeItem('token');
    setUserData(null);
    setShowInactivityModal(false);
    window.history.pushState({}, '', '/');
    setCurrentView('dashboard');
    setToken('');
  }, []);

  const resetInactivityTimers = useCallback(() => {
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);

    const TOTAL_INACTIVITY_TIME = 20 * 60 * 1000;
    const WARNING_TIME = TOTAL_INACTIVITY_TIME * 0.8;
    const REMAINING_TIME = TOTAL_INACTIVITY_TIME - WARNING_TIME;

    warningTimerRef.current = setTimeout(() => {
      setShowInactivityModal(true);

      logoutTimerRef.current = setTimeout(() => {
        handleLogout();
      }, REMAINING_TIME);
    }, WARNING_TIME);
  }, [handleLogout]);

  useEffect(() => {
    if (!token) return;

    const events = ['mousemove', 'mousedown', 'keypress', 'scroll', 'touchstart'];

    const handleUserActivity = () => {
      if (!showInactivityModal) {
        resetInactivityTimers();
      }
    };

    events.forEach((event) => {
      window.addEventListener(event, handleUserActivity);
    });

    resetInactivityTimers();

    return () => {
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
      if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
      events.forEach((event) => {
        window.removeEventListener(event, handleUserActivity);
      });
    };
  }, [token, showInactivityModal, resetInactivityTimers]);

  const extendSession = () => {
    if (logoutTimerRef.current) clearTimeout(logoutTimerRef.current);
    setShowInactivityModal(false);
    resetInactivityTimers();
  };

  useEffect(() => {
    if (token) {
      axios
        .get('http://127.0.0.1:8000/api/dashboard/', {
          headers: { Authorization: `Token ${token}` }
        })
        .then((response) => {
          setUserData(response.data);
        })
        .catch((err) => {
          console.error('Error al obtener datos del usuario:', err);
          if (err.response && err.response.status === 401) {
            handleLogout();
          }
        });
    }
  }, [token, handleLogout]);

  const navigateTo = useCallback((view) => {
    if (view === 'nalerta') {
      setIsNuevaAlertaOpen(true);
      return;
    }
    const path = view === 'dashboard' ? '/' : `/${view}`;
    window.history.pushState({}, '', path);
    setCurrentView(view);
  }, []);

  useEffect(() => {
    const sincronizarRuta = () => {
      if (esRutaDetalleAlerta()) {
        setCurrentView('detalles');
        return;
      }
      const path = window.location.pathname.replace('/', '');
      setCurrentView(path || 'dashboard');
    };

    sincronizarRuta();
    window.addEventListener('popstate', sincronizarRuta);
    window.addEventListener('hashchange', sincronizarRuta);
    return () => {
      window.removeEventListener('popstate', sincronizarRuta);
      window.removeEventListener('hashchange', sincronizarRuta);
    };
  }, []);

  if (!token) {
    return (
      <Login
        setToken={(newToken) => {
          localStorage.setItem('token', newToken);
          setToken(newToken);
          navigateTo(esRutaDetalleAlerta() ? 'detalles' : 'dashboard');
        }}
      />
    );
  }

  return (
    <div className="relative w-screen h-screen flex bg-[#f8f9fa] overflow-hidden font-sans">
      <BackgroundNodes />

      {/* 1. BARRA LATERAL */}
      <Sidebar
        collapsed={collapsed}
        currentView={currentView}
        onNavigate={navigateTo}
      />

      {/* 2. CONTENEDOR PRINCIPAL DERECHO */}
      <div className="relative z-10 flex-1 flex flex-col h-screen overflow-hidden">
        <Header
          collapsed={collapsed}
          setCollapsed={setCollapsed}
          currentView={currentView}
          handleLogout={handleLogout}
          onNavigate={navigateTo}
          userData={userData}
        />

        {/* CONTENIDO CON PADDING INFERIOR PARA NO TRASLAPAR EL FOOTER */}
        <main className="flex-1 p-8 pb-16 overflow-y-auto">
          {currentView === 'dashboard' && (
            <Dashboard onNavigate={navigateTo} userData={userData} />
          )}

          {currentView === 'modulo01' && (
            <Modulo01
              token={token}
              onBack={() => navigateTo('dashboard')}
            />
          )}

          {currentView === 'modulo02' && (
            <Modulo02
              token={token}
              onBack={() => navigateTo('dashboard')}
            />
          )}

          {currentView === 'perfil' && (
            <Alt_perfil_usuario
              token={token}
              onBack={() => navigateTo('dashboard')}
            />
          )}

          {currentView === 'detalles' && (
            <Alt_Detalle_alerta
              token={token}
              userData={userData}
              onBack={() => navigateTo('dashboard')}
            />
          )}
        </main>
      </div>

      {/* 3. FOOTER FIJO DE LADO A LADO POR ENCIMA DE TODO */}
      <Footer collapsed={collapsed} />

      {/* VENTANA EMERGENTE (MODAL) DE NUEVA ALERTA */}
      <Atl_nueva_alerta
        isOpen={isNuevaAlertaOpen}
        token={token}
        onClose={() => setIsNuevaAlertaOpen(false)}
        onSaveSuccess={() => {
          setIsNuevaAlertaOpen(false);
        }}
      />

      {/* MODAL DE INACTIVIDAD */}
      {showInactivityModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-md w-full overflow-hidden text-left">
            <div className="bg-[#691C32] text-white p-5 flex items-center gap-3">
              <div className="p-2 bg-white/10 rounded-xl">
                <Clock size={24} className="text-amber-300 animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-bold tracking-wide">Inactividad Detectada</h3>
                <p className="text-[11px] text-white/80">ALERTAS SIA - Control de Sesión</p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3 bg-amber-50 border border-amber-200/80 p-3.5 rounded-xl text-amber-900">
                <ShieldAlert size={20} className="shrink-0 text-amber-700 mt-0.5" />
                <p className="text-xs leading-relaxed">
                  Tu sesión está a punto de expirar debido a un periodo de inactividad prolongado.
                </p>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">
                ¿Deseas mantener tu sesión activa para continuar trabajando o prefieres cerrar tu sesión?
              </p>
            </div>

            <div className="p-4 bg-gray-50/80 border-t border-gray-100 flex items-center justify-end gap-3">
              <button
                onClick={handleLogout}
                className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2"
              >
                <LogOut size={15} />
                <span>Cerrar Sesión</span>
              </button>

              <button
                onClick={extendSession}
                className="px-4 py-2.5 bg-[#691C32] hover:bg-[#521527] text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs flex items-center gap-2"
              >
                <RefreshCw size={15} />
                <span>Mantener Sesión Activa</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
