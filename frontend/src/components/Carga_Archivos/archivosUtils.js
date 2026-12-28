export const RUTA_BASE_ARCHIVOS = 'C:\\servers\\www\\V2\\Archivos';

export const CARPETAS_ARCHIVOS = {
  adjuntos: 'Adjuntos',
  anexos: 'Anexos'
};

export const ARCHIVOS_UPLOAD_ENDPOINT =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ARCHIVOS_UPLOAD_URL) ||
  (typeof window !== 'undefined' && window.__ALERTA_UPLOAD_URL__) ||
  '/api/alertas/archivos';

export const MAX_FILE_SIZE_MB = 15;
export const THUMB_MAX_DIM = 140;
export const IMAGEN_OPTIMA_MAX_DIM = 1280;
export const IMAGEN_OPTIMA_CALIDAD = 0.82;
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 3;
export const ZOOM_STEP = 0.25;

export const normalizarCarpetaDestino = (carpeta) => {
  const limpio = String(carpeta || '').trim().toLowerCase();
  return limpio === 'anexos' ? CARPETAS_ARCHIVOS.anexos : CARPETAS_ARCHIVOS.adjuntos;
};

export const construirRutaDestinoServidor = (carpeta, entidadId, nombreArchivo = '') => {
  const subcarpeta = normalizarCarpetaDestino(carpeta);
  const base = `${RUTA_BASE_ARCHIVOS}\\${subcarpeta}\\alerta_${String(entidadId || 'sin_id')}`;
  return nombreArchivo ? `${base}\\${nombreArchivo}` : base;
};

export const obtenerExtensionArchivo = (nombre = '') => {
  const partes = String(nombre).split('.');
  if (partes.length <= 1) return '';
  return partes.pop().toLowerCase();
};

export const esArchivoImagen = (archivo) => {
  const mime = String(archivo?.type || archivo?.mimeType || '').toLowerCase();
  const ext = obtenerExtensionArchivo(archivo?.nombre || archivo?.name || '');
  return (
    mime.startsWith('image/') ||
    ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg'].includes(ext)
  );
};

export const esArchivoPdf = (archivo) => {
  const mime = String(archivo?.type || archivo?.mimeType || '').toLowerCase();
  const ext = obtenerExtensionArchivo(archivo?.nombre || archivo?.name || '');
  return mime === 'application/pdf' || ext === 'pdf';
};

export const esArchivoTextoLegible = (archivo) => {
  const mime = String(archivo?.type || archivo?.mimeType || '').toLowerCase();
  const ext = obtenerExtensionArchivo(archivo?.nombre || archivo?.name || '');
  return (
    mime.startsWith('text/') ||
    ['txt', 'csv', 'json', 'xml', 'log', 'md'].includes(ext)
  );
};

export const detectarTipoArchivo = (archivo) => {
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
  if (mime.includes('spreadsheet') || mime.includes('excel') || ['xls', 'xlsx', 'ods'].includes(ext)) {
    return {
      categoria: 'hoja',
      etiqueta: 'Hoja de Cálculo',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200'
    };
  }
  if (mime.includes('wordprocessingml') || mime.includes('msword') || ['doc', 'docx', 'odt'].includes(ext)) {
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
  if (mime.includes('zip') || mime.includes('compressed') || ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) {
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

export const procesarImagenOptimizadaYMiniatura = (file) =>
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

        const optimaRender = renderizarCanvasEscalado(img, IMAGEN_OPTIMA_MAX_DIM, esPng ? null : '#FFFFFF');
        const thumbRender = renderizarCanvasEscalado(img, THUMB_MAX_DIM, '#FFFFFF');

        const optimaBlob = optimaRender
          ? await canvasToBlobAsync(optimaRender.canvas, formatoOptimizado, IMAGEN_OPTIMA_CALIDAD)
          : null;
        const thumbBlob = thumbRender
          ? await canvasToBlobAsync(thumbRender.canvas, 'image/jpeg', 0.85)
          : null;

        URL.revokeObjectURL(tempUrl);

        const usarBlobOptimizado = optimaBlob && optimaBlob.size < file.size ? optimaBlob : null;
        const fullUrl = usarBlobOptimizado ? URL.createObjectURL(usarBlobOptimizado) : URL.createObjectURL(file);
        const thumbUrl = thumbBlob ? URL.createObjectURL(thumbBlob) : fullUrl;

        resolve({
          thumbUrl,
          fullUrl,
          blobOptimizado: usarBlobOptimizado,
          tamanoOptimizado: usarBlobOptimizado ? usarBlobOptimizado.size : file.size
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

export const leerContenidoTextoArchivo = (file) =>
  new Promise((resolve) => {
    if (!file || typeof FileReader === 'undefined') {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result.slice(0, 100000) : '');
    reader.onerror = () => resolve('');
    reader.readAsText(file);
  });

export const formatearTamanoArchivo = (bytes = 0) => {
  if (!bytes || bytes <= 0) return '0 KB';
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
};

export const obtenerPrefijoCarpeta = (carpeta) =>
  normalizarCarpetaDestino(carpeta) === CARPETAS_ARCHIVOS.anexos ? 'an' : 'ad';