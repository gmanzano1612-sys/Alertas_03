import React, { useState, useRef, useEffect } from 'react';
import {
  Pencil,
  Save,
  X,
  FileText,
  ClipboardList,
  ShieldAlert,
  Calendar,
  UserCheck,
  MapPin
} from 'lucide-react';
import EditorDescripcion from './EditorDescripcion';
import Atl_nueva_alerta from './Atl_nueva_alerta';

const STORAGE_KEY_HISTORIAL_BD = 'alerta_sim_bd_filas';
const STORAGE_KEY_ALERTA_ACTUAL = 'alerta_detalle_seleccionada';

const DATOS_ESTATICOS = {
  id: '54376',
  direccion_id: '2',
  area_id: '5',
  tipoAlerta: 'DGPEDA',
  tipoRiesgo: 'Seguridad Nacional',
  trafico: 'Terrestre',
  aduana: 'MAZATLÁN, SINALOA',
  puntoTactico: 'No asignado',
  dependencia:
    'Administración Central de Procesamiento Electrónico de Datos Aduaneros',
  usuarioAsignado: 'Luis David Villalobos Ayala',
  estadoAlerta: 'Abierta',
  subtipo_riesgo_id: '3',
  fechaAlta: '15-11-2026 12:27:57.000',
  justificacionHtml: '<p>ioiugiu</p>',
  instruccionesHtml:
    '<p>Instrucciones operativas de ejemplo para el seguimiento de la alerta.</p>'
};

const obtenerParametroIdUrl = () => {
  if (typeof window === 'undefined') return null;

  const searchParams = new URLSearchParams(window.location.search);
  const idSearch = searchParams.get('alertaId') || searchParams.get('id');
  if (idSearch) return idSearch;

  const hash = window.location.hash || '';
  const idxQuery = hash.indexOf('?');
  if (idxQuery !== -1) {
    const hashParams = new URLSearchParams(hash.slice(idxQuery + 1));
    return hashParams.get('alertaId') || hashParams.get('id');
  }

  return null;
};

const buscarAlertaPorIdEnStorage = (idBuscado) => {
  if (!idBuscado || typeof window === 'undefined') return null;
  const target = String(idBuscado).trim();

  try {
    const actualRaw = localStorage.getItem(STORAGE_KEY_ALERTA_ACTUAL);
    if (actualRaw) {
      const actual = JSON.parse(actualRaw);
      const idActual = String(actual?.id ?? actual?.id_alerta ?? actual?.num ?? '').trim();
      if (idActual === target) return actual;
    }
  } catch {
    // Ignora error de lectura
  }

  try {
    const listaRaw = localStorage.getItem(STORAGE_KEY_HISTORIAL_BD);
    if (listaRaw) {
      const lista = JSON.parse(listaRaw);
      if (Array.isArray(lista)) {
        const encontrada = lista.find((item, index) => {
          const candId = String(item?.id ?? item?.id_alerta ?? index + 1).trim();
          const candNum = String(item?.num ?? '').trim();
          return candId === target || candNum === target;
        });
        if (encontrada) return encontrada;
      }
    }
  } catch {
    // Ignora error de lectura
  }

  return null;
};

