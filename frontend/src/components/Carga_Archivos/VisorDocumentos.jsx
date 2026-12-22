import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  File,
  Images,
  Maximize2,
  Minimize2,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import {
  CARPETAS_ARCHIVOS,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_STEP,
  construirRutaDestinoServidor,
  detectarTipoArchivo,
  esArchivoImagen,
  esArchivoPdf,
  esArchivoTextoLegible,
  formatearTamanoArchivo,
  obtenerExtensionArchivo
} from './archivosUtils';

const normalizarUrl = (valor) => {
  if (!valor || typeof valor !== 'string') return '';
  const limpio = valor.trim();
  if (!limpio) return '';
  if (limpio.startsWith('blob:') || limpio.startsWith('data:')) return limpio;

  const sinHostLocal = limpio.replace(
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i,
    ''
  );
  if (sinHostLocal.startsWith('/')) return sinHostLocal;
  if (limpio.startsWith('http://') || limpio.startsWith('https://')) return limpio;
  return `/${sinHostLocal}`;
};

const obtenerCandidatosUrl = (archivo) => {
  if (!archivo) return [];
  const lista = [
    normalizarUrl(archivo.fileUrl),
    normalizarUrl(archivo.fullUrl),
    normalizarUrl(archivo.urlPublica),
    normalizarUrl(archivo.url),
    normalizarUrl(archivo.thumbnailUrl)
  ].filter(Boolean);
  return Array.from(new Set(lista));
};

