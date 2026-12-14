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
  Upload,
  Paperclip,
  Trash2,
  ExternalLink,
  File,
  ChevronLeft,
  ChevronRight,
  Images,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles
} from 'lucide-react';
import EditorDescripcion from './EditorDescripcion';
import Atl_nueva_alerta from './Atl_nueva_alerta';
import { formService } from '../services/formService';

const STORAGE_KEY_HISTORIAL_BD = 'alerta_sim_bd_filas';
const STORAGE_KEY_ALERTA_ACTUAL = 'alerta_detalle_seleccionada';
const TABLA_PLANTILLAS_JUSTIFICACION = 'alt_cat_plantillas';
const MAX_FILE_SIZE_MB = 15;
const THUMB_MAX_DIM = 140;
const IMAGEN_OPTIMA_MAX_DIM = 1280;
const IMAGEN_OPTIMA_CALIDAD = 0.82;
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.25;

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
      fuente.instruccionesHtml ?? DATOS_ESTATICOS.instruccionesHtml,
    archivos: Array.isArray(fuente.archivos) ? fuente.archivos : []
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

const obtenerExtensionArchivo = (nombre = '') => {
  const partes = String(nombre).split('.');
  if (partes.length <= 1) return '';
  return partes.pop().toLowerCase();
};

const esArchivoImagen = (archivo) => {
  const mime = String(archivo?.type || archivo?.mimeType || '').toLowerCase();
  const ext = obtenerExtensionArchivo(archivo?.nombre || archivo?.name || '');
  return (
    mime.startsWith('image/') ||
    ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg'].includes(ext)
  );
};

const esArchivoPdf = (archivo) => {
  const mime = String(archivo?.type || archivo?.mimeType || '').toLowerCase();
  const ext = obtenerExtensionArchivo(archivo?.nombre || archivo?.name || '');
  return mime === 'application/pdf' || ext === 'pdf';
};

const esArchivoTextoLegible = (archivo) => {
  const mime = String(archivo?.type || archivo?.mimeType || '').toLowerCase();
  const ext = obtenerExtensionArchivo(archivo?.nombre || archivo?.name || '');
  return (
    mime.startsWith('text/') ||
    ['txt', 'csv', 'json', 'xml', 'log', 'md'].includes(ext)
  );
};

const detectarTipoArchivo = (archivo) => {
  const mime = String(archivo?.type || archivo?.mimeType || '').toLowerCase();
  const ext = obtenerExtensionArchivo(archivo?.nombre || archivo?.name || '');

  if (esArchivoImagen(archivo)) {
    const etiquetaExt =
      ext ? ext.toUpperCase() : mime.replace('image/', '').toUpperCase() || 'IMAGEN';
    return {
      categoria: 'imagen',
      etiqueta: `Imagen ${etiquetaExt}`,
      badgeClass: 'bg-sky-50 text-sky-800 border-sky-200'
    };
  }

  if (esArchivoPdf(archivo)) {
    return {
      categoria: 'pdf',
      etiqueta: 'Documento PDF',
      badgeClass: 'bg-rose-50 text-[#691C32] border-rose-200'
    };
  }

  if (
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    ['xls', 'xlsx', 'ods'].includes(ext)
  ) {
    return {
      categoria: 'hoja',
      etiqueta: 'Hoja de Cálculo',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200'
    };
  }

  if (
    mime.includes('wordprocessingml') ||
    mime.includes('msword') ||
    ['doc', 'docx', 'odt'].includes(ext)
  ) {
    return {
      categoria: 'word',
      etiqueta: 'Documento Word',
      badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200'
    };
  }

  if (ext === 'csv' || mime === 'text/csv') {
    return {
      categoria: 'texto',
      etiqueta: 'Archivo CSV',
      badgeClass: 'bg-teal-50 text-teal-800 border-teal-200'
    };
  }

  if (esArchivoTextoLegible(archivo)) {
    return {
      categoria: 'texto',
      etiqueta: ext ? `Texto (${ext.toUpperCase()})` : 'Archivo de Texto',
      badgeClass: 'bg-slate-100 text-slate-800 border-slate-200'
    };
  }

  if (
    mime.includes('zip') ||
    mime.includes('compressed') ||
    ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)
  ) {
    return {
      categoria: 'comprimido',
      etiqueta: ext ? `Comprimido (${ext.toUpperCase()})` : 'Archivo Comprimido',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200'
    };
  }

  return {
    categoria: 'otro',
    etiqueta: ext ? `Archivo .${ext}` : mime || 'Archivo General',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200'
  };
};

