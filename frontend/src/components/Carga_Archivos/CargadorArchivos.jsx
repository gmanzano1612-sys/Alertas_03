import React, { useEffect, useRef, useState } from 'react';
import { FolderOpen, Paperclip, Upload, X } from 'lucide-react';
import {
  ARCHIVOS_UPLOAD_ENDPOINT,
  CARPETAS_ARCHIVOS,
  MAX_FILE_SIZE_MB,
  construirRutaDestinoServidor,
  detectarTipoArchivo,
  esArchivoTextoLegible,
  formatearTamanoArchivo,
  leerContenidoTextoArchivo,
  normalizarCarpetaDestino,
  procesarImagenOptimizadaYMiniatura,
  RUTA_BASE_ARCHIVOS
} from './archivosUtils';

export default function CargadorArchivos({
  entidadId = 'sin_id',
  uploadUrl = ARCHIVOS_UPLOAD_ENDPOINT,
  onArchivosSubidos,
  onUrlsGeneradas,
  resetKey = 0
}) {
  const inputRef = useRef(null);
  const urlsLocalesRef = useRef(new Set());

  const [carpetaDestino, setCarpetaDestino] = useState(CARPETAS_ARCHIVOS.adjuntos);
  const [arrastrando, setArrastrando] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [pendientes, setPendientes] = useState([]);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    setPendientes([]);
    setError('');
    setAviso('');
  }, [resetKey]);

  const registrarUrl = (url) => {
    if (!url) return;
    urlsLocalesRef.current.add(url);
    onUrlsGeneradas?.(url);
  };

  const procesarSeleccion = async (listaArchivos) => {
    if (!listaArchivos || listaArchivos.length === 0) return;

    setProcesando(true);
    setAviso('');
    const maxBytes = MAX_FILE_SIZE_MB * 1024 * 1024;
    const carpetaActual = normalizarCarpetaDestino(carpetaDestino);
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
        registrarUrl(imgProcesada.thumbUrl);
        registrarUrl(imgProcesada.fullUrl);
      } else {
        fileUrl = URL.createObjectURL(archivo);
        registrarUrl(fileUrl);
      }

      const contenidoTexto = esArchivoTextoLegible(archivo)
        ? await leerContenidoTextoArchivo(archivo)
        : '';

      validos.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        nombre: archivo.name,
        carpetaDestino: carpetaActual,
        rutaBase: RUTA_BASE_ARCHIVOS,
        rutaServidor: construirRutaDestinoServidor(carpetaActual, entidadId, archivo.name),
        tamano: tamanoEfectivo,
        mimeType: imgProcesada?.blobOptimizado?.type || archivo.type || 'application/octet-stream',
        categoria: infoTipo.categoria,
        tipoEtiqueta: infoTipo.etiqueta,
        tipoBadgeClass: infoTipo.badgeClass,
        thumbnailUrl: imgProcesada?.thumbUrl || null,
        fullUrl: imgProcesada?.fullUrl || null,
        blobOptimizado: imgProcesada?.blobOptimizado || null,
        archivoOriginal: archivo,
        fileUrl,
        contenidoTexto,
        fechaCarga: new Date().toISOString().slice(0, 16).replace('T', ' ')
      });
    }

    setError(
      rechazados.length > 0
        ? `Superan el límite de ${MAX_FILE_SIZE_MB} MB: ${rechazados.join(', ')}`
        : ''
    );
    if (validos.length > 0) {
      setPendientes((prev) => [...prev, ...validos]);
    }
    setProcesando(false);
  };

  const subirLote = async (lote) => {
    const formData = new FormData();
    formData.append('alertaId', String(entidadId));
    formData.append('rutaBase', RUTA_BASE_ARCHIVOS);

    const metadatos = lote.map((item, idx) => {
      const carpeta = normalizarCarpetaDestino(item.carpetaDestino || carpetaDestino);
      const payloadBlob = item.blobOptimizado || item.archivoOriginal;
      if (payloadBlob) formData.append('archivos', payloadBlob, item.nombre);
      formData.append(`carpetas[${idx}]`, carpeta);
      return {
        id: item.id,
        nombre: item.nombre,
        carpetaDestino: carpeta,
        rutaServidor: construirRutaDestinoServidor(carpeta, entidadId, item.nombre)
      };
    });
    formData.append('metadatos', JSON.stringify(metadatos));

    const resp = await fetch(uploadUrl, { method: 'POST', body: formData });
    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      throw new Error(errData?.detail || `Error ${resp.status} al guardar archivos en el servidor.`);
    }

    const data = await resp.json().catch(() => ({}));
    const guardados = Array.isArray(data?.archivos) ? data.archivos : [];

    return lote.map((item, idx) => {
      const rem = guardados[idx] || {};
      const carpeta = normalizarCarpetaDestino(rem.carpetaDestino || item.carpetaDestino);
      return {
        ...item,
        nombre: rem.nombre || item.nombre, // Nombre final con hash salado (an_01_alerta_...)
        nombreOriginal: rem.nombreOriginal || item.nombre, // Nombre original que subió el usuario
        sha256Contenido: rem.sha256Contenido || null,
        carpetaDestino: carpeta,
        rutaRelativa: rem.rutaRelativa || item.rutaRelativa || null,
        rutaServidor: rem.rutaServidor || item.rutaServidor,
        urlPublica: rem.urlPublica || rem.url || item.urlPublica || null,
        guardadoEnServidor: true
      };
    });
  };

  const confirmarCarga = async () => {
    if (pendientes.length === 0) {
      inputRef.current?.click();
      return;
    }

    setProcesando(true);
    setError('');
    setAviso('');

    let loteFinal = pendientes;
    let sincronizado = false;

    try {
      loteFinal = await subirLote(pendientes);
      sincronizado = true;
    } catch (err) {
      setError(
        `${err?.message || 'No se pudo conectar al endpoint de carga.'} Se mantuvieron en vista local.`
      );
    }

    setPendientes([]);
    setProcesando(false);
    onArchivosSubidos?.(loteFinal);

    if (sincronizado) {
      const carpetas = Array.from(
        new Set(loteFinal.map((a) => normalizarCarpetaDestino(a.carpetaDestino)))
      ).join(' / ');
      setAviso(`Guardados en ${RUTA_BASE_ARCHIVOS}\\${carpetas}.`);
    }
  };

  const quitarPendiente = (id) => {
    const obj = pendientes.find((item) => item.id === id);
    [obj?.thumbnailUrl, obj?.fullUrl, obj?.fileUrl].forEach((u) => {
      if (!u) return;
      try { URL.revokeObjectURL(u); } catch {}
      urlsLocalesRef.current.delete(u);
    });
    setPendientes((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-gray-500">
          Destino:{' '}
          <span className="font-mono text-gray-700">
            {construirRutaDestinoServidor(carpetaDestino, entidadId)}
          </span>{' '}
          (máx. {MAX_FILE_SIZE_MB} MB).
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-800 shadow-2xs">
            <FolderOpen className="h-3.5 w-3.5 text-[#691C32]" />
            <select
              value={carpetaDestino}
              onChange={(e) => setCarpetaDestino(normalizarCarpetaDestino(e.target.value))}
              className="bg-transparent text-xs font-semibold text-gray-800 focus:outline-none cursor-pointer"
            >
              <option value={CARPETAS_ARCHIVOS.adjuntos}>Adjuntos</option>
              <option value={CARPETAS_ARCHIVOS.anexos}>Anexos</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={procesando}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-gray-800 font-semibold text-xs px-3.5 py-2 transition cursor-pointer shadow-2xs"
          >
            <Paperclip className="h-3.5 w-3.5 text-[#691C32]" />
            <span>Seleccionar Archivos</span>
          </button>

          <button
            type="button"
            onClick={confirmarCarga}
            disabled={procesando}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#691C32] hover:bg-[#521527] disabled:opacity-60 text-white font-bold text-xs px-4 py-2 transition cursor-pointer shadow-xs"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>
              {procesando
                ? 'Guardando...'
                : pendientes.length > 0
                ? `Cargar archivos (${pendientes.length})`
                : 'Cargar archivos'}
            </span>
          </button>
        </div>

        <input
          ref={inputRef}
          type="file"
          multiple
          onChange={(e) => {
            procesarSeleccion(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          procesarSeleccion(e.dataTransfer?.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`rounded-xl border-2 border-dashed p-5 text-center transition cursor-pointer ${
          arrastrando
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
          Se enviarán a <span className="font-mono">{RUTA_BASE_ARCHIVOS}\{carpetaDestino}</span>
        </p>
      </div>

      {aviso && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
          {aviso}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {pendientes.length > 0 && (
        <div className="rounded-xl border border-amber-200/90 bg-amber-50/40 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-950">
              Listos para cargar ({pendientes.length})
            </span>
            <button
              type="button"
              onClick={confirmarCarga}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#691C32] hover:bg-[#521527] text-white font-bold text-[11px] px-3 py-1.5 cursor-pointer"
            >
              <Upload className="h-3 w-3" />
              <span>Cargar archivos</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {pendientes.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-amber-200 bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-gray-800 truncate">{item.nombre}</p>
                  <p className="text-[10px] text-gray-500 font-mono truncate">
                    {item.carpetaDestino} · {item.tipoEtiqueta} · {formatearTamanoArchivo(item.tamano)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => quitarPendiente(item.id)}
                  className="p-1 rounded-md text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}