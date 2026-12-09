import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldAlert,
  Layers,
  Database,
  Clock,
  Sparkles,
  ArrowUpDown,
  Check,
  X,
  Lock,
  Unlock,
  Pencil,
  MessageSquare,
  Plus
} from 'lucide-react';
import datosTxtRaw from './Datos.txt?raw';
import Atl_nueva_alerta from './Atl_nueva_alerta';

const STORAGE_KEY_HISTORIAL_BD = 'alerta_sim_bd_filas';
const STORAGE_KEY_ALERTA_ACTUAL = 'alerta_detalle_seleccionada';

const COLUMNAS = [
  { key: 'num', label: 'Núm', sortable: true },
  { key: 'tipoAlerta', label: 'Tipo Alerta', sortable: true },
  { key: 'aduana', label: 'Aduana', sortable: true },
  { key: 'area', label: 'Area', sortable: true },
  { key: 'riesgo', label: 'Riesgo', sortable: true },
  { key: 'trafico', label: 'Tráfico', sortable: true },
  { key: 'usuarioAsignado', label: 'Usuario Asig.', sortable: true },
  { key: 'fecAlta', label: 'Fec. Alta', sortable: true },
  { key: 'usuarioApr', label: 'Usuario Apr.', sortable: true },
  { key: 'fecApr', label: 'Fec. Apr', sortable: true },
  { key: 'dependencia', label: 'Dependencia', sortable: true },
  { key: 'mensajes', label: 'Msj', sortable: true },
  { key: 'estado', label: 'Estado', sortable: true },
  { key: 'aprobRecha', label: 'Aprob./Rech.', sortable: false },
  { key: 'cierreApertura', label: 'Cierre/Aper.', sortable: false },
  { key: 'edicion', label: 'Edición', sortable: false }
];

const parsearDatosTxt = (texto = '') => {
  if (!texto || !String(texto).trim()) return [];

  const registros = [];
  const regexJson = /\/\*\s*ROW_JSON:\s*(\{[\s\S]*?\})\s*\*\//g;
  let match;

  while ((match = regexJson.exec(texto)) !== null) {
    try {
      const obj = JSON.parse(match[1]);
      if (obj && typeof obj === 'object') {
        registros.push(obj);
      }
    } catch {
      // Ignora bloques JSON malformados
    }
  }

  return registros;
};

const normalizarRegistroAlerta = (item, index) => {
  const ref = item?.catalogo_referencia || {};
  const riesgoBase = ref.tipo_riesgo || item?.tipoRiesgo || item?.riesgo || '—';
  const subriesgo = ref.subtipo_riesgo || item?.subtipoRiesgo || '';
  const riesgoCompuesto = subriesgo ? `${riesgoBase} - ${subriesgo}` : riesgoBase;

  const idNum = item?.id ?? item?.id_alerta ?? index + 1;
  const fechaRaw = item?.fecha_registro || item?.fecAlta || '';
  const fechaFormateada = fechaRaw
    ? String(fechaRaw).slice(0, 16).replace('T', ' ')
    : '—';

  return {
    id: idNum,
    num: item?.num || `ALT-${String(idNum).padStart(6, '0')}`,
    tipoAlerta: ref.tipo_alerta || item?.tipoAlerta || '—',
    aduana: ref.aduana || item?.aduana || '—',
    area: ref.area || item?.area || '—',
    riesgo: riesgoCompuesto,
    trafico: ref.tipo_trafico || item?.trafico || '—',
    usuarioAsignado: item?.usuario || item?.usuarioAsignado || '—',
    fecAlta: fechaFormateada,
    usuarioApr: item?.usuarioApr || '—',
    fecApr: item?.fecApr || '—',
    dependencia: ref.dependencia || item?.dependencia || '—',
    mensajes: Number(item?.mensajes ?? 0),
    estado: item?.estado || (item?.stat_baja === false ? 'Baja' : 'Pendiente'),
    cerrada: Boolean(item?.cerrada),
    raw: {
      ...item,
      id: idNum,
      num: item?.num || `ALT-${String(idNum).padStart(6, '0')}`,
      justificacionHtml:
        item?.descripcion_html ?? item?.descripcion ?? item?.justificacionHtml ?? ''
    }
  };
};

