import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Pencil,
  Save,
  X,
  FileText,
  ClipboardList,
  ShieldAlert,
  Calendar,
  UserCheck,
  MapPin,
  Paperclip,
  ExternalLink,
  Sparkles,
  Download
} from 'lucide-react';
import EditorDescripcion from './EditorDescripcion';
import Atl_nueva_alerta from './Atl_nueva_alerta';
import {
  ARCHIVOS_UPLOAD_ENDPOINT,
  CargadorArchivos,
  CARPETAS_ARCHIVOS,
  VisorDocumentos,
  construirRutaDestinoServidor,
  normalizarCarpetaDestino
} from './Carga_Archivos';
import { formService } from '../services/formService';

const STORAGE_KEY_HISTORIAL_BD = 'alerta_sim_bd_filas';
const STORAGE_KEY_ALERTA_ACTUAL = 'alerta_detalle_seleccionada';
const TABLA_PLANTILLAS_JUSTIFICACION = 'alt_cat_plantillas';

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
    '<p>Instrucciones operativas de ejemplo para el seguimiento de la alerta.</p>',
  archivos: []
};

const normalizarTextoComparacion = (valor = '') =>
  String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

const textoPlantillaAHtml = (texto = '') => {
  const limpio = String(texto || '').trim();
  if (!limpio) return '<p></p>';
  if (/^<(p|div|ul|ol|h[1-6]|blockquote)\b/i.test(limpio)) {
    return limpio;
  }
  return limpio
    .split(/\n{2,}|\r\n\r\n/)
    .map((bloque) => `<p>${bloque.replace(/\n/g, '<br />')}</p>`)
    .join('');
};

const resolverBaseApiArchivos = () => {
  const raw =
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ARCHIVOS_UPLOAD_URL) ||
    (typeof window !== 'undefined' && window.__ALERTA_UPLOAD_URL__) ||
    ARCHIVOS_UPLOAD_ENDPOINT ||
    '';

  if (typeof raw === 'string' && /^https?:\/\//i.test(raw)) {
    return raw.replace(/\/api\/alertas\/archivos\/?$/i, '');
  }
  return typeof window !== 'undefined' ? window.location.origin : '';
};

const resolverUrlPublicaArchivo = (archivo, alertaId) => {
  if (!archivo || typeof archivo !== 'object') return null;

  const candidata =
    archivo.urlPublica ||
    archivo.url ||
    archivo.fileUrl ||
    archivo.fullUrl ||
    null;

  if (candidata) {
    if (/^(https?:\/\/|blob:|data:)/i.test(candidata)) return candidata;
    const base = resolverBaseApiArchivos();
    const ruta = candidata.startsWith('/') ? candidata : `/${candidata}`;
    return `${base}${ruta}`;
  }

  const carpeta = normalizarCarpetaDestino(
    archivo.carpetaDestino || CARPETAS_ARCHIVOS.anexos
  );
  const rel =
    archivo.rutaRelativa ||
    (archivo.nombre
      ? `${carpeta}/alerta_${String(alertaId || 'sin_id')}/${archivo.nombre}`
      : null);

  if (!rel) return null;
  const base = resolverBaseApiArchivos();
  return `${base}/archivos/${String(rel).replace(/^\/+/, '')}`;
};

