import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Save, CheckCircle2 } from 'lucide-react';
import { formService } from '../services/formService';
import EditorDescripcion from './EditorDescripcion';

const DEFAULT_FORM = {
  direccion_id: '',
  area_id: '',
  usuario: 'Guillermo David Manzano Antonio',
  dependencia_solicitante_id: '',
  tipo_alerta_id: '',
  tipo_riesgo_id: '',
  subtipo_riesgo_id: '',
  aduana_id: '',
  punto_tactico_id: '',
  tipo_trafico_id: ''
};

const normalizarTexto = (texto = '') =>
  String(texto)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const buscarIdEnCatalogo = (lista = [], valorBuscado, camposId = [], camposTexto = []) => {
  if (valorBuscado === undefined || valorBuscado === null || String(valorBuscado).trim() === '') {
    return '';
  }

  const buscadoStr = String(valorBuscado).trim();
  const buscadoNorm = normalizarTexto(buscadoStr);

  // 1. Coincidencia exacta por ID
  for (const item of lista) {
    for (const campo of camposId) {
      if (item[campo] !== undefined && item[campo] !== null && String(item[campo]).trim() === buscadoStr) {
        return String(item[campo]);
      }
    }
  }

  // 2. Coincidencia por descripción / nombre
  for (const item of lista) {
    for (const campo of camposTexto) {
      const val = item[campo];
      if (!val) continue;
      const valNorm = normalizarTexto(val);
      if (valNorm === buscadoNorm || valNorm.endsWith(`- ${buscadoNorm}`) || valNorm.includes(buscadoNorm)) {
        for (const campoId of camposId) {
          if (item[campoId] !== undefined && item[campoId] !== null) {
            return String(item[campoId]);
          }
        }
      }
    }
  }

  return '';
};

const obtenerTextoDeCatalogo = (lista = [], idSeleccionado, camposId = [], camposTexto = []) => {
  if (!idSeleccionado && idSeleccionado !== 0) return '';
  const idStr = String(idSeleccionado).trim();

  const encontrado = lista.find((item) =>
    camposId.some((c) => item[c] !== undefined && item[c] !== null && String(item[c]).trim() === idStr)
  );

  if (!encontrado) return '';
  for (const c of camposTexto) {
    if (encontrado[c]) return String(encontrado[c]);
  }
  return '';
};