function ImagenConFallback({
  archivo,
  className,
  alt,
  onClick,
  onMouseDown,
  style,
  draggable,
  permitirZoomFallback = false
}) {
  const candidatos = useMemo(() => obtenerCandidatosUrl(archivo), [archivo]);
  const [indiceSrc, setIndiceSrc] = useState(0);
  const [agotado, setAgotado] = useState(false);

  useEffect(() => {
    setIndiceSrc(0);
    setAgotado(false);
  }, [archivo?.id, candidatos.join('|')]);

  const srcActual = candidatos[indiceSrc] || '';

  if (!srcActual || agotado) {
    return (
      <div className="flex flex-col items-center justify-center gap-1 text-slate-400 p-2 text-center">
        <File className="h-6 w-6 text-[#691C32]" />
        {permitirZoomFallback && (
          <span className="text-[11px] text-slate-300 font-mono">
            No se pudo cargar la imagen
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={srcActual}
      alt={alt || archivo?.nombre || 'Documento'}
      className={className}
      style={style}
      draggable={draggable}
      onClick={onClick}
      onMouseDown={onMouseDown}
      onError={() => {
        if (indiceSrc + 1 < candidatos.length) {
          setIndiceSrc((i) => i + 1);
        } else {
          setAgotado(true);
        }
      }}
    />
  );
}

const abrirVentanaEmergenteDocumento = (url, titulo = 'Visor de documento') => {
  if (!url || typeof window === 'undefined') return null;
  const ancho = Math.max(960, Math.min(window.screen?.availWidth || 1366, 1500));
  const alto = Math.max(700, Math.min(window.screen?.availHeight || 900, 980));
  const left = Math.max(0, Math.round(((window.screen?.availWidth || ancho) - ancho) / 2));
  const top = Math.max(0, Math.round(((window.screen?.availHeight || alto) - alto) / 2));

  const features = [
    'popup=yes',
    `width=${ancho}`,
    `height=${alto}`,
    `left=${left}`,
    `top=${top}`,
    'resizable=yes',
    'scrollbars=yes'
  ].join(',');

  const win = window.open(url, '_blank', features);
  if (win) {
    try {
      win.document.title = titulo;
      win.focus();
    } catch {
      // Ignora restricciones cross-origin
    }
  }
  return win;
};

export default function VisorDocumentos({
  archivos = [],
  entidadId = 'sin_id',
  onEliminarArchivo,
  resetKey = 0
}) {
  const [indiceCarrusel, setIndiceCarrusel] = useState(0);
  const [docAbierto, setDocAbierto] = useState(null);
  const [pantallaCompleta, setPantallaCompleta] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [arrastrandoImg, setArrastrandoImg] = useState(false);
  const inicioArrastreRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setArrastrandoImg(false);
  }, []);

  useEffect(() => {
    setIndiceCarrusel(0);
    setDocAbierto(null);
    setPantallaCompleta(false);
    resetZoom();
  }, [resetKey, resetZoom]);

  const imagenesCarrusel = useMemo(
    () => (archivos || []).filter((a) => esArchivoImagen(a)),
    [archivos]
  );

  useEffect(() => {
    if (indiceCarrusel >= imagenesCarrusel.length) {
      setIndiceCarrusel(Math.max(0, imagenesCarrusel.length - 1));
    }
  }, [imagenesCarrusel.length, indiceCarrusel]);

  useEffect(() => {
    if (!docAbierto) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setDocAbierto(null);
        resetZoom();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [docAbierto, resetZoom]);

  const ajustarZoom = (delta) => {
    setZoom((prev) => {
      const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number((prev + delta).toFixed(2))));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const abrirDoc = (archivo, enVentanaEmergente = false) => {
    if (!archivo) return;
    const candidatos = obtenerCandidatosUrl(archivo);
    const urlPreferida =
      candidatos.find((u) => !u.startsWith('blob:')) || candidatos[0] || '';

    if (enVentanaEmergente && urlPreferida) {
      const popup = abrirVentanaEmergenteDocumento(urlPreferida, archivo.nombre);
      if (popup) return;
    }

    resetZoom();
    setPantallaCompleta(false);
    setDocAbierto(archivo);
  };

  const cerrarDoc = () => {
    setDocAbierto(null);
    setPantallaCompleta(false);
    resetZoom();
  };

  const imagenActiva = imagenesCarrusel[indiceCarrusel] || null;
  const visorEsImagen = docAbierto ? esArchivoImagen(docAbierto) : false;
  const candidatosDocAbierto = useMemo(
    () => obtenerCandidatosUrl(docAbierto),
    [docAbierto]
  );
  const urlDocAbierto =
    candidatosDocAbierto.find((u) => !u.startsWith('blob:')) ||
    candidatosDocAbierto[0] ||
    '';

  const renderContenido = (doc) => {
    if (!doc) return null;
    const candidatos = obtenerCandidatosUrl(doc);
    const src = esArchivoPdf(doc)
      ? candidatos.find((u) => u.startsWith('blob:')) ||
        candidatos.find((u) => !u.startsWith('blob:')) ||
        ''
      : candidatos[0] || '';
    const ext = obtenerExtensionArchivo(doc.nombre);

    if (esArchivoImagen(doc)) {
      return (
        <div
          onWheel={(e) => {
            e.preventDefault();
            ajustarZoom(e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP);
          }}
          onMouseMove={(e) => {
            if (!arrastrandoImg || zoom <= 1) return;
            setPan({
              x: inicioArrastreRef.current.origX + (e.clientX - inicioArrastreRef.current.x),
              y: inicioArrastreRef.current.origY + (e.clientY - inicioArrastreRef.current.y)
            });
          }}
          onMouseUp={() => setArrastrandoImg(false)}
          onMouseLeave={() => setArrastrandoImg(false)}
          className="p-4 bg-slate-900/95 flex items-center justify-center flex-1 min-h-0 overflow-hidden select-none"
        >
          <ImagenConFallback
            archivo={doc}
            alt={doc.nombre}
            draggable={false}
            permitirZoomFallback
            onMouseDown={(e) => {
              if (zoom <= 1) return;
              e.preventDefault();
              setArrastrandoImg(true);
              inicioArrastreRef.current = {
                x: e.clientX,
                y: e.clientY,
                origX: pan.x,
                origY: pan.y
              };
            }}
            onClick={() => {
              if (!arrastrandoImg && zoom === 1) ajustarZoom(0.5);
            }}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              cursor: zoom > 1 ? (arrastrandoImg ? 'grabbing' : 'grab') : 'zoom-in'
            }}
            className="max-h-full w-auto max-w-full rounded-lg object-contain shadow-lg transition-transform duration-150"
          />
        </div>
      );
    }

    if (esArchivoPdf(doc) && src) {
      return (
        <div className="flex-1 min-h-0 w-full bg-slate-100">
          <iframe
            key={src}
            src={src}
            title={doc.nombre}
            className="h-full w-full border-0"
          />
        </div>
      );
    }

    if (esArchivoTextoLegible(doc)) {
      return (
        <div className="p-4 bg-slate-950 text-slate-100 flex-1 min-h-0 overflow-auto">
          <pre className="text-xs font-mono whitespace-pre-wrap break-words leading-relaxed">
            {doc.contenidoTexto || 'Sin contenido de texto disponible.'}
          </pre>
        </div>
      );
    }

    if (src && ['html', 'htm', 'svg'].includes(ext)) {
      return (
        <iframe
          src={src}
          title={doc.nombre}
          className="flex-1 min-h-0 w-full border-0 bg-white"
        />
      );
    }

    return (
      <div className="p-8 bg-slate-50 text-center space-y-2 flex-1 flex flex-col items-center justify-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white border border-gray-200 text-[#691C32]">
          <File className="h-6 w-6" />
        </div>
        <p className="text-sm font-bold text-gray-900">Vista previa directa no disponible</p>
        {src && (
          <a
            href={src}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-semibold text-[#691C32] underline"
          >
            Abrir archivo en otra pestaña
          </a>
        )}
      </div>
    );
  };

  const modalPortal = docAbierto ? (
    <div
      onClick={cerrarDoc}
      className={`fixed inset-0 z-[9999] bg-black/75 backdrop-blur-xs flex items-center justify-center ${
        pantallaCompleta ? 'p-1.5 sm:p-3' : 'p-4 sm:p-8'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex flex-col rounded-2xl border border-gray-200 bg-white shadow-2xl overflow-hidden transition-all ${
          pantallaCompleta
            ? 'w-[99vw] max-w-none h-[97vh] max-h-[97vh]'
            : 'w-[90vw] max-w-6xl h-[84vh] max-h-[84vh]'
        }`}
      >
        <div className="px-4 sm:px-5 py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 shrink-0">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-gray-900 truncate">{docAbierto.nombre}</h3>
            <p className="text-[11px] text-gray-500 font-mono truncate">
              {docAbierto.rutaServidor ||
                construirRutaDestinoServidor(docAbierto.carpetaDestino, entidadId, docAbierto.nombre)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {visorEsImagen && (
              <>
                <button
                  type="button"
                  onClick={() => ajustarZoom(-ZOOM_STEP)}
                  className="h-8 w-8 rounded-xl border bg-white flex items-center justify-center cursor-pointer"
                  title="Alejar"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="px-2 py-1 rounded-lg bg-white border text-xs font-mono">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => ajustarZoom(ZOOM_STEP)}
                  className="h-8 w-8 rounded-xl border bg-white flex items-center justify-center cursor-pointer"
                  title="Acercar"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={resetZoom}
                  className="px-2.5 py-1.5 rounded-xl border bg-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>100%</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setPantallaCompleta((v) => !v)}
              className="px-2.5 py-1.5 rounded-xl border bg-white text-xs font-semibold text-gray-800 hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
              title={pantallaCompleta ? 'Reducir ventana' : 'Pantalla completa'}
            >
              {pantallaCompleta ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>Reducir</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Pantalla completa</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={cerrarDoc}
              className="px-3 py-1.5 rounded-xl border bg-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="h-4 w-4" />
              <span>Cerrar</span>
            </button>
          </div>
        </div>
        {renderContenido(docAbierto)}
      </div>
    </div>
  ) : null;

  return (
    <div className="space-y-5">
      {imagenesCarrusel.length > 0 && imagenActiva && (
        <div className="rounded-2xl border border-gray-200/90 bg-slate-50/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Images className="h-4 w-4 text-[#691C32]" />
              <h3 className="text-xs font-bold text-gray-900">Vista Previa de Imágenes en Carrusel</h3>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-[#691C32]/10 text-[#691C32]">
                {indiceCarrusel + 1} / {imagenesCarrusel.length}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => abrirDoc(imagenActiva)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 bg-white hover:bg-slate-100 text-gray-800 text-[11px] font-semibold cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5 text-[#691C32]" />
                <span>Ver y zoom</span>
              </button>
              <button
                type="button"
                onClick={() => setIndiceCarrusel((p) => (p === 0 ? imagenesCarrusel.length - 1 : p - 1))}
                disabled={imagenesCarrusel.length <= 1}
                className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-gray-200 bg-white disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIndiceCarrusel((p) => (p === imagenesCarrusel.length - 1 ? 0 : p + 1))}
                disabled={imagenesCarrusel.length <= 1}
                className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-gray-200 bg-white disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-3 flex flex-col sm:flex-row items-center gap-4">
            <button
              type="button"
              onClick={() => abrirDoc(imagenActiva)}
              className="h-36 w-full sm:w-44 rounded-lg border border-gray-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ImagenConFallback
                archivo={imagenActiva}
                alt={imagenActiva.nombre}
                className="h-full w-full object-contain"
              />
            </button>
            <div className="flex-1 min-w-0 space-y-2 w-full">
              <p className="text-xs font-bold text-gray-900 truncate">{imagenActiva.nombre}</p>
              <p className="text-[11px] text-gray-500 font-mono truncate">
                {imagenActiva.rutaServidor ||
                  construirRutaDestinoServidor(imagenActiva.carpetaDestino, entidadId, imagenActiva.nombre)}
              </p>
            </div>
          </div>
        </div>
      )}

      {archivos.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {archivos.map((archivo) => {
            const infoTipo = archivo.tipoEtiqueta
              ? {
                  etiqueta: archivo.tipoEtiqueta,
                  badgeClass: archivo.tipoBadgeClass || 'bg-slate-100 text-slate-700 border-slate-200'
                }
              : detectarTipoArchivo(archivo);
            const candidatos = obtenerCandidatosUrl(archivo);
            const tieneVisor = candidatos.length > 0 || esArchivoTextoLegible(archivo);

            return (
              <div
                key={archivo.id}
                className="rounded-xl border border-gray-200/90 bg-white p-3 flex items-center justify-between gap-3 shadow-2xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => tieneVisor && abrirDoc(archivo)}
                    className="h-14 w-14 rounded-lg border border-gray-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center cursor-pointer"
                  >
                    {esArchivoImagen(archivo) && candidatos.length > 0 ? (
                      <ImagenConFallback
                        archivo={archivo}
                        alt={archivo.nombre}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <File className="h-5 w-5 text-[#691C32]" />
                    )}
                  </button>
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs font-bold text-gray-800 truncate">{archivo.nombre}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md border border-rose-200 bg-rose-50 text-[10px] font-semibold text-[#691C32]">
                        {archivo.carpetaDestino || CARPETAS_ARCHIVOS.adjuntos}
                      </span>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold ${infoTipo.badgeClass}`}
                      >
                        {infoTipo.etiqueta}
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-500 font-mono truncate">
                      {formatearTamanoArchivo(archivo.tamano)} · {archivo.fechaCarga}
                    </p>
                  </div>
                </div>

                {onEliminarArchivo && (
                  <button
                    type="button"
                    onClick={() => {
                      if (docAbierto?.id === archivo.id) cerrarDoc();
                      onEliminarArchivo(archivo);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[10px] font-semibold cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Quitar</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-gray-500">Aún no se han cargado archivos a esta alerta.</p>
      )}

      {typeof document !== 'undefined' && modalPortal
        ? createPortal(modalPortal, document.body)
        : modalPortal}
    </div>
  );
}