const normalizarArchivoAlerta = (archivo, alertaId) => {
  const carpeta = normalizarCarpetaDestino(
    archivo?.carpetaDestino || CARPETAS_ARCHIVOS.anexos
  );
  const nombreFinal = archivo?.nombre || archivo?.name || 'archivo';
  const nombreOriginal = archivo?.nombreOriginal || nombreFinal;
  const urlResuelta = resolverUrlPublicaArchivo(archivo, alertaId);

  return {
    ...archivo,
    nombre: nombreFinal,
    nombreOriginal,
    carpetaDestino: carpeta,
    rutaRelativa:
      archivo?.rutaRelativa ||
      `${carpeta}/alerta_${String(alertaId || 'sin_id')}/${nombreFinal}`,
    rutaServidor:
      archivo?.rutaServidor ||
      construirRutaDestinoServidor(carpeta, alertaId, nombreFinal),
    urlPublica: urlResuelta,
    url: urlResuelta
  };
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
  const idValor = String(fuente.id ?? fuente.id_alerta ?? fuente.num ?? DATOS_ESTATICOS.id);
  const fechaRaw =
    fuente.fechaAlta ?? fuente.fecAlta ?? fuente.fecha_registro ?? DATOS_ESTATICOS.fechaAlta;
  const fechaFormateada =
    typeof fechaRaw === 'string' && fechaRaw.includes('T')
      ? fechaRaw.slice(0, 16).replace('T', ' ')
      : fechaRaw;

  return {
    ...DATOS_ESTATICOS,
    ...fuente,
    id: idValor,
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
      fuente.instruccionesHtml ?? DATOS_ESTATICOS.instruccionesHtml,
    archivos: Array.isArray(fuente.archivos)
      ? fuente.archivos.map((arch) => normalizarArchivoAlerta(arch, idValor))
      : []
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

const renderBadgeEstadoDetalle = (estado) => {
  const norm = String(estado || '').toLowerCase();
  if (norm.includes('rechaz')) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap">
        {estado}
      </span>
    );
  }
  if (norm.includes('cerr')) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-700 border border-gray-200 whitespace-nowrap">
        {estado}
      </span>
    );
  }
  if (norm.includes('pend')) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
        {estado}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
      {estado || 'Abierta'}
    </span>
  );
};