const construirEstadoDetalle = (fuente) => {
  if (!fuente || typeof fuente !== 'object') {
    return { ...DATOS_ESTATICOS };
  }

  const ref = fuente.catalogo_referencia || {};
  const idValor = fuente.id ?? fuente.id_alerta ?? fuente.num ?? DATOS_ESTATICOS.id;
  const fechaRaw =
    fuente.fechaAlta ?? fuente.fecAlta ?? fuente.fecha_registro ?? DATOS_ESTATICOS.fechaAlta;
  const fechaFormateada =
    typeof fechaRaw === 'string' && fechaRaw.includes('T')
      ? fechaRaw.slice(0, 16).replace('T', ' ')
      : fechaRaw;

  return {
    ...DATOS_ESTATICOS,
    ...fuente,
    id: String(idValor),
    direccion_id: String(
      fuente.direccion_id ?? fuente.id_direccion ?? DATOS_ESTATICOS.direccion_id ?? ''
    ),
    area_id: String(
      fuente.area_id ?? fuente.id_area ?? DATOS_ESTATICOS.area_id ?? ''
    ),
    dependencia_solicitante_id: String(
      fuente.dependencia_solicitante_id ??
        fuente.id_dependencia_solicitante ??
        fuente.dependencia_id ??
        ''
    ),
    tipo_alerta_id: String(
      fuente.tipo_alerta_id ?? fuente.id_tipo_alerta ?? ''
    ),
    tipo_riesgo_id: String(
      fuente.tipo_riesgo_id ?? fuente.id_tipo_riesgo ?? ''
    ),
    subtipo_riesgo_id: String(
      fuente.subtipo_riesgo_id ??
        fuente.id_subtipo_riesgo ??
        DATOS_ESTATICOS.subtipo_riesgo_id ??
        ''
    ),
    aduana_id: String(
      fuente.aduana_id ?? fuente.id_aduana ?? ''
    ),
    punto_tactico_id: String(
      fuente.punto_tactico_id ?? fuente.id_punto_tactico ?? ''
    ),
    tipo_trafico_id: String(
      fuente.tipo_trafico_id ?? fuente.id_tipo_trafico ?? ''
    ),
    tipoAlerta: ref.tipo_alerta ?? fuente.tipoAlerta ?? DATOS_ESTATICOS.tipoAlerta,
    tipoRiesgo:
      ref.tipo_riesgo ??
      fuente.tipoRiesgo ??
      fuente.riesgo ??
      DATOS_ESTATICOS.tipoRiesgo,
    trafico:
      ref.tipo_trafico ??
      fuente.trafico ??
      DATOS_ESTATICOS.trafico,
    aduana: ref.aduana ?? fuente.aduana ?? DATOS_ESTATICOS.aduana,
    puntoTactico:
      ref.punto_tactico ??
      fuente.puntoTactico ??
      DATOS_ESTATICOS.puntoTactico,
    dependencia:
      ref.dependencia ??
      fuente.dependencia ??
      DATOS_ESTATICOS.dependencia,
    usuarioAsignado:
      fuente.usuarioAsignado ??
      fuente.usuario ??
      DATOS_ESTATICOS.usuarioAsignado,
    estadoAlerta:
      fuente.estadoAlerta ??
      fuente.estado ??
      DATOS_ESTATICOS.estadoAlerta,
    fechaAlta: fechaFormateada,
    justificacionHtml:
      fuente.justificacionHtml ??
      fuente.descripcion_html ??
      fuente.descripcion ??
      DATOS_ESTATICOS.justificacionHtml,
    instruccionesHtml:
      fuente.instruccionesHtml ?? DATOS_ESTATICOS.instruccionesHtml
  };
};

const resolverFuenteAlerta = (alertaProp, initialDataProp) => {
  if (alertaProp && typeof alertaProp === 'object') return alertaProp;
  if (initialDataProp && typeof initialDataProp === 'object') return initialDataProp;

  const idUrl = obtenerParametroIdUrl();
  if (idUrl) {
    const encontrada = buscarAlertaPorIdEnStorage(idUrl);
    if (encontrada) return encontrada;
  }

  if (typeof window !== 'undefined') {
    try {
      const actualRaw = localStorage.getItem(STORAGE_KEY_ALERTA_ACTUAL);
      if (actualRaw) return JSON.parse(actualRaw);
    } catch {
      // Ignora error de lectura
    }
  }

  return null;
};