const cargarAlertasDesdeDatosTxt = () => {
  const desdeArchivo = parsearDatosTxt(datosTxtRaw);

  let desdeStorage = [];
  try {
    const rawStorage = localStorage.getItem(STORAGE_KEY_HISTORIAL_BD);
    if (rawStorage) {
      const parsed = JSON.parse(rawStorage);
      if (Array.isArray(parsed)) {
        desdeStorage = parsed;
      }
    }
  } catch {
    desdeStorage = [];
  }

  const combinados = [...desdeArchivo];
  for (const filaStorage of desdeStorage) {
    const yaExiste = combinados.some(
      (existente) =>
        existente?.fecha_registro &&
        filaStorage?.fecha_registro &&
        existente.fecha_registro === filaStorage.fecha_registro &&
        JSON.stringify(existente) === JSON.stringify(filaStorage)
    );
    if (!yaExiste) {
      combinados.push(filaStorage);
    }
  }

  return combinados.map((item, idx) => normalizarRegistroAlerta(item, idx));
};

function Dashboard({ onNavigate, userData = null, onSaveSuccess = null }) {
  const [currentDateTime, setCurrentDateTime] = useState(new Date());
  const [alertas, setAlertas] = useState(() => cargarAlertasDesdeDatosTxt());
  const [sortConfig, setSortConfig] = useState({ key: 'num', direction: 'asc' });

  const [modalNuevaAlertaAbierto, setModalNuevaAlertaAbierto] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentDateTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const refrescar = () => {
      setAlertas(cargarAlertasDesdeDatosTxt());
    };
    window.addEventListener('storage', refrescar);
    return () => window.removeEventListener('storage', refrescar);
  }, []);

  const formattedDate = currentDateTime.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });

  const formattedTime = currentDateTime.toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key === key) {
        return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key, direction: 'asc' };
    });
  };

  const alertasOrdenadas = useMemo(() => {
    const copia = [...alertas];
    const { key, direction } = sortConfig;

    copia.sort((a, b) => {
      const valA = a[key] ?? '';
      const valB = b[key] ?? '';

      if (typeof valA === 'number' && typeof valB === 'number') {
        return direction === 'asc' ? valA - valB : valB - valA;
      }

      const cmp = String(valA).localeCompare(String(valB), 'es', {
        numeric: true,
        sensitivity: 'base'
      });
      return direction === 'asc' ? cmp : -cmp;
    });

    return copia;
  }, [alertas, sortConfig]);

  const handleDecisionAprobacion = (id, nuevoEstado) => {
    const ahora = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const aprobador =
      userData?.username ||
      userData?.nombre_completo ||
      'Guillermo David Manzano Antonio';

    setAlertas((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              estado: nuevoEstado,
              usuarioApr: aprobador,
              fecApr: ahora
            }
          : row
      )
    );
  };

  const handleToggleCierre = (id) => {
    setAlertas((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const siguienteCerrada = !row.cerrada;
        return {
          ...row,
          cerrada: siguienteCerrada,
          estado: siguienteCerrada ? 'Cerrada' : row.estado === 'Cerrada' ? 'Abierta' : row.estado
        };
      })
    );
  };

  const abrirNuevaAlerta = () => {
    setModalNuevaAlertaAbierto(true);
  };

  const abrirDetallesEnNuevaVentana = (fila) => {
    const payload = fila.raw || fila;
    const idParam = encodeURIComponent(String(payload?.id ?? fila.id ?? ''));

    try {
      localStorage.setItem(STORAGE_KEY_ALERTA_ACTUAL, JSON.stringify(payload));
    } catch {
      // Ignora error de escritura
    }

    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const urlNuevaVentana = `${baseUrl}#/detalle-alerta?id=${idParam}`;
    window.open(urlNuevaVentana, '_blank', 'noopener,noreferrer');
  };

  const handleGuardarAlerta = (datosGuardados) => {
    setAlertas((prev) => {
      const targetId = datosGuardados?.id ?? datosGuardados?.id_alerta;
      const existe = prev.some((item) => item.id === targetId);
      if (existe) {
        return prev.map((item) =>
          item.id === targetId
            ? normalizarRegistroAlerta({ ...item.raw, ...item, ...datosGuardados }, 0)
            : item
        );
      }
      const nuevaFila = normalizarRegistroAlerta(
        {
          ...datosGuardados,
          id: targetId ?? Date.now(),
          fecAlta: new Date().toISOString().slice(0, 16).replace('T', ' '),
          estado: 'Pendiente'
        },
        prev.length
      );
      return [nuevaFila, ...prev];
    });

    if (typeof onSaveSuccess === 'function') {
      onSaveSuccess(datosGuardados);
    }
  };

  const renderBadgeTipoAlerta = (tipo) => (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-800 border border-slate-200 whitespace-nowrap">
      {tipo || '—'}
    </span>
  );

  const renderBadgeTrafico = (trafico) => (
    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium bg-sky-50 text-sky-800 border border-sky-200/80 whitespace-nowrap">
      {trafico || '—'}
    </span>
  );

  const renderBadgeEstado = (estado) => {
    const norm = String(estado || '').toLowerCase();
    if (norm.includes('aprob')) {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
          {estado}
        </span>
      );
    }
    if (norm.includes('rechaz')) {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap">
          {estado}
        </span>
      );
    }
    if (norm.includes('cerr')) {
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-700 border border-gray-200 whitespace-nowrap">
          {estado}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
        {estado || 'Pendiente'}
      </span>
    );
  };

  return (
    <div className="w-full max-w-none space-y-6 pb-20">
      {/*
      {/* 1. BANNER PRINCIPAL INSTITUCIONAL 
      <div className="relative bg-white/95 backdrop-blur-md rounded-2xl p-6 sm:p-8 border border-gray-200/80 shadow-xs overflow-hidden">
        <div className="absolute -right-10 -bottom-10 opacity-5 text-[#691C32] pointer-events-none">
          <ShieldAlert size={200} />
        </div>

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative z-10">
          <div className="space-y-1.5 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-900 border border-amber-200/80 px-2.5 py-0.5 rounded-md text-[10px] font-bold tracking-widest uppercase">
              <Sparkles size={12} className="text-amber-700" />
              Panel de Control General
            </span>

            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-gray-900 tracking-tight">
              Módulos de Alertas
            </h1>

            <p className="text-xs sm:text-sm text-gray-500 leading-relaxed">
              Selecciona el módulo requerido para iniciar tus operaciones dentro del sistema de administración aduanero y control de reportes CPED.
            </p>
          </div>

          {/* INDICADOR DE ALERTAS ACTIVAS
          <div className="bg-[#691C32] text-white px-6 py-3.5 rounded-xl text-center shadow-md flex flex-col items-center justify-center shrink-0 border border-[#521527]">
            <span className="text-[10px] uppercase font-bold tracking-widest text-white/80 block">
              Alertas Registradas
            </span>
            <span className="text-2xl sm:text-3xl font-extrabold font-mono mt-0.5 block">
              {String(alertasOrdenadas.length).padStart(2, '0')}
            </span>
          </div>
        </div>
      </div>

      {/* 2. MÉTRICAS / STATUS RÁPIDO DEL SISTEMA 
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white/95 backdrop-blur-md p-5 rounded-xl border border-gray-200/80 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
              Perfil
            </span>
            <span className="text-lg font-bold text-gray-800">Administrador</span>
          </div>
          <div className="p-3 bg-slate-50 text-slate-700 rounded-xl border border-slate-200 shrink-0">
            <Database size={20} />
          </div>
        </div>

        <div className="bg-white/95 backdrop-blur-md p-5 rounded-xl border border-gray-200/80 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
              Área
            </span>
            <span className="text-lg font-bold text-gray-800">Tráficos</span>
          </div>
          <div className="p-3 bg-red-50 text-[#691C32] rounded-xl border border-red-100 shrink-0">
            <Layers size={20} />
          </div>
        </div>

        <div className="bg-white/95 backdrop-blur-md p-5 rounded-xl border border-gray-200/80 shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
              Fecha y Hora:
            </span>
            <div className="flex flex-col">
              <span className="text-sm font-extrabold text-gray-800 tracking-tight">
                {formattedDate}
              </span>
              <span className="text-xs font-bold text-emerald-700 font-mono mt-0.5">
                {formattedTime}
              </span>
            </div>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-100 shrink-0">
            <Clock size={20} />
          </div>
        </div>
      </div>

*/}
      {/* 3. GRILLA DE ALERTAS (DATOS.TXT) */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-[#691C32] via-[#8E2946] to-amber-500 w-full" />

        <div className="px-5 py-4 border-b border-gray-200/80 bg-gradient-to-r from-rose-50/40 via-white to-amber-50/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#691C32]/10 border border-[#691C32]/20 flex items-center justify-center text-[#691C32] shrink-0">
              <ShieldAlert size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Registro de Alertas (Datos.txt)
              </h3>
              <p className="text-xs text-gray-500">
                Visualización de registros guardados en el archivo de simulación
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={abrirNuevaAlerta}
            className="bg-[#691C32] hover:bg-[#521527] text-white font-bold text-xs px-4 py-2 rounded-xl transition cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
          >
            <Plus size={14} />
            <span>Nueva Alerta</span>
          </button>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-100/90 border-b border-slate-200 text-slate-800">
                {COLUMNAS.map((col) => (
                  <th
                    key={col.key}
                    className="px-2 py-2.5 font-bold border-r border-slate-200/80 last:border-r-0 select-none leading-tight align-middle"
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className="inline-flex items-center gap-1 hover:text-[#691C32] transition cursor-pointer text-left"
                      >
                        <span>{col.label}</span>
                        <ArrowUpDown
                          size={11}
                          className={
                            sortConfig.key === col.key
                              ? 'text-[#691C32] shrink-0'
                              : 'text-slate-400 shrink-0'
                          }
                        />
                      </button>
                    ) : (
                      <span className="whitespace-nowrap">{col.label}</span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200/70 text-slate-700">
              {alertasOrdenadas.length === 0 ? (
                <tr>
                  <td
                    colSpan={COLUMNAS.length}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    No hay registros en Datos.txt todavía. Crea una alerta para probar.
                  </td>
                </tr>
              ) : (
                alertasOrdenadas.map((fila) => (
                  <tr
                    key={fila.id}
                    className="even:bg-slate-50/55 hover:bg-sky-50/40 transition align-middle"
                  >
                    <td className="px-2 py-2 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md font-mono font-bold text-[10px] bg-[#691C32]/10 text-[#691C32] border border-[#691C32]/20">
                        {fila.num}
                      </span>
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      {renderBadgeTipoAlerta(fila.tipoAlerta)}
                    </td>
                    <td className="px-2 py-2 break-words leading-snug font-medium text-slate-800">
                      {fila.aduana}
                    </td>
                    <td className="px-2 py-2 break-words leading-snug">{fila.area}</td>
                    <td className="px-2 py-2 break-words leading-snug">{fila.riesgo}</td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      {renderBadgeTrafico(fila.trafico)}
                    </td>
                    <td className="px-2 py-2 break-words leading-snug">
                      {fila.usuarioAsignado}
                    </td>
                    <td className="px-2 py-2 font-mono text-[10px] text-slate-600 whitespace-nowrap">
                      {fila.fecAlta}
                    </td>
                    <td className="px-2 py-2 break-words leading-snug">{fila.usuarioApr}</td>
                    <td className="px-2 py-2 font-mono text-[10px] text-slate-600 whitespace-nowrap">
                      {fila.fecApr}
                    </td>
                    <td className="px-2 py-2 break-words leading-snug">{fila.dependencia}</td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-[10px]">
                        <MessageSquare size={11} className="text-slate-500" />
                        <span>{fila.mensajes}</span>
                      </span>
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      {renderBadgeEstado(fila.estado)}
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDecisionAprobacion(fila.id, 'Aprobada')}
                          className="p-1 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition cursor-pointer"
                          title="Aprobar alerta"
                        >
                          <Check size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecisionAprobacion(fila.id, 'Rechazada')}
                          className="p-1 rounded-md bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition cursor-pointer"
                          title="Rechazar alerta"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleToggleCierre(fila.id)}
                        className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-[10px] font-semibold transition cursor-pointer"
                        title={fila.cerrada ? 'Reabrir alerta' : 'Cerrar alerta'}
                      >
                        {fila.cerrada ? <Unlock size={12} /> : <Lock size={12} />}
                        <span>{fila.cerrada ? 'Abrir' : 'Cerrar'}</span>
                      </button>
                    </td>
                    <td className="px-2 py-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => abrirDetallesEnNuevaVentana(fila)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#691C32] hover:bg-[#521527] text-white text-[10px] font-semibold shadow-2xs transition cursor-pointer"
                        title="Abrir detalle de la alerta en una nueva ventana"
                      >
                        <Pencil size={11} />
                        <span>DETALLE</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL ALTA DE NUEVA ALERTA */}
      <Atl_nueva_alerta
        isOpen={modalNuevaAlertaAbierto}
        onClose={() => setModalNuevaAlertaAbierto(false)}
        userData={userData}
        onSaveSuccess={handleGuardarAlerta}
      />
    </div>
  );
}

export default Dashboard;