function Alt_Detalle_alerta({
  alerta = null,
  initialData = null,
  userData = null,
  onSaveSuccess = null,
  onBack = null
}) {
  const [datos, setDatos] = useState(() =>
    construirEstadoDetalle(resolverFuenteAlerta(alerta, initialData))
  );
  const [activeTab, setActiveTab] = useState('justificacion');
  const [editandoJustificacion, setEditandoJustificacion] = useState(false);
  const [editandoInstrucciones, setEditandoInstrucciones] = useState(false);
  const [plantillasJustificacion, setPlantillasJustificacion] = useState([]);
  const [cargandoPlantillas, setCargandoPlantillas] = useState(false);
  const [errorPlantillas, setErrorPlantillas] = useState('');
  const [tipoRiesgoFiltro, setTipoRiesgoFiltro] = useState('');
  const [plantillaSeleccionadaId, setPlantillaSeleccionadaId] = useState('');
  const [editorJustificacionKey, setEditorJustificacionKey] = useState(0);
  const [modalEdicionAbierto, setModalEdicionAbierto] = useState(false);
  const [resetArchivosKey, setResetArchivosKey] = useState(0);

  const justificacionRef = useRef(null);
  const instruccionesRef = useRef(null);
  const urlsGeneradasRef = useRef(new Set());

  const areaUsuarioPerfil = useMemo(() => {
    const fuentesCandidatas = [userData];

    if (typeof window !== 'undefined') {
      const clavesStorage = ['usuario_perfil', 'userData', 'usuario', 'sesion_usuario'];
      for (const clave of clavesStorage) {
        try {
          const raw = localStorage.getItem(clave);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              fuentesCandidatas.push(
                parsed.userData || parsed.usuario || parsed.perfil || parsed
              );
            }
          }
        } catch {
          // Ignora error de lectura en storage
        }
      }
    }

    for (const fuente of fuentesCandidatas) {
      if (!fuente || typeof fuente !== 'object') continue;
      const perfil =
        fuente.perfil && typeof fuente.perfil === 'object' ? fuente.perfil : fuente;

      const id = String(
        perfil.area_id ??
          perfil.id_area ??
          fuente.area_id ??
          fuente.id_area ??
          ''
      ).trim();

      const nombre = String(
        perfil.area_nombre ??
          perfil.nombre_area ??
          (typeof perfil.area === 'string'
            ? perfil.area
            : perfil.area?.nombre ?? perfil.area?.label ?? '') ??
          fuente.area_nombre ??
          fuente.nombre_area ??
          (typeof fuente.area === 'string'
            ? fuente.area
            : fuente.area?.nombre ?? fuente.area?.label ?? '') ??
          ''
      ).trim();

      if (id || nombre) {
        return {
          id,
          nombre,
          nombreNorm: normalizarTextoComparacion(nombre)
        };
      }
    }

    return { id: '', nombre: '', nombreNorm: '' };
  }, [userData]);

  const cargarPlantillasJustificacion = useCallback(async () => {
    setCargandoPlantillas(true);
    setErrorPlantillas('');
    try {
      const filas = await formService.getCatalogo(
        TABLA_PLANTILLAS_JUSTIFICACION,
        200
      );
      const normalizadas = Array.isArray(filas)
        ? filas.map((item, idx) => ({
            id_plantilla: String(item.id_plantilla ?? item.id ?? idx + 1),
            area_id: String(item.area_id ?? item.id_area ?? '').trim(),
            area_nombre: String(
              item.area_nombre ?? item.nombre_area ?? item.area ?? ''
            ).trim(),
            modulo: String(item.modulo ?? ''),
            tipo_alerta: String(item.tipo_alerta ?? ''),
            riesgo_asociado: String(
              item.riesgo_asociado ?? item.tipo_riesgo ?? item.tipoRiesgo ?? ''
            ).trim(),
            subriesgo_asociado: String(item.subriesgo_asociado ?? ''),
            nombre_plantilla: String(
              item.nombre_plantilla ?? item.nombre ?? `Plantilla #${idx + 1}`
            ),
            texto_justificacion: String(
              item.texto_justificacion ?? item.texto ?? item.justificacion ?? ''
            )
          }))
        : [];
      setPlantillasJustificacion(normalizadas);
    } catch (error) {
      setErrorPlantillas(
        error?.message || 'No se pudieron consultar las plantillas de justificación.'
      );
      setPlantillasJustificacion([]);
    } finally {
      setCargandoPlantillas(false);
    }
  }, []);

  useEffect(() => {
    if (
      editandoJustificacion &&
      plantillasJustificacion.length === 0 &&
      !cargandoPlantillas
    ) {
      cargarPlantillasJustificacion();
    }
  }, [
    editandoJustificacion,
    plantillasJustificacion.length,
    cargandoPlantillas,
    cargarPlantillasJustificacion
  ]);

  const plantillasPorAreaUsuario = useMemo(() => {
    const tieneFiltroId = Boolean(areaUsuarioPerfil.id);
    const tieneFiltroNombre = Boolean(areaUsuarioPerfil.nombreNorm);

    if (!tieneFiltroId && !tieneFiltroNombre) {
      return plantillasJustificacion;
    }

    return plantillasJustificacion.filter((pl) => {
      const plAreaId = String(pl.area_id || '').trim();
      const plAreaNorm = normalizarTextoComparacion(pl.area_nombre);

      if (!plAreaId && !plAreaNorm) return true;

      const coincideId = tieneFiltroId && plAreaId && plAreaId === areaUsuarioPerfil.id;
      const coincideNombre =
        tieneFiltroNombre && plAreaNorm && plAreaNorm === areaUsuarioPerfil.nombreNorm;

      return coincideId || coincideNombre;
    });
  }, [plantillasJustificacion, areaUsuarioPerfil]);

  const tiposRiesgoDisponibles = useMemo(() => {
    const mapaRiesgos = new Map();

    plantillasPorAreaUsuario.forEach((pl) => {
      const riesgo = String(pl.riesgo_asociado || '').trim();
      const clave = normalizarTextoComparacion(riesgo);
      if (clave && !mapaRiesgos.has(clave)) {
        mapaRiesgos.set(clave, riesgo);
      }
    });

    return Array.from(mapaRiesgos.values()).sort((a, b) =>
      a.localeCompare(b, 'es', { sensitivity: 'base' })
    );
  }, [plantillasPorAreaUsuario]);

  useEffect(() => {
    if (!editandoJustificacion) return;
    if (tiposRiesgoDisponibles.length === 0) {
      setTipoRiesgoFiltro('');
      setPlantillaSeleccionadaId('');
      return;
    }

    const riesgoAlertaNorm = normalizarTextoComparacion(datos.tipoRiesgo);
    const coincideAlerta = tiposRiesgoDisponibles.find(
      (r) => normalizarTextoComparacion(r) === riesgoAlertaNorm
    );
    const riesgoInicial = coincideAlerta || tiposRiesgoDisponibles[0];

    setTipoRiesgoFiltro((prev) => {
      const prevValido = tiposRiesgoDisponibles.some(
        (r) => normalizarTextoComparacion(r) === normalizarTextoComparacion(prev)
      );
      return prevValido ? prev : riesgoInicial;
    });
  }, [editandoJustificacion, tiposRiesgoDisponibles, datos.tipoRiesgo]);

  const plantillasFiltradas = useMemo(() => {
    const tipoActual = String(datos.tipoAlerta || '').trim().toLowerCase();
    const traficoActual = String(datos.trafico || '').trim().toLowerCase();
    const riesgoFiltroNorm = normalizarTextoComparacion(tipoRiesgoFiltro);

    const filtradas = plantillasPorAreaUsuario.filter((pl) => {
      if (!riesgoFiltroNorm) return true;
      return normalizarTextoComparacion(pl.riesgo_asociado) === riesgoFiltroNorm;
    });

    return filtradas.sort((a, b) => {
      const scoreA =
        (tipoActual && a.tipo_alerta.toLowerCase() === tipoActual ? 4 : 0) +
        (traficoActual && a.modulo.toLowerCase().includes(traficoActual) ? 1 : 0);
      const scoreB =
        (tipoActual && b.tipo_alerta.toLowerCase() === tipoActual ? 4 : 0) +
        (traficoActual && b.modulo.toLowerCase().includes(traficoActual) ? 1 : 0);
      return scoreB - scoreA;
    });
  }, [plantillasPorAreaUsuario, tipoRiesgoFiltro, datos.tipoAlerta, datos.trafico]);

  useEffect(() => {
    if (!plantillaSeleccionadaId) return;
    const sigueDisponible = plantillasFiltradas.some(
      (p) => String(p.id_plantilla) === String(plantillaSeleccionadaId)
    );
    if (!sigueDisponible) {
      setPlantillaSeleccionadaId('');
    }
  }, [plantillasFiltradas, plantillaSeleccionadaId]);

  const plantillaSeleccionada = useMemo(
    () =>
      plantillasFiltradas.find(
        (p) => String(p.id_plantilla) === String(plantillaSeleccionadaId)
      ) || null,
    [plantillasFiltradas, plantillaSeleccionadaId]
  );

  const aplicarPlantillaEnEditor = (plantillaObj) => {
    if (!plantillaObj) return;
    const htmlNuevo = textoPlantillaAHtml(plantillaObj.texto_justificacion);
    setDatos((prev) => ({
      ...prev,
      justificacionHtml: htmlNuevo
    }));
    setEditorJustificacionKey((k) => k + 1);
  };

  const limpiarUrlsTemporales = useCallback(() => {
    urlsGeneradasRef.current.forEach((url) => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignora error al revocar
      }
    });
    urlsGeneradasRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      limpiarUrlsTemporales();
    };
  }, [limpiarUrlsTemporales]);

  useEffect(() => {
    const cargar = () => {
      setDatos(construirEstadoDetalle(resolverFuenteAlerta(alerta, initialData)));
      setEditandoJustificacion(false);
      setEditandoInstrucciones(false);
      setTipoRiesgoFiltro('');
      setPlantillaSeleccionadaId('');
      setResetArchivosKey((k) => k + 1);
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
      const serializable = {
        ...actualizado,
        archivos: Array.isArray(actualizado.archivos)
          ? actualizado.archivos.map(
              ({
                thumbnailUrl,
                fullUrl,
                fileUrl,
                blobOptimizado,
                archivoOriginal,
                ...rest
              }) => rest
            )
          : []
      };
      localStorage.setItem(STORAGE_KEY_ALERTA_ACTUAL, JSON.stringify(serializable));
    } catch {
      // Ignora error de escritura
    }
    if (typeof onSaveSuccess === 'function') {
      onSaveSuccess(actualizado);
    }
  };

  const irAlDashboardYcerrar = () => {
    const dashboardUrl = `${window.location.origin}${window.location.pathname}`;

    try {
      window.history.replaceState({}, '', '/');
    } catch {
      // Ignora error de historial
    }

    if (window.opener && !window.opener.closed) {
      try {
        window.opener.location.href = dashboardUrl;
        window.opener.focus();
      } catch {
        // Ignora restricción cross-origin
      }
    }

    window.close();

    setTimeout(() => {
      if (typeof onBack === 'function') {
        onBack();
      }
      if (!window.closed) {
        window.location.replace(dashboardUrl);
      }
    }, 120);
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
        refGuardado.dependencia ?? datosGuardados.dependencia ?? datos.dependencia,
      archivos: Array.isArray(datosGuardados.archivos)
        ? datosGuardados.archivos.map((arch) => normalizarArchivoAlerta(arch, datos.id))
        : datos.archivos
    };

    setDatos(actualizado);
    notificarCambio(actualizado);
  };

  const handleArchivosSubidos = (loteFinal) => {
    if (!Array.isArray(loteFinal) || loteFinal.length === 0) return;
    setDatos((prev) => {
      const normalizados = loteFinal.map((arch) => normalizarArchivoAlerta(arch, prev.id));
      const actualizado = {
        ...prev,
        archivos: [...(prev.archivos || []), ...normalizados]
      };
      notificarCambio(actualizado);
      return actualizado;
    });
  };

  const eliminarArchivoAdjunto = async (archivo) => {
    if (!archivo) return;

    if (archivo.guardadoEnServidor && (archivo.rutaRelativa || archivo.rutaServidor)) {
      try {
        await fetch(ARCHIVOS_UPLOAD_ENDPOINT, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            alertaId: String(datos.id),
            archivoId: archivo.id,
            carpetaDestino: normalizarCarpetaDestino(archivo.carpetaDestino),
            rutaRelativa: archivo.rutaRelativa,
            rutaServidor: archivo.rutaServidor
          })
        });
      } catch {
        // Continúa eliminando de la vista local
      }
    }

    [archivo.thumbnailUrl, archivo.fullUrl, archivo.fileUrl].forEach((url) => {
      if (!url) return;
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignora error al revocar
      }
      urlsGeneradasRef.current.delete(url);
    });

    const filtrados = (datos.archivos || []).filter((item) => item.id !== archivo.id);
    const actualizado = { ...datos, archivos: filtrados };
    setDatos(actualizado);
    notificarCambio(actualizado);
  };

  const archivosNormalizados = useMemo(
    () => (datos.archivos || []).map((arch) => normalizarArchivoAlerta(arch, datos.id)),
    [datos.archivos, datos.id]
  );

  return (
    <div className="w-full max-w-none space-y-5 pb-16 text-gray-900">
      {/* CABECERA PRINCIPAL */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-[#691C32] via-[#8E2946] to-amber-500 w-full" />

        <div className="px-5 py-4 bg-gradient-to-r from-rose-50/40 via-white to-amber-50/30 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start sm:items-center gap-3">
            <span className="inline-flex items-center rounded-md bg-[#691C32] px-2.5 py-1 text-xs font-mono font-bold tracking-wide text-white shadow-2xs shrink-0">
              ALERTA #{datos.id}
            </span>
            <div className="space-y-0.5">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-gray-900 leading-tight">
                Datos Generales de Alerta
              </h1>
              <p className="text-xs text-gray-500">
                Consulta y administración de información general, justificación e instrucciones operativas.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {datos.estadoAlerta}
            </span>

            <button
              type="button"
              onClick={irAlDashboardYcerrar}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#691C32] hover:bg-[#521527] text-white font-bold text-xs px-3.5 py-2 transition cursor-pointer shadow-xs"
              title="Cerrar ventana e ir al Dashboard"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Cerrar y ir al Dashboard</span>
            </button>
          </div>
        </div>
      </div>

      {/* CARD 1: DATOS GENERALES */}
      <section className="bg-white/95 backdrop-blur-md rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-[#691C32] via-[#8E2946] to-amber-500 w-full" />

        <div className="px-5 py-3.5 border-b border-gray-200/80 bg-gradient-to-r from-rose-50/40 via-white to-amber-50/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#691C32]/10 border border-[#691C32]/20 flex items-center justify-center text-[#691C32] shrink-0">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-bold text-gray-900">
              Resumen de Datos Generales
            </h2>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="bg-gradient-to-r from-[#691C32]/[0.07] via-rose-50/60 to-amber-50/50 border-b border-[#691C32]/20 text-[#4E232E]">
                <th className="px-2 py-2.5 font-bold border-r border-rose-900/10 whitespace-nowrap">
                  Tipo de Alerta
                </th>
                <th className="px-2 py-2.5 font-bold border-r border-rose-900/10 whitespace-nowrap">
                  Tipo de Riesgo
                </th>
                <th className="px-2 py-2.5 font-bold border-r border-rose-900/10 whitespace-nowrap">
                  Tráfico
                </th>
                <th className="px-2 py-2.5 font-bold border-r border-rose-900/10 whitespace-nowrap">
                  Aduana
                </th>
                <th className="px-2 py-2.5 font-bold border-r border-rose-900/10 whitespace-nowrap">
                  Pt. Táctico
                </th>
                <th className="px-2 py-2.5 font-bold border-r border-rose-900/10 whitespace-nowrap">
                  Dependencia
                </th>
                <th className="px-2 py-2.5 font-bold border-r border-rose-900/10 whitespace-nowrap">
                  Usuario Asignado
                </th>
                <th className="px-2 py-2.5 font-bold border-r border-rose-900/10 whitespace-nowrap">
                  Estado Alerta
                </th>
                <th className="px-2 py-2.5 font-bold border-r border-rose-900/10 whitespace-nowrap">
                  Fecha Alta
                </th>
                <th className="px-2 py-2.5 font-bold last:border-r-0 text-right whitespace-nowrap">
                  Acción
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/70 text-gray-700">
              <tr className="even:bg-slate-50/65 hover:bg-rose-50/45 transition align-middle">
                <td className="px-2 py-2 whitespace-nowrap">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-800 border border-slate-200 whitespace-nowrap">
                    {datos.tipoAlerta}
                  </span>
                </td>
                <td className="px-2 py-2 break-words leading-snug">
                  <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-800">
                    {datos.tipoRiesgo}
                  </span>
                </td>
                <td className="px-2 py-2 whitespace-nowrap">
                  <span className="inline-flex items-center rounded-md border border-sky-200/80 bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-800 whitespace-nowrap">
                    {datos.trafico}
                  </span>
                </td>
                <td className="px-2 py-2 break-words leading-snug font-medium text-gray-800">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-gray-400 shrink-0" />
                    <span>{datos.aduana}</span>
                  </span>
                </td>
                <td className="px-2 py-2 whitespace-nowrap text-gray-500">
                  {datos.puntoTactico || '—'}
                </td>
                <td className="px-2 py-2 break-words leading-snug text-gray-700">
                  {datos.dependencia}
                </td>
                <td className="px-2 py-2 break-words leading-snug text-gray-700">
                  <span className="inline-flex items-center gap-1">
                    <UserCheck className="h-3 w-3 text-gray-400 shrink-0" />
                    <span>{datos.usuarioAsignado}</span>
                  </span>
                </td>
                <td className="px-2 py-2 whitespace-nowrap">
                  {renderBadgeEstadoDetalle(datos.estadoAlerta)}
                </td>
                <td className="px-2 py-2 whitespace-nowrap font-mono text-[10px] text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-slate-400 shrink-0" />
                    <span>{datos.fechaAlta}</span>
                  </span>
                </td>
                <td className="px-2 py-2 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => setModalEdicionAbierto(true)}
                    title="Editar datos generales"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#691C32] hover:bg-[#521527] text-white text-[10px] font-semibold shadow-2xs transition cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Editar</span>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* CARD 2: PESTAÑAS JUSTIFICACIÓN DE ALERTA / INSTRUCCIONES */}
      <section className="bg-white/95 backdrop-blur-md rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden">
        <div className="border-b border-gray-200/80 bg-slate-50/70 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            className="inline-flex h-9 items-center rounded-lg bg-slate-200/70 p-1 text-slate-700"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'justificacion'}
              onClick={() => setActiveTab('justificacion')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'justificacion'
                  ? 'bg-[#691C32] text-white shadow-2xs'
                  : 'text-slate-700 hover:text-gray-900'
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
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'instrucciones'
                  ? 'bg-[#691C32] text-white shadow-2xs'
                  : 'text-slate-700 hover:text-gray-900'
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
              <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Justificación de la Alerta
                  </h3>
                  <p className="text-xs text-gray-500">
                    Detalle narrativo y sustento de la alerta registrada.
                  </p>
                </div>
              </div>

              {!editandoJustificacion ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-gray-200/80 bg-slate-50/55 p-4 min-h-[84px] text-xs text-gray-700 leading-relaxed break-words overflow-x-hidden">
                    <div
                      className="break-words [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-1.5 [&_li]:my-0.5"
                      dangerouslySetInnerHTML={{ __html: datos.justificacionHtml }}
                    />
                  </div>

                  <div className="flex justify-start">
                    <button
                      type="button"
                      onClick={() => setEditandoJustificacion(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#691C32] px-3.5 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[#521527] transition cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Editar</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* BARRA DE PLANTILLAS FILTRADAS POR ÁREA Y TIPO DE RIESGO */}
                  <div className="rounded-xl border border-rose-200/80 bg-rose-50/35 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#4E232E]">
                        <Sparkles className="h-3.5 w-3.5 text-[#691C32]" />
                        <span>Plantillas de Justificación Precargadas</span>
                        {(areaUsuarioPerfil.nombre || areaUsuarioPerfil.id) && (
                          <span className="ml-1 inline-flex items-center rounded-md bg-white border border-rose-200 px-2 py-0.5 text-[10px] font-semibold text-[#691C32]">
                            Área: {areaUsuarioPerfil.nombre || `ID ${areaUsuarioPerfil.id}`}
                          </span>
                        )}
                      </div>
                      {cargandoPlantillas && (
                        <span className="text-[11px] text-gray-500">
                          Consultando plantillas...
                        </span>
                      )}
                    </div>

                    {errorPlantillas && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                        <span>{errorPlantillas}</span>
                        <button
                          type="button"
                          onClick={cargarPlantillasJustificacion}
                          className="font-semibold underline cursor-pointer"
                        >
                          Reintentar
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <div className="sm:col-span-4">
                        <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                          Tipo de Riesgo
                        </label>
                        <select
                          value={tipoRiesgoFiltro}
                          onChange={(e) => {
                            setTipoRiesgoFiltro(e.target.value);
                            setPlantillaSeleccionadaId('');
                          }}
                          disabled={cargandoPlantillas || tiposRiesgoDisponibles.length === 0}
                          className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 focus:border-[#691C32] focus:outline-none disabled:opacity-60 cursor-pointer"
                        >
                          {tiposRiesgoDisponibles.length > 0 ? (
                            tiposRiesgoDisponibles.map((riesgo) => (
                              <option key={riesgo} value={riesgo}>
                                {riesgo}
                              </option>
                            ))
                          ) : (
                            <option value="">Sin tipos de riesgo en tu área</option>
                          )}
                        </select>
                      </div>

                      <div className="sm:col-span-8">
                        <label className="block text-[10px] font-bold text-gray-600 uppercase tracking-wider mb-1">
                          Plantilla Relacionada
                        </label>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <select
                            value={plantillaSeleccionadaId}
                            onChange={(e) => {
                              const idSel = e.target.value;
                              setPlantillaSeleccionadaId(idSel);
                              const encontrada = plantillasFiltradas.find(
                                (p) => String(p.id_plantilla) === String(idSel)
                              );
                              if (encontrada) {
                                aplicarPlantillaEnEditor(encontrada);
                              }
                            }}
                            disabled={cargandoPlantillas || plantillasFiltradas.length === 0}
                            className="flex-1 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 focus:border-[#691C32] focus:outline-none disabled:opacity-60 cursor-pointer"
                          >
                            <option value="">
                              {plantillasFiltradas.length > 0
                                ? 'Selecciona una plantilla relacionada...'
                                : 'Sin plantillas para este tipo de riesgo'}
                            </option>
                            {plantillasFiltradas.map((pl) => (
                              <option key={pl.id_plantilla} value={pl.id_plantilla}>
                                {pl.nombre_plantilla}
                                {pl.modulo ? ` · ${pl.modulo}` : ''}
                                {pl.tipo_alerta ? ` (${pl.tipo_alerta})` : ''}
                              </option>
                            ))}
                          </select>

                          {plantillaSeleccionada && (
                            <button
                              type="button"
                              onClick={() => aplicarPlantillaEnEditor(plantillaSeleccionada)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#691C32]/30 bg-white hover:bg-rose-50 text-[#691C32] font-semibold text-xs px-3 py-2 transition cursor-pointer shrink-0"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>Reemplazar con plantilla</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <EditorDescripcion
                    key={`justificacion-editor-${editorJustificacionKey}`}
                    ref={justificacionRef}
                    initialHtml={datos.justificacionHtml}
                    label="Editar Justificación de la Alerta"
                  />
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditandoJustificacion(false);
                        setTipoRiesgoFiltro('');
                        setPlantillaSeleccionadaId('');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 shadow-2xs hover:bg-gray-50 transition cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Cancelar</span>
                    </button>
                    <button
                      type="button"
                      onClick={guardarJustificacionLocal}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#691C32] px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[#521527] transition cursor-pointer"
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
              <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Instrucciones
                  </h3>
                  <p className="text-xs text-gray-500">
                    Indicaciones y acciones recomendadas para la operación.
                  </p>
                </div>
              </div>

              {!editandoInstrucciones ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-gray-200/80 bg-slate-50/55 p-4 min-h-[84px] text-xs text-gray-700 leading-relaxed break-words overflow-x-hidden">
                    <div
                      className="break-words [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-1.5 [&_li]:my-0.5"
                      dangerouslySetInnerHTML={{ __html: datos.instruccionesHtml }}
                    />
                  </div>
                  <div className="flex justify-start">
                    <button
                      type="button"
                      onClick={() => setEditandoInstrucciones(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#691C32] px-3.5 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[#521527] transition cursor-pointer"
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 shadow-2xs hover:bg-gray-50 transition cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Cancelar</span>
                    </button>
                    <button
                      type="button"
                      onClick={guardarInstruccionesLocal}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#691C32] px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-[#521527] transition cursor-pointer"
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

      {/* CARD 3: CARGA DE ARCHIVOS ADJUNTOS, CARRUSEL DE IMÁGENES Y VISOR */}
      <section className="bg-white/95 backdrop-blur-md rounded-2xl border border-gray-200/90 shadow-xs overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-[#691C32] via-[#8E2946] to-amber-500 w-full" />

        <div className="px-5 py-3.5 border-b border-gray-200/80 bg-gradient-to-r from-rose-50/40 via-white to-amber-50/30 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#691C32]/10 border border-[#691C32]/20 flex items-center justify-center text-[#691C32] shrink-0">
            <Paperclip className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-gray-900">
              Archivos Adjuntos de la Alerta
            </h2>
            <p className="text-xs text-gray-500">
              Carga, carrusel de imágenes y visor documental reutilizable.
            </p>
          </div>
        </div>

        <div className="p-5 space-y-5">
          <CargadorArchivos
            entidadId={datos.id}
            uploadUrl={ARCHIVOS_UPLOAD_ENDPOINT}
            resetKey={resetArchivosKey}
            onUrlsGeneradas={(url) => urlsGeneradasRef.current.add(url)}
            onArchivosSubidos={handleArchivosSubidos}
          />
{/*
          {archivosNormalizados.length > 0 && (
            <div className="rounded-xl border border-gray-200/90 bg-slate-50/70 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-gray-800">
                  Acceso directo a archivos cargados ({archivosNormalizados.length})
                </span>
                <span className="text-[11px] text-gray-500">
                  Mostrado: original · Servidor: hash salado
                </span>
              </div>

              <div className="divide-y divide-gray-200/70 rounded-lg border border-gray-200 bg-white">
                {archivosNormalizados.map((item, idx) => (
                  <div
                    key={item.id || `${item.nombre}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 truncate">
                        {item.nombreOriginal}
                      </p>
                      <p className="text-[10px] font-mono text-gray-500 truncate">
                        {item.carpetaDestino} · {item.nombre}
                      </p>
                    </div>

                    {item.urlPublica && (
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={item.urlPublica}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-800 hover:bg-slate-50 transition"
                        >
                          <ExternalLink className="h-3 w-3 text-[#691C32]" />
                          <span>Abrir</span>
                        </a>
                        <a
                          href={item.urlPublica}
                          download={item.nombre}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#691C32] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#521527] transition"
                        >
                          <Download className="h-3 w-3" />
                          <span>Descargar</span>
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}*/}

          <VisorDocumentos
            archivos={archivosNormalizados}
            entidadId={datos.id}
            resetKey={resetArchivosKey}
            onEliminarArchivo={eliminarArchivoAdjunto}
          />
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