const renderizarCanvasEscalado = (img, maxDim, fillBackground = '#FFFFFF') => {
  const anchoOrig = img.naturalWidth || img.width;
  const altoOrig = img.naturalHeight || img.height;
  if (!anchoOrig || !altoOrig) return null;

  const escala = Math.min(1, maxDim / Math.max(anchoOrig, altoOrig));
  const ancho = Math.max(1, Math.round(anchoOrig * escala));
  const alto = Math.max(1, Math.round(altoOrig * escala));

  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (fillBackground) {
    ctx.fillStyle = fillBackground;
    ctx.fillRect(0, 0, ancho, alto);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, ancho, alto);

  return { canvas, ancho, alto };
};

const canvasToBlobAsync = (canvas, mimeType, quality) =>
  new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob || null), mimeType, quality);
  });

const procesarImagenOptimizadaYMiniatura = (file) =>
  new Promise((resolve) => {
    if (!esArchivoImagen(file) || typeof document === 'undefined') {
      resolve(null);
      return;
    }

    const tempUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = async () => {
      try {
        const mimeOrig = String(file.type || '').toLowerCase();
        const esPng = mimeOrig === 'image/png' || obtenerExtensionArchivo(file.name) === 'png';
        const formatoOptimizado = esPng ? 'image/webp' : 'image/jpeg';

        const optimaRender = renderizarCanvasEscalado(
          img,
          IMAGEN_OPTIMA_MAX_DIM,
          esPng ? null : '#FFFFFF'
        );
        const thumbRender = renderizarCanvasEscalado(img, THUMB_MAX_DIM, '#FFFFFF');

        const optimaBlob = optimaRender
          ? await canvasToBlobAsync(
              optimaRender.canvas,
              formatoOptimizado,
              IMAGEN_OPTIMA_CALIDAD
            )
          : null;
        const thumbBlob = thumbRender
          ? await canvasToBlobAsync(thumbRender.canvas, 'image/jpeg', 0.85)
          : null;

        URL.revokeObjectURL(tempUrl);

        const usarBlobOptimizado =
          optimaBlob && optimaBlob.size < file.size ? optimaBlob : null;
        const fullUrl = usarBlobOptimizado
          ? URL.createObjectURL(usarBlobOptimizado)
          : URL.createObjectURL(file);
        const thumbUrl = thumbBlob ? URL.createObjectURL(thumbBlob) : fullUrl;

        const tamanoFinal = usarBlobOptimizado ? usarBlobOptimizado.size : file.size;

        resolve({
          thumbUrl,
          fullUrl,
          blobOptimizado: usarBlobOptimizado,
          tamanoOriginal: file.size,
          tamanoOptimizado: tamanoFinal,
          dimensionesOptimas: optimaRender
            ? `${optimaRender.ancho}×${optimaRender.alto}px`
            : null,
          thumbnailDimensiones: thumbRender
            ? `${thumbRender.ancho}×${thumbRender.alto}px`
            : null
        });
      } catch {
        URL.revokeObjectURL(tempUrl);
        resolve(null);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      resolve(null);
    };

    img.src = tempUrl;
  });

const leerContenidoTextoArchivo = (file) =>
  new Promise((resolve) => {
    if (!file || typeof FileReader === 'undefined') {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const texto = typeof reader.result === 'string' ? reader.result : '';
      resolve(texto.slice(0, 100000));
    };
    reader.onerror = () => resolve('');
    reader.readAsText(file);
  });

const formatearTamanoArchivo = (bytes = 0) => {
  if (!bytes || bytes <= 0) return '0 KB';
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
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
  const [arrastrandoArchivo, setArrastrandoArchivo] = useState(false);
  const [procesandoArchivos, setProcesandoArchivos] = useState(false);
  const [errorArchivo, setErrorArchivo] = useState('');
  const [archivosPendientes, setArchivosPendientes] = useState([]);
  const [indiceCarrusel, setIndiceCarrusel] = useState(0);
  const [documentoVisorAbierto, setDocumentoVisorAbierto] = useState(null);
  const [nivelZoom, setNivelZoom] = useState(1);
  const [desplazamientoZoom, setDesplazamientoZoom] = useState({ x: 0, y: 0 });
  const [arrastrandoImagen, setArrastrandoImagen] = useState(false);

  const justificacionRef = useRef(null);
  const instruccionesRef = useRef(null);
  const inputArchivoRef = useRef(null);
  const urlsGeneradasRef = useRef(new Set());
  const inicioArrastreRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });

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

  const resetearZoom = useCallback(() => {
    setNivelZoom(1);
    setDesplazamientoZoom({ x: 0, y: 0 });
    setArrastrandoImagen(false);
  }, []);

  const ajustarZoom = useCallback((delta) => {
    setNivelZoom((prev) => {
      const siguiente = Math.min(
        ZOOM_MAX,
        Math.max(ZOOM_MIN, Number((prev + delta).toFixed(2)))
      );
      if (siguiente <= 1) {
        setDesplazamientoZoom({ x: 0, y: 0 });
      }
      return siguiente;
    });
  }, []);

  useEffect(() => {
    return () => {
      limpiarUrlsTemporales();
    };
  }, [limpiarUrlsTemporales]);

  useEffect(() => {
    if (!documentoVisorAbierto) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setDocumentoVisorAbierto(null);
        resetearZoom();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [documentoVisorAbierto, resetearZoom]);

  useEffect(() => {
    const cargar = () => {
      setDatos(construirEstadoDetalle(resolverFuenteAlerta(alerta, initialData)));
      setEditandoJustificacion(false);
      setEditandoInstrucciones(false);
      setTipoRiesgoFiltro('');
      setPlantillaSeleccionadaId('');
      setErrorArchivo('');
      setArchivosPendientes([]);
      setIndiceCarrusel(0);
      setDocumentoVisorAbierto(null);
      resetearZoom();
    };

    cargar();
    window.addEventListener('storage', cargar);
    window.addEventListener('hashchange', cargar);
    return () => {
      window.removeEventListener('storage', cargar);
      window.removeEventListener('hashchange', cargar);
    };
  }, [alerta, initialData, resetearZoom]);

  const imagenesCarrusel = useMemo(() => {
    return (datos.archivos || []).filter(
      (archivo) => archivo.fullUrl || archivo.thumbnailUrl || esArchivoImagen(archivo)
    );
  }, [datos.archivos]);

  useEffect(() => {
    if (indiceCarrusel >= imagenesCarrusel.length) {
      setIndiceCarrusel(Math.max(0, imagenesCarrusel.length - 1));
    }
  }, [imagenesCarrusel.length, indiceCarrusel]);

  const abrirVisorDocumento = (archivo) => {
    if (!archivo) return;
    resetearZoom();
    setDocumentoVisorAbierto(archivo);
  };

  const cerrarVisorDocumento = () => {
    setDocumentoVisorAbierto(null);
    resetearZoom();
  };

  const notificarCambio = (actualizado) => {
    try {
      const serializable = {
        ...actualizado,
        archivos: Array.isArray(actualizado.archivos)
          ? actualizado.archivos.map(
              ({ thumbnailUrl, fullUrl, fileUrl, blobOptimizado, ...rest }) => rest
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
        ? datosGuardados.archivos
        : datos.archivos
    };

    setDatos(actualizado);
    notificarCambio(actualizado);
  };

  const procesarArchivosSeleccionados = async (listaArchivos) => {
    if (!listaArchivos || listaArchivos.length === 0) return;

    setProcesandoArchivos(true);
    const maxBytes = MAX_FILE_SIZE_MB * 1024 * 1024;
    const validos = [];
    const rechazados = [];

    for (const archivo of Array.from(listaArchivos)) {
      if (archivo.size > maxBytes) {
        rechazados.push(archivo.name);
        continue;
      }

      const infoTipo = detectarTipoArchivo(archivo);
      const imgProcesada = await procesarImagenOptimizadaYMiniatura(archivo);

      let fileUrl = null;
      let tamanoEfectivo = archivo.size;

      if (imgProcesada) {
        fileUrl = imgProcesada.fullUrl;
        tamanoEfectivo = imgProcesada.tamanoOptimizado;
        if (imgProcesada.thumbUrl) urlsGeneradasRef.current.add(imgProcesada.thumbUrl);
        if (imgProcesada.fullUrl) urlsGeneradasRef.current.add(imgProcesada.fullUrl);
      } else {
        fileUrl = URL.createObjectURL(archivo);
        urlsGeneradasRef.current.add(fileUrl);
      }

      const contenidoTexto = esArchivoTextoLegible(archivo)
        ? await leerContenidoTextoArchivo(archivo)
        : '';

      validos.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        nombre: archivo.name,
        tamano: tamanoEfectivo,
        tamanoOriginal: archivo.size,
        mimeType: imgProcesada?.blobOptimizado?.type || archivo.type || 'application/octet-stream',
        categoria: infoTipo.categoria,
        tipoEtiqueta: infoTipo.etiqueta,
        tipoBadgeClass: infoTipo.badgeClass,
        thumbnailUrl: imgProcesada?.thumbUrl || null,
        fullUrl: imgProcesada?.fullUrl || null,
        blobOptimizado: imgProcesada?.blobOptimizado || null,
        fileUrl,
        contenidoTexto,
        dimensionesOptimas: imgProcesada?.dimensionesOptimas || null,
        thumbnailDimensiones: imgProcesada?.thumbnailDimensiones || null,
        fechaCarga: new Date().toISOString().slice(0, 16).replace('T', ' ')
      });
    }

    if (rechazados.length > 0) {
      setErrorArchivo(
        `Superan el límite de ${MAX_FILE_SIZE_MB} MB: ${rechazados.join(', ')}`
      );
    } else {
      setErrorArchivo('');
    }

    if (validos.length > 0) {
      setArchivosPendientes((prev) => [...prev, ...validos]);
    }

    setProcesandoArchivos(false);
  };

  const handleConfirmarCargaArchivos = () => {
    if (archivosPendientes.length === 0) {
      inputArchivoRef.current?.click();
      return;
    }

    setDatos((prev) => {
      const actualizado = {
        ...prev,
        archivos: [...(prev.archivos || []), ...archivosPendientes]
      };
      notificarCambio(actualizado);
      return actualizado;
    });
    setArchivosPendientes([]);
  };

  const handleInputArchivoChange = (e) => {
    procesarArchivosSeleccionados(e.target.files);
    e.target.value = '';
  };

  const handleDropArchivos = (e) => {
    e.preventDefault();
    setArrastrandoArchivo(false);
    procesarArchivosSeleccionados(e.dataTransfer?.files);
  };

  const eliminarArchivoAdjunto = (archivoId) => {
    const objetivo = (datos.archivos || []).find((item) => item.id === archivoId);
    [objetivo?.thumbnailUrl, objetivo?.fullUrl, objetivo?.fileUrl].forEach((url) => {
      if (!url) return;
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignora error al revocar
      }
      urlsGeneradasRef.current.delete(url);
    });

    if (documentoVisorAbierto?.id === archivoId) {
      cerrarVisorDocumento();
    }

    const filtrados = (datos.archivos || []).filter((item) => item.id !== archivoId);
    const actualizado = { ...datos, archivos: filtrados };
    setDatos(actualizado);
    notificarCambio(actualizado);
  };

  const eliminarArchivoPendiente = (archivoId) => {
    const objetivo = archivosPendientes.find((item) => item.id === archivoId);
    [objetivo?.thumbnailUrl, objetivo?.fullUrl, objetivo?.fileUrl].forEach((url) => {
      if (!url) return;
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignora error al revocar
      }
      urlsGeneradasRef.current.delete(url);
    });
    setArchivosPendientes((prev) => prev.filter((item) => item.id !== archivoId));
  };

  const handleRuedaZoom = (e) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      ajustarZoom(ZOOM_STEP);
    } else if (e.deltaY > 0) {
      ajustarZoom(-ZOOM_STEP);
    }
  };

  const handleMouseDownImagen = (e) => {
    if (nivelZoom <= 1) return;
    e.preventDefault();
    setArrastrandoImagen(true);
    inicioArrastreRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: desplazamientoZoom.x,
      origY: desplazamientoZoom.y
    };
  };

  const handleMouseMoveImagen = (e) => {
    if (!arrastrandoImagen || nivelZoom <= 1) return;
    const dx = e.clientX - inicioArrastreRef.current.x;
    const dy = e.clientY - inicioArrastreRef.current.y;
    setDesplazamientoZoom({
      x: inicioArrastreRef.current.origX + dx,
      y: inicioArrastreRef.current.origY + dy
    });
  };

  const handleMouseUpImagen = () => {
    setArrastrandoImagen(false);
  };

  const renderContenidoVisor = (doc) => {
    if (!doc) return null;
    const src = doc.fullUrl || doc.fileUrl || doc.thumbnailUrl;
    const ext = obtenerExtensionArchivo(doc.nombre);

    if (esArchivoImagen(doc) && src) {
      return (
        <div
          onWheel={handleRuedaZoom}
          onMouseMove={handleMouseMoveImagen}
          onMouseUp={handleMouseUpImagen}
          onMouseLeave={handleMouseUpImagen}
          className="p-4 bg-slate-900/95 flex items-center justify-center h-[70vh] overflow-hidden select-none"
        >
          <img
            src={src}
            alt={doc.nombre}
            onMouseDown={handleMouseDownImagen}
            draggable={false}
            style={{
              transform: `translate(${desplazamientoZoom.x}px, ${desplazamientoZoom.y}px) scale(${nivelZoom})`,
              cursor: nivelZoom > 1 ? (arrastrandoImagen ? 'grabbing' : 'grab') : 'zoom-in'
            }}
            onClick={() => {
              if (!arrastrandoImagen && nivelZoom === 1) {
                ajustarZoom(0.5);
              }
            }}
            className="max-h-[64vh] w-auto max-w-full rounded-lg object-contain shadow-lg transition-transform duration-150"
          />
        </div>
      );
    }

    if (esArchivoPdf(doc) && src) {
      return (
        <div className="h-[75vh] w-full bg-slate-100">
          <iframe
            src={src}
            title={doc.nombre}
            className="h-full w-full border-0"
          />
        </div>
      );
    }

    if (esArchivoTextoLegible(doc)) {
      return (
        <div className="p-4 bg-slate-950 text-slate-100 max-h-[75vh] overflow-auto">
          <pre className="text-xs font-mono whitespace-pre-wrap break-words leading-relaxed">
            {doc.contenidoTexto || 'Sin contenido de texto disponible.'}
          </pre>
        </div>
      );
    }

    if (src && ['html', 'htm', 'svg'].includes(ext)) {
      return (
        <div className="h-[75vh] w-full bg-white">
          <iframe
            src={src}
            title={doc.nombre}
            className="h-full w-full border-0"
          />
        </div>
      );
    }

    return (
      <div className="p-8 bg-slate-50 text-center space-y-2">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white border border-gray-200 text-[#691C32]">
          <File className="h-6 w-6" />
        </div>
        <p className="text-sm font-bold text-gray-900">
          Vista previa directa no disponible en el navegador para este formato
        </p>
        <p className="text-xs text-gray-500 max-w-md mx-auto">
          Los navegadores muestran directamente imágenes, PDF y archivos de texto/CSV/JSON.
          Para formatos de oficina como Word o Excel se requiere un visor externo o conversión a PDF.
        </p>
      </div>
    );
  };

  const imagenActiva = imagenesCarrusel[indiceCarrusel] || null;
  const visorEsImagen = documentoVisorAbierto ? esArchivoImagen(documentoVisorAbierto) : false;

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

        <div className="px-5 py-3.5 border-b border-gray-200/80 bg-gradient-to-r from-rose-50/40 via-white to-amber-50/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#691C32]/10 border border-[#691C32]/20 flex items-center justify-center text-[#691C32] shrink-0">
              <Paperclip className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-gray-900">
                Archivos Adjuntos de la Alerta
              </h2>
              <p className="text-xs text-gray-500">
                Optimiza imágenes pesadas automáticamente sin perder detalle, muestra carrusel y visor con zoom (máx. {MAX_FILE_SIZE_MB} MB).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputArchivoRef.current?.click()}
              disabled={procesandoArchivos}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-gray-800 font-semibold text-xs px-3.5 py-2 transition cursor-pointer shadow-2xs"
            >
              <Paperclip className="h-3.5 w-3.5 text-[#691C32]" />
              <span>Seleccionar Archivos</span>
            </button>

            <button
              type="button"
              onClick={handleConfirmarCargaArchivos}
              disabled={procesandoArchivos}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#691C32] hover:bg-[#521527] disabled:opacity-60 text-white font-bold text-xs px-4 py-2 transition cursor-pointer shadow-xs"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>
                {procesandoArchivos
                  ? 'Optimizando...'
                  : archivosPendientes.length > 0
                  ? `Cargar archivos (${archivosPendientes.length})`
                  : 'Cargar archivos'}
              </span>
            </button>
          </div>

          <input
            ref={inputArchivoRef}
            type="file"
            multiple
            onChange={handleInputArchivoChange}
            className="hidden"
          />
        </div>

        <div className="p-5 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setArrastrandoArchivo(true);
            }}
            onDragLeave={() => setArrastrandoArchivo(false)}
            onDrop={handleDropArchivos}
            onClick={() => inputArchivoRef.current?.click()}
            className={`rounded-xl border-2 border-dashed p-5 text-center transition cursor-pointer ${
              arrastrandoArchivo
                ? 'border-[#691C32] bg-rose-50/60'
                : 'border-slate-300 bg-slate-50/50 hover:border-[#691C32]/60 hover:bg-rose-50/25'
            }`}
          >
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-gray-200 text-[#691C32] shadow-2xs">
              <Upload className="h-4 w-4" />
            </div>
            <p className="text-xs font-semibold text-gray-800">
              Arrastra y suelta tus archivos aquí, o haz clic para seleccionarlos
            </p>
            <p className="text-[11px] text-gray-500 mt-1">
              Las imágenes pesadas se comprimen de forma inteligente manteniendo buena nitidez y zoom
            </p>
          </div>

          {errorArchivo && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorArchivo}
            </div>
          )}

          {/* ARCHIVOS LISTOS PARA CARGAR */}
          {archivosPendientes.length > 0 && (
            <div className="rounded-xl border border-amber-200/90 bg-amber-50/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-950">
                  Listos para cargar ({archivosPendientes.length})
                </span>
                <button
                  type="button"
                  onClick={handleConfirmarCargaArchivos}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#691C32] hover:bg-[#521527] text-white font-bold text-[11px] px-3 py-1.5 transition cursor-pointer"
                >
                  <Upload className="h-3 w-3" />
                  <span>Cargar archivos</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {archivosPendientes.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-amber-200 bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-800 truncate">{item.nombre}</p>
                      <p className="text-[10px] text-gray-500 font-mono">
                        {item.tipoEtiqueta} · {formatearTamanoArchivo(item.tamano)}
                        {item.tamanoOriginal && item.tamano < item.tamanoOriginal
                          ? ` (antes ${formatearTamanoArchivo(item.tamanoOriginal)})`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => eliminarArchivoPendiente(item.id)}
                      className="p-1 rounded-md text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                      title="Quitar pendiente"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CARRUSEL DE VISTA PREVIA DE IMÁGENES */}
          {imagenesCarrusel.length > 0 && imagenActiva && (
            <div className="rounded-2xl border border-gray-200/90 bg-slate-50/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Images className="h-4 w-4 text-[#691C32]" />
                  <h3 className="text-xs font-bold text-gray-900">
                    Vista Previa de Imágenes en Carrusel
                  </h3>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-[#691C32]/10 text-[#691C32]">
                    {indiceCarrusel + 1} / {imagenesCarrusel.length}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => abrirVisorDocumento(imagenActiva)}
                    disabled={!imagenActiva.fullUrl && !imagenActiva.fileUrl && !imagenActiva.thumbnailUrl}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-gray-800 text-[11px] font-semibold transition cursor-pointer"
                    title="Abrir imagen con zoom"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#691C32]" />
                    <span>Ver y zoom</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setIndiceCarrusel((prev) =>
                        prev === 0 ? imagenesCarrusel.length - 1 : prev - 1
                      )
                    }
                    disabled={imagenesCarrusel.length <= 1}
                    className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-gray-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-gray-700 transition cursor-pointer"
                    title="Imagen anterior"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setIndiceCarrusel((prev) =>
                        prev === imagenesCarrusel.length - 1 ? 0 : prev + 1
                      )
                    }
                    disabled={imagenesCarrusel.length <= 1}
                    className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-gray-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-gray-700 transition cursor-pointer"
                    title="Imagen siguiente"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="relative rounded-xl border border-gray-200 bg-white p-3 flex flex-col sm:flex-row items-center gap-4">
                <button
                  type="button"
                  onClick={() => abrirVisorDocumento(imagenActiva)}
                  disabled={!imagenActiva.fullUrl && !imagenActiva.fileUrl && !imagenActiva.thumbnailUrl}
                  title="Haz clic para abrir la imagen con zoom"
                  className="group relative h-36 w-full sm:w-44 rounded-lg border border-gray-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-default"
                >
                  {imagenActiva.thumbnailUrl || imagenActiva.fullUrl || imagenActiva.fileUrl ? (
                    <>
                      <img
                        src={imagenActiva.thumbnailUrl || imagenActiva.fullUrl || imagenActiva.fileUrl}
                        alt={imagenActiva.nombre}
                        className="h-full w-full object-contain transition group-hover:scale-[1.03]"
                      />
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-2 py-1 text-[10px] font-semibold text-white">
                        <ZoomIn className="h-3 w-3" />
                        Zoom
                      </span>
                    </>
                  ) : (
                    <File className="h-8 w-8 text-slate-400" />
                  )}
                </button>

                <div className="flex-1 min-w-0 space-y-2 w-full">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-gray-900 truncate">
                      {imagenActiva.nombre}
                    </p>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold ${
                        imagenActiva.tipoBadgeClass ||
                        'bg-sky-50 text-sky-800 border-sky-200'
                      }`}
                    >
                      {imagenActiva.tipoEtiqueta || 'Imagen'}
                    </span>
                  </div>

                  <p className="text-[11px] text-gray-500 font-mono">
                    {formatearTamanoArchivo(imagenActiva.tamano)}
                    {imagenActiva.tamanoOriginal &&
                    imagenActiva.tamano < imagenActiva.tamanoOriginal
                      ? ` (original ${formatearTamanoArchivo(imagenActiva.tamanoOriginal)})`
                      : ''}
                    {imagenActiva.dimensionesOptimas
                      ? ` · ${imagenActiva.dimensionesOptimas}`
                      : ''}
                    {` · ${imagenActiva.fechaCarga}`}
                  </p>

                  {imagenesCarrusel.length > 1 && (
                    <div className="flex items-center gap-2 pt-1 overflow-x-auto pb-1">
                      {imagenesCarrusel.map((imgItem, idx) => (
                        <button
                          key={imgItem.id}
                          type="button"
                          onClick={() => setIndiceCarrusel(idx)}
                          className={`h-10 w-10 rounded-md border overflow-hidden shrink-0 transition cursor-pointer ${
                            idx === indiceCarrusel
                              ? 'border-[#691C32] ring-2 ring-[#691C32]/25'
                              : 'border-gray-200 opacity-70 hover:opacity-100'
                          }`}
                          title={imgItem.nombre}
                        >
                          {(imgItem.thumbnailUrl || imgItem.fullUrl || imgItem.fileUrl) && (
                            <img
                              src={imgItem.thumbnailUrl || imgItem.fullUrl || imgItem.fileUrl}
                              alt={imgItem.nombre}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* LISTADO GENERAL DE ARCHIVOS CARGADOS */}
          {datos.archivos && datos.archivos.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {datos.archivos.map((archivo) => {
                const infoTipo = archivo.tipoEtiqueta
                  ? {
                      etiqueta: archivo.tipoEtiqueta,
                      badgeClass:
                        archivo.tipoBadgeClass ||
                        'bg-slate-100 text-slate-700 border-slate-200'
                    }
                  : detectarTipoArchivo(archivo);
                const tieneVisor = Boolean(
                  archivo.fullUrl ||
                    archivo.fileUrl ||
                    archivo.thumbnailUrl ||
                    esArchivoTextoLegible(archivo)
                );

                return (
                  <div
                    key={archivo.id}
                    className="rounded-xl border border-gray-200/90 bg-white p-3 flex items-center justify-between gap-3 shadow-2xs hover:border-slate-300 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {archivo.thumbnailUrl || archivo.fullUrl ? (
                        <button
                          type="button"
                          onClick={() => abrirVisorDocumento(archivo)}
                          title="Abrir en visor con zoom"
                          className="h-14 w-14 rounded-lg border border-gray-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center cursor-pointer hover:opacity-90 transition"
                        >
                          <img
                            src={archivo.thumbnailUrl || archivo.fullUrl}
                            alt={archivo.nombre}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => tieneVisor && abrirVisorDocumento(archivo)}
                          disabled={!tieneVisor}
                          title={tieneVisor ? 'Ver documento' : 'Documento'}
                          className="h-14 w-14 rounded-lg border border-gray-200 bg-slate-50 text-[#691C32] shrink-0 flex flex-col items-center justify-center gap-1 cursor-pointer disabled:cursor-default hover:bg-slate-100 transition"
                        >
                          <File className="h-5 w-5" />
                          <span className="text-[9px] font-mono font-bold uppercase text-slate-500">
                            {obtenerExtensionArchivo(archivo.nombre) || 'DOC'}
                          </span>
                        </button>
                      )}

                      <div className="min-w-0 space-y-1">
                        <p
                          className="text-xs font-bold text-gray-800 truncate"
                          title={archivo.nombre}
                        >
                          {archivo.nombre}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap ${infoTipo.badgeClass}`}
                          >
                            {infoTipo.etiqueta}
                          </span>
                          {tieneVisor && (
                            <button
                              type="button"
                              onClick={() => abrirVisorDocumento(archivo)}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-semibold transition cursor-pointer"
                            >
                              <Eye className="h-2.5 w-2.5 text-[#691C32]" />
                              <span>Ver</span>
                            </button>
                          )}
                        </div>

                        <p className="text-[10px] text-gray-500 font-mono truncate">
                          {formatearTamanoArchivo(archivo.tamano)}
                          {archivo.tamanoOriginal &&
                          archivo.tamano < archivo.tamanoOriginal
                            ? ` (orig. ${formatearTamanoArchivo(archivo.tamanoOriginal)})`
                            : ''}
                          {` · ${archivo.fechaCarga}`}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => eliminarArchivoAdjunto(archivo.id)}
                      title="Quitar archivo"
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[10px] font-semibold transition cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Quitar</span>
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-gray-500">
              Aún no se han cargado archivos a esta alerta.
            </p>
          )}
        </div>
      </section>

      {/* VISOR MODAL CON ZOOM PARA IMÁGENES, PDF Y DOCUMENTOS */}
      {documentoVisorAbierto && (
        <div
          onClick={cerrarVisorDocumento}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl rounded-2xl border border-gray-200 bg-white shadow-2xl overflow-hidden"
          >
            <div className="h-1 bg-gradient-to-r from-[#691C32] via-[#8E2946] to-amber-500 w-full" />
            <div className="px-5 py-3.5 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-gray-900 truncate">
                  {documentoVisorAbierto.nombre}
                </h3>
                <p className="text-[11px] text-gray-500 font-mono">
                  {documentoVisorAbierto.tipoEtiqueta || 'Documento'} ·{' '}
                  {formatearTamanoArchivo(documentoVisorAbierto.tamano)}
                  {documentoVisorAbierto.dimensionesOptimas
                    ? ` · ${documentoVisorAbierto.dimensionesOptimas}`
                    : ''}
                  {documentoVisorAbierto.fechaCarga
                    ? ` · ${documentoVisorAbierto.fechaCarga}`
                    : ''}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {visorEsImagen && (
                  <>
                    <button
                      type="button"
                      onClick={() => ajustarZoom(-ZOOM_STEP)}
                      disabled={nivelZoom <= ZOOM_MIN}
                      className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40 text-gray-700 transition cursor-pointer"
                      title="Alejar zoom"
                    >
                      <ZoomOut className="h-4 w-4" />
                    </button>
                    <span className="px-2 py-1 rounded-lg bg-white border border-gray-200 text-xs font-mono font-semibold text-gray-800 min-w-[54px] text-center">
                      {Math.round(nivelZoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => ajustarZoom(ZOOM_STEP)}
                      disabled={nivelZoom >= ZOOM_MAX}
                      className="inline-flex items-center justify-center h-8 w-8 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-40 text-gray-700 transition cursor-pointer"
                      title="Acercar zoom"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={resetearZoom}
                      className="inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 px-2.5 py-1.5 text-xs font-semibold text-gray-700 transition cursor-pointer"
                      title="Restablecer zoom al 100%"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>100%</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={cerrarVisorDocumento}
                  className="inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white hover:bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700 transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  <span>Cerrar</span>
                </button>
              </div>
            </div>

            {renderContenidoVisor(documentoVisorAbierto)}
          </div>
        </div>
      )}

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