function Atl_nueva_alerta({ isOpen, onClose, onSaveSuccess, initialData = null }) {
  const isEditMode = Boolean(initialData);

  const [catalogos, setCatalogos] = useState({
    direcciones: [],
    areas: [],
    dependencias: [],
    tipoAlerta: [],
    tipoRiesgo: [],
    subtipoRiesgo: [],
    aduanas: [],
    puntosTacticos: [],
    tipoTrafico: []
  });

  const [formData, setFormData] = useState(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState(false);

  const editorRef = useRef(null);
  const precargaPuntoPendienteRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    if (!isEditMode) {
      setFormData(DEFAULT_FORM);
      precargaPuntoPendienteRef.current = null;
      if (editorRef.current?.setHtml) {
        editorRef.current.setHtml('<p>Justificación Alerta</p>');
      } else {
        editorRef.current?.reset?.();
      }
    } else {
      precargaPuntoPendienteRef.current =
        initialData.punto_tactico_id ?? initialData.puntoTactico ?? null;
    }

    async function cargarCatalogosDesdeBD() {
      try {
        const [direccion, areas, dependencias, tipoAlerta, tipoRiesgo, aduanas, tipoTrafico] = await Promise.all([
          formService.getCatalogo('alt_cat_direccion', 100),
          formService.getCatalogo('alt_cat_area', 100),
          formService.getCatalogo('CAT_Dependencia', 100),
          formService.getCatalogo('CAT_TipoAlerta', 100),
          formService.getCatalogo('CAT_TipoRiesgo', 100),
          formService.getCatalogo('CAT_Aduana', 100),
          formService.getCatalogo('CAT_TipoTrafico', 100)
        ]);

        setCatalogos((prev) => ({
          ...prev,
          direcciones: Array.isArray(direccion) ? direccion : [],
          areas: Array.isArray(areas) ? areas : [],
          dependencias: Array.isArray(dependencias) ? dependencias : [],
          tipoAlerta: Array.isArray(tipoAlerta) ? tipoAlerta : [],
          tipoRiesgo: Array.isArray(tipoRiesgo) ? tipoRiesgo : [],
          aduanas: Array.isArray(aduanas) ? aduanas : [],
          tipoTrafico: Array.isArray(tipoTrafico) ? tipoTrafico : []
        }));

        if (isEditMode && initialData) {
          const direccionId = buscarIdEnCatalogo(
            direccion,
            initialData.direccion_id ?? initialData.direccion,
            ['Id_Direccion', 'id_direccion', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          const areaId = buscarIdEnCatalogo(
            areas,
            initialData.area_id ?? initialData.area,
            ['Id_Area', 'id_area', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          const depId = buscarIdEnCatalogo(
            dependencias,
            initialData.dependencia_solicitante_id ?? initialData.dependencia,
            ['Id_Dependencia', 'id_dependencia', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          const tipoAlertaId = buscarIdEnCatalogo(
            tipoAlerta,
            initialData.tipo_alerta_id ?? initialData.tipoAlerta,
            ['Id_TipoAlerta', 'id_tipo_alerta', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          const tipoRiesgoId = buscarIdEnCatalogo(
            tipoRiesgo,
            initialData.tipo_riesgo_id ?? initialData.tipoRiesgo,
            ['Id_TipoRiesgo', 'id_tiporiesgo', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          const aduanaId = buscarIdEnCatalogo(
            aduanas,
            initialData.aduana_id ?? initialData.aduana,
            ['Id_Aduana', 'id_aduana', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          const traficoId = buscarIdEnCatalogo(
            tipoTrafico,
            initialData.tipo_trafico_id ?? initialData.trafico,
            ['Id_TipoTrafico', 'id_tipotrafico', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          setFormData({
            direccion_id: direccionId || String(initialData.direccion_id ?? ''),
            area_id: areaId,
            usuario: initialData.usuarioAsignado ?? initialData.usuario ?? DEFAULT_FORM.usuario,
            dependencia_solicitante_id: depId,
            tipo_alerta_id: tipoAlertaId,
            tipo_riesgo_id: tipoRiesgoId,
            subtipo_riesgo_id: String(initialData.subtipo_riesgo_id ?? ''),
            aduana_id: aduanaId,
            punto_tactico_id: '',
            tipo_trafico_id: traficoId
          });
        } else {
          setFormData({
            ...DEFAULT_FORM,
            direccion_id: String(direccion?.[0]?.Id_Direccion ?? direccion?.[0]?.id_direccion ?? direccion?.[0]?.id ?? ''),
            area_id: String(areas?.[0]?.Id_Area ?? areas?.[0]?.id_area ?? areas?.[0]?.id ?? ''),
            tipo_alerta_id: String(tipoAlerta?.[0]?.Id_TipoAlerta ?? tipoAlerta?.[0]?.id_tipo_alerta ?? tipoAlerta?.[0]?.id ?? ''),
            aduana_id: String(aduanas?.[0]?.Id_Aduana ?? aduanas?.[0]?.id_aduana ?? aduanas?.[0]?.id ?? '')
          });
        }
      } catch (error) {
        console.error('Error al cargar los catálogos de la base de datos:', error);
      }
    }

    cargarCatalogosDesdeBD();
  }, [isOpen, isEditMode, initialData]);

  // Carga puntos tácticos relacionados por id_aduana cuando cambia aduana_id
  useEffect(() => {
    async function cargarPuntosTacticos() {
      if (!formData.aduana_id && formData.aduana_id !== 0) {
        setCatalogos((prev) => ({ ...prev, puntosTacticos: [] }));
        setFormData((prev) => ({ ...prev, punto_tactico_id: '' }));
        return;
      }

      try {
        const registros = await formService.buscarPorColumna(
          'CAT_PuntoTactico',
          'id_aduana',
          formData.aduana_id,
          50
        );

        const filtrados = registros.filter((item) => {
          const idAduanaItem = item.id_aduana ?? item.Id_Aduana;
          const statBaja = item.stat_baja ?? item.Stat_Baja;
          const coincideAduana = String(idAduanaItem).trim() === String(formData.aduana_id).trim();
          const estaActivo =
            statBaja === undefined || statBaja === null || String(statBaja).toLowerCase() === 'false';
          return coincideAduana && estaActivo;
        });

        setCatalogos((prev) => ({ ...prev, puntosTacticos: filtrados }));

        if (precargaPuntoPendienteRef.current) {
          const puntoId = buscarIdEnCatalogo(
            filtrados,
            precargaPuntoPendienteRef.current,
            ['id_puntotactico', 'Id_PuntoTactico', 'id'],
            ['descripcion', 'Descripcion', 'nombre']
          );
          precargaPuntoPendienteRef.current = null;
          setFormData((prev) => ({ ...prev, punto_tactico_id: puntoId }));
        } else {
          setFormData((prev) => ({ ...prev, punto_tactico_id: '' }));
        }
      } catch (error) {
        console.error('Error al cargar puntos tácticos:', error);
        setCatalogos((prev) => ({ ...prev, puntosTacticos: [] }));
        setFormData((prev) => ({ ...prev, punto_tactico_id: '' }));
      }
    }

    if (isOpen) {
      cargarPuntosTacticos();
    }
  }, [formData.aduana_id, isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const descripcionHtml = isEditMode
        ? initialData?.justificacionHtml ?? ''
        : editorRef.current
          ? editorRef.current.getHtml()
          : '';

      const datosFinales = {
        ...formData,
        ...(isEditMode && initialData?.id ? { id: initialData.id } : {}),
        descripcion: descripcionHtml,
        direccion: obtenerTextoDeCatalogo(catalogos.direcciones, formData.direccion_id, ['Id_Direccion', 'id_direccion', 'id'], ['Descripcion', 'descripcion', 'nombre']),
        area: obtenerTextoDeCatalogo(catalogos.areas, formData.area_id, ['Id_Area', 'id_area', 'id'], ['Descripcion', 'descripcion', 'nombre']),
        dependencia: obtenerTextoDeCatalogo(catalogos.dependencias, formData.dependencia_solicitante_id, ['Id_Dependencia', 'id_dependencia', 'id'], ['Descripcion', 'descripcion', 'nombre']),
        tipoAlerta: obtenerTextoDeCatalogo(catalogos.tipoAlerta, formData.tipo_alerta_id, ['Id_TipoAlerta', 'id_tipo_alerta', 'id'], ['Descripcion', 'descripcion', 'nombre']),
        tipoRiesgo: obtenerTextoDeCatalogo(catalogos.tipoRiesgo, formData.tipo_riesgo_id, ['Id_TipoRiesgo', 'id_tiporiesgo', 'id'], ['Descripcion', 'descripcion', 'nombre']),
        aduana: obtenerTextoDeCatalogo(catalogos.aduanas, formData.aduana_id, ['Id_Aduana', 'id_aduana', 'id'], ['Descripcion', 'descripcion', 'nombre']),
        puntoTactico: obtenerTextoDeCatalogo(catalogos.puntosTacticos, formData.punto_tactico_id, ['id_puntotactico', 'Id_PuntoTactico', 'id'], ['descripcion', 'Descripcion', 'nombre']),
        trafico: obtenerTextoDeCatalogo(catalogos.tipoTrafico, formData.tipo_trafico_id, ['Id_TipoTrafico', 'id_tipotrafico', 'id'], ['Descripcion', 'descripcion', 'nombre'])
      };

      if (isEditMode && typeof formService.actualizarAlerta === 'function') {
        await formService.actualizarAlerta(initialData.id, datosFinales);
      } else if (!isEditMode && typeof formService.guardarAlerta === 'function') {
        await formService.guardarAlerta(datosFinales);
      }

      setSubmitting(false);
      setSuccessMsg(true);

      setTimeout(() => {
        setSuccessMsg(false);
        if (onSaveSuccess) onSaveSuccess(datosFinales);
        onClose();
      }, 700);
    } catch (error) {
      console.error('Error al guardar la alerta:', error);
      setSubmitting(false);
      alert('Hubo un error al guardar la alerta.');
    }
  };

  const tienePuntosTacticos = catalogos.puntosTacticos.length > 0;

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200/80 w-full max-w-5xl min-w-0 overflow-hidden flex flex-col max-h-[92vh] my-auto">
        {/* ENCABEZADO */}
        <div className="relative bg-[#691C32] text-white px-6 py-4 flex justify-between items-center shadow-md shrink-0">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#4E232E]"></div>
          <div className="flex items-center gap-3 pt-1 min-w-0">
            <h2 className="text-sm font-bold tracking-wide text-white uppercase truncate">
              {isEditMode
                ? `Editar Datos Generales de la Alerta #${initialData.id}`
                : 'Nueva Alerta - Datos Generales'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white transition p-1.5 rounded-xl hover:bg-white/10 cursor-pointer pt-1 shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* CONTENIDO DEL FORMULARIO */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1 bg-gray-50/40 min-w-0">
          {successMsg && (
            <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-medium flex items-center gap-2">
              <CheckCircle2 size={16} />
              <span>
                {isEditMode
                  ? '¡Cambios guardados correctamente!'
                  : '¡Alerta registrada correctamente en la base de datos!'}
              </span>
            </div>
          )}

          {/* CAMPOS ORDENADOS */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-w-0">
            {/* 1. Dirección */}
            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Dirección
              </label>
              <select
                name="direccion_id"
                value={formData.direccion_id}
                onChange={handleChange}
                className="w-full min-w-0 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-[#691C32] transition cursor-pointer"
              >
                <option value="">Selecciona una Dirección</option>
                {catalogos.direcciones.map((item, idx) => {
                  const idDir = item.Id_Direccion ?? item.id_direccion ?? item.id;
                  const desc = item.Descripcion ?? item.descripcion ?? item.nombre;
                  return (
                    <option key={idDir ?? idx} value={idDir}>
                      {desc}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* 2. Área */}
            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Área
              </label>
              <select
                name="area_id"
                value={formData.area_id}
                onChange={handleChange}
                className="w-full min-w-0 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-[#691C32] transition cursor-pointer"
              >
                <option value="">Selecciona un Área</option>
                {catalogos.areas.map((item, idx) => {
                  const idArea = item.Id_Area ?? item.id_area ?? item.id;
                  const desc = item.Descripcion ?? item.descripcion ?? item.nombre;
                  return (
                    <option key={idArea ?? idx} value={idArea}>
                      {desc}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* 3. Usuario */}
            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Usuario
              </label>
              <input
                type="text"
                name="usuario"
                value={formData.usuario}
                onChange={handleChange}
                className="w-full min-w-0 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-[#691C32] transition"
              />
            </div>

            {/* 4. Dependencia Solicitante */}
            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Dependencia Solicitante
              </label>
              <select
                name="dependencia_solicitante_id"
                value={formData.dependencia_solicitante_id}
                onChange={handleChange}
                className="w-full min-w-0 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-[#691C32] transition cursor-pointer"
              >
                <option value="">Selecciona Dependencia Solicitante</option>
                {catalogos.dependencias.map((item, idx) => {
                  const idDep = item.Id_Dependencia ?? item.id_dependencia ?? item.id;
                  const desc = item.Descripcion ?? item.descripcion ?? item.nombre;
                  return (
                    <option key={idDep ?? idx} value={idDep}>
                      {desc}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* 5. Tipo de Alerta */}
            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Tipo de Alerta
              </label>
              <select
                name="tipo_alerta_id"
                value={formData.tipo_alerta_id}
                onChange={handleChange}
                className="w-full min-w-0 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-[#691C32] transition cursor-pointer"
              >
                <option value="">Selecciona un Tipo de Alerta</option>
                {catalogos.tipoAlerta.map((item, idx) => {
                  const idTipo = item.Id_TipoAlerta ?? item.id_tipo_alerta ?? item.id;
                  const desc = item.Descripcion ?? item.descripcion ?? item.nombre;
                  return (
                    <option key={idTipo ?? idx} value={idTipo}>
                      {desc}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* 6. Tipo de Riesgo */}
            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Tipo de Riesgo
              </label>
              <select
                name="tipo_riesgo_id"
                value={formData.tipo_riesgo_id}
                onChange={handleChange}
                className="w-full min-w-0 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-[#691C32] transition cursor-pointer"
              >
                <option value="">Selecciona un Tipo de Riesgo</option>
                {catalogos.tipoRiesgo.map((item, idx) => {
                  const idRiesgo = item.Id_TipoRiesgo ?? item.id_tiporiesgo ?? item.id;
                  const desc = item.Descripcion ?? item.descripcion ?? item.nombre;
                  return (
                    <option key={idRiesgo ?? idx} value={idRiesgo}>
                      {desc}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* 7. Subtipo de Riesgo */}
            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Subtipo de Riesgo
              </label>
              <select
                name="subtipo_riesgo_id"
                value={formData.subtipo_riesgo_id}
                onChange={handleChange}
                className="w-full min-w-0 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-[#691C32] transition cursor-pointer"
              >
                <option value="">Selecciona un Subtipo de Riesgo</option>
                {catalogos.subtipoRiesgo.map((item, idx) => {
                  const idSubRiesgo = item.Id_SubtipoRiesgo ?? item.id_subtipo_riesgo ?? item.id;
                  const desc = item.Descripcion ?? item.descripcion ?? item.nombre;
                  return (
                    <option key={idSubRiesgo ?? idx} value={idSubRiesgo}>
                      {desc}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* 8. Aduana */}
            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Aduana
              </label>
              <select
                name="aduana_id"
                value={formData.aduana_id}
                onChange={handleChange}
                className="w-full min-w-0 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-[#691C32] transition cursor-pointer"
              >
                <option value="">Selecciona una Aduana</option>
                {catalogos.aduanas
                  .filter((item) => {
                    const statBaja = item.Stat_Baja ?? item.stat_baja;
                    return (
                      statBaja === undefined ||
                      statBaja === null ||
                      String(statBaja).toLowerCase() === 'false'
                    );
                  })
                  .map((item, idx) => {
                    const idAduana = item.Id_Aduana ?? item.id_aduana ?? item.id;
                    const descripcion = item.Descripcion ?? item.descripcion ?? item.nombre;
                    return (
                      <option key={idAduana ?? idx} value={idAduana}>
                        {idAduana !== undefined && idAduana !== null
                          ? `${idAduana} - ${descripcion}`
                          : descripcion}
                      </option>
                    );
                  })}
              </select>
            </div>

            {/* 9. Punto Táctico */}
            {tienePuntosTacticos && (
              <div className="space-y-1 min-w-0">
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                  Punto Táctico
                </label>
                <select
                  name="punto_tactico_id"
                  value={formData.punto_tactico_id}
                  onChange={handleChange}
                  className="w-full min-w-0 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-[#691C32] transition cursor-pointer"
                >
                  <option value="">Selecciona un Punto Táctico</option>
                  {catalogos.puntosTacticos.map((item, idx) => {
                    const idPunto = item.id_puntotactico ?? item.Id_PuntoTactico ?? item.id;
                    const descripcion = item.descripcion ?? item.Descripcion ?? item.nombre;
                    return (
                      <option key={idPunto ?? idx} value={idPunto}>
                        {descripcion}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {/* 10. Tipo de Tráfico */}
            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Tipo de Tráfico
              </label>
              <select
                name="tipo_trafico_id"
                value={formData.tipo_trafico_id}
                onChange={handleChange}
                className="w-full min-w-0 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-[#691C32] transition cursor-pointer"
              >
                <option value="">Selecciona un Tipo de Tráfico</option>
                {catalogos.tipoTrafico.map((item, idx) => {
                  const idTrafico = item.Id_TipoTrafico ?? item.id_tipotrafico ?? item.id;
                  const desc = item.Descripcion ?? item.descripcion ?? item.nombre;
                  return (
                    <option key={idTrafico ?? idx} value={idTrafico}>
                      {desc}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {/* EDITOR DE TEXTO ENRIQUECIDO (Solo visible en Alta de Nueva Alerta) 
          {!isEditMode && (
            <div className="min-w-0">
              <EditorDescripcion ref={editorRef} />
            </div>
          )}*/}

          
          {/* PIE DEL MODAL */}
          <div className="pt-4 border-t border-gray-200/80 flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs px-5 py-2.5 rounded-xl transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bg-[#691C32] hover:bg-[#521527] text-white font-bold text-xs px-6 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-2 shadow-md"
            >
              <Save size={15} />
              <span>
                {submitting
                  ? 'Guardando...'
                  : isEditMode
                    ? 'Actualizar Alerta'
                    : 'Guardar Alerta'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

export default Atl_nueva_alerta;