function Alt_Detalle_alerta({
  alerta = null,
  initialData = null,
  userData = null,
  onSaveSuccess = null
}) {
  const [datos, setDatos] = useState(() =>
    construirEstadoDetalle(resolverFuenteAlerta(alerta, initialData))
  );
  const [activeTab, setActiveTab] = useState('justificacion');
  const [editandoJustificacion, setEditandoJustificacion] = useState(false);
  const [editandoInstrucciones, setEditandoInstrucciones] = useState(false);
  const [modalEdicionAbierto, setModalEdicionAbierto] = useState(false);

  const justificacionRef = useRef(null);
  const instruccionesRef = useRef(null);

  useEffect(() => {
    const cargar = () => {
      setDatos(construirEstadoDetalle(resolverFuenteAlerta(alerta, initialData)));
      setEditandoJustificacion(false);
      setEditandoInstrucciones(false);
    };

    cargar();
    window.addEventListener('storage', cargar);
    window.addEventListener('hashchange', cargar);
    return () => {
      window.removeEventListener('storage', cargar);
      window.removeEventListener('hashchange', cargar);
    };
  }, [alerta, initialData]);

  const notificarCambio = (actualizado) => {
    try {
      localStorage.setItem(STORAGE_KEY_ALERTA_ACTUAL, JSON.stringify(actualizado));
    } catch {
      // Ignora error de escritura
    }
    if (typeof onSaveSuccess === 'function') {
      onSaveSuccess(actualizado);
    }
  };

  const guardarJustificacionLocal = () => {
    const html = justificacionRef.current
      ? justificacionRef.current.getHtml()
      : datos.justificacionHtml;
    const actualizado = {
      ...datos,
      justificacionHtml: html,
      descripcion_html: html,
      descripcion: html
    };
    setDatos(actualizado);
    setEditandoJustificacion(false);
    notificarCambio(actualizado);
  };

  const guardarInstruccionesLocal = () => {
    const html = instruccionesRef.current
      ? instruccionesRef.current.getHtml()
      : datos.instruccionesHtml;
    const actualizado = { ...datos, instruccionesHtml: html };
    setDatos(actualizado);
    setEditandoInstrucciones(false);
    notificarCambio(actualizado);
  };

  const handleActualizarDesdeModal = (datosGuardados) => {
    if (!datosGuardados) return;

    const refGuardado = datosGuardados.catalogo_referencia || {};
    const htmlDescripcion =
      datosGuardados.descripcion ??
      datosGuardados.descripcion_html ??
      datos.justificacionHtml;

    const actualizado = {
      ...datos,
      ...datosGuardados,
      usuarioAsignado:
        datosGuardados.usuario ??
        datosGuardados.usuarioAsignado ??
        datos.usuarioAsignado,
      justificacionHtml: htmlDescripcion,
      tipoAlerta:
        refGuardado.tipo_alerta ?? datosGuardados.tipoAlerta ?? datos.tipoAlerta,
      tipoRiesgo:
        refGuardado.tipo_riesgo ?? datosGuardados.tipoRiesgo ?? datos.tipoRiesgo,
      trafico:
        refGuardado.tipo_trafico ?? datosGuardados.trafico ?? datos.trafico,
      aduana: refGuardado.aduana ?? datosGuardados.aduana ?? datos.aduana,
      puntoTactico:
        refGuardado.punto_tactico ??
        datosGuardados.puntoTactico ??
        datos.puntoTactico,
      dependencia:
        refGuardado.dependencia ?? datosGuardados.dependencia ?? datos.dependencia
    };

    setDatos(actualizado);
    notificarCambio(actualizado);
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 rounded-2xl border border-slate-200/90 bg-white/95 p-5 sm:p-7 text-slate-900 shadow-xs">
      {/* CABECERA PRINCIPAL */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center rounded-md bg-[#691C32] px-2.5 py-1 text-xs font-semibold tracking-wide text-white shadow-2xs">
              ALERTA #{datos.id}
            </span>
            <h1 className="text-lg sm:text-2xl font-semibold tracking-tight text-slate-900">
              Datos Generales de Alerta
            </h1>
          </div>
          <p className="text-xs text-slate-500">
            Consulta y administración de información general, justificación e instrucciones operativas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            {datos.estadoAlerta}
          </span>
        </div>
      </div>

      {/* CARD 1: DATOS GENERALES */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-white">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#691C32]" />
            <h2 className="text-sm font-semibold text-slate-900">
              Resumen de Datos Generales
            </h2>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[960px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-medium text-slate-500">
                <th className="py-3 px-4">Tipo de Alerta</th>
                <th className="py-3 px-4">Tipo de Riesgo</th>
                <th className="py-3 px-4">Tráfico</th>
                <th className="py-3 px-4">Aduana</th>
                <th className="py-3 px-4">Pt. Táctico</th>
                <th className="py-3 px-4">Dependencia</th>
                <th className="py-3 px-4">Usuario Asignado</th>
                <th className="py-3 px-4">Estado Alerta</th>
                <th className="py-3 px-4">Fecha Alta</th>
                <th className="py-3 px-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              <tr className="hover:bg-slate-50/70 transition-colors">
                <td className="py-3.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                  {datos.tipoAlerta}
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                    {datos.tipoRiesgo}
                  </span>
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <span className="inline-flex items-center rounded-md border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700">
                    {datos.trafico}
                  </span>
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 text-slate-700">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {datos.aduana}
                  </span>
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap text-slate-500">
                  {datos.puntoTactico || '—'}
                </td>
                <td className="py-3.5 px-4 max-w-xs leading-snug text-slate-700">
                  {datos.dependencia}
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                    {datos.usuarioAsignado}
                  </span>
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    {datos.estadoAlerta}
                  </span>
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {datos.fechaAlta}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setModalEdicionAbierto(true)}
                    title="Editar datos generales"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#691C32] text-white shadow-2xs hover:bg-[#531527] transition cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* CARD 2: PESTAÑAS JUSTIFICACIÓN DE ALERTA / INSTRUCCIONES */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50/60 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            className="inline-flex h-9 items-center rounded-lg bg-slate-100 p-1 text-slate-600"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'justificacion'}
              onClick={() => setActiveTab('justificacion')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'justificacion'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Justificación de Alerta</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'instrucciones'}
              onClick={() => setActiveTab('instrucciones')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                activeTab === 'instrucciones'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>Instrucciones</span>
            </button>
          </div>
        </div>

        <div className="p-5">
          {activeTab === 'justificacion' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Justificación de la Alerta
                  </h3>
                  <p className="text-xs text-slate-500">
                    Detalle narrativo y sustento de la alerta registrada.
                  </p>
                </div>
              </div>

              {!editandoJustificacion ? (
                <div className="space-y-4">
                  <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 min-h-[84px] text-xs sm:text-sm text-slate-700 leading-relaxed">
                    <div dangerouslySetInnerHTML={{ __html: datos.justificacionHtml }} />
                  </div>

                  <div className="flex justify-start">
                    <button
                      type="button"
                      onClick={() => setEditandoJustificacion(true)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#691C32] px-3.5 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#531527] transition cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Editar</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <EditorDescripcion
                    ref={justificacionRef}
                    initialHtml={datos.justificacionHtml}
                    label="Editar Justificación de la Alerta"
                  />
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditandoJustificacion(false)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 transition cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Cancelar</span>
                    </button>
                    <button
                      type="button"
                      onClick={guardarJustificacionLocal}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#691C32] px-4 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#531527] transition cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Guardar</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'instrucciones' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Instrucciones
                  </h3>
                  <p className="text-xs text-slate-500">
                    Indicaciones y acciones recomendadas para la operación.
                  </p>
                </div>
              </div>

              {!editandoInstrucciones ? (
                <div className="space-y-4">
                  <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 min-h-[84px] text-xs sm:text-sm text-slate-700 leading-relaxed">
                    <div dangerouslySetInnerHTML={{ __html: datos.instruccionesHtml }} />
                  </div>

                  <div className="flex justify-start">
                    <button
                      type="button"
                      onClick={() => setEditandoInstrucciones(true)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#691C32] px-3.5 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#531527] transition cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Editar</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <EditorDescripcion
                    ref={instruccionesRef}
                    initialHtml={datos.instruccionesHtml}
                    label="Editar Instrucciones"
                  />
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditandoInstrucciones(false)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 transition cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Cancelar</span>
                    </button>
                    <button
                      type="button"
                      onClick={guardarInstruccionesLocal}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#691C32] px-4 py-2 text-xs font-medium text-white shadow-2xs hover:bg-[#531527] transition cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Guardar</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* MODAL DE EDICIÓN REUTILIZANDO ATL_NUEVA_ALERTA */}
      <Atl_nueva_alerta
        isOpen={modalEdicionAbierto}
        onClose={() => setModalEdicionAbierto(false)}
        initialData={datos}
        userData={userData}
        onSaveSuccess={handleActualizarDesdeModal}
      />
    </div>
  );
}

export default Alt_Detalle_alerta;