import React, { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Save, CheckCircle2, FileText } from 'lucide-react';
import { formService } from '../services/formService';
import EditorDescripcion from './EditorDescripcion';
import datosTxtInicial from './Datos.txt?raw';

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

const STORAGE_KEY_HISTORIAL_BD = 'alerta_sim_bd_filas';
const ENDPOINT_ESCRITURA_DIRECTA = '/__simular-db-txt';

const esStatBajaTrue = (item) => {
  const val = item?.Stat_Baja ?? item?.stat_baja;
  return val === true || String(val).trim().toLowerCase() === 'true';
};

const obtenerIdTipoRiesgoSubtipo = (item) =>
  item?.Id_TipoRiesgo ??
  item?.id_tiporiesgo ??
  item?.id_tipo_riesgo ??
  item?.Id_Tipo_Riesgo ??
  '';

const normalizarLista = (cat) => {
  if (Array.isArray(cat)) return cat;
  if (Array.isArray(cat?.results)) return cat.results;
  if (Array.isArray(cat?.data)) return cat.data;
  return [];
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

  for (const item of lista) {
    for (const campo of camposId) {
      if (item[campo] !== undefined && item[campo] !== null && String(item[campo]).trim() === buscadoStr) {
        return String(item[campo]);
      }
    }
  }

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

const resolverNombreUsuario = (usuarioObj) => {
  if (!usuarioObj) return '';
  const nombreCompleto = `${usuarioObj.first_name ?? ''} ${usuarioObj.last_name ?? ''}`.trim();
  if (nombreCompleto) return nombreCompleto;
  if (usuarioObj.nombre_completo) return String(usuarioObj.nombre_completo).trim();
  if (usuarioObj.usuario) return String(usuarioObj.usuario).trim();
  if (usuarioObj.username) return String(usuarioObj.username).trim();
  return '';
};

const toIntOrNull = (val) => {
  if (val === undefined || val === null || String(val).trim() === '') return null;
  const num = Number(val);
  return Number.isNaN(num) ? String(val).trim() : num;
};

// Construye un objeto con estructura de registro de base de datos
const construirFilaBaseDatos = (datosFinales, isEditMode, initialData) => ({
  id_alerta: isEditMode ? toIntOrNull(initialData?.id) : null,
  id_direccion: toIntOrNull(datosFinales.direccion_id),
  id_area: toIntOrNull(datosFinales.area_id),
  usuario: datosFinales.usuario || null,
  id_dependencia_solicitante: toIntOrNull(datosFinales.dependencia_solicitante_id),
  id_tipo_alerta: toIntOrNull(datosFinales.tipo_alerta_id),
  id_tipo_riesgo: toIntOrNull(datosFinales.tipo_riesgo_id),
  id_subtipo_riesgo: toIntOrNull(datosFinales.subtipo_riesgo_id),
  id_aduana: toIntOrNull(datosFinales.aduana_id),
  id_punto_tactico: toIntOrNull(datosFinales.punto_tactico_id),
  id_tipo_trafico: toIntOrNull(datosFinales.tipo_trafico_id),
  descripcion_html: datosFinales.descripcion || '',
  stat_baja: true,
  fecha_registro: new Date().toISOString(),
  catalogo_referencia: {
    direccion: datosFinales.direccion || null,
    area: datosFinales.area || null,
    dependencia: datosFinales.dependencia || null,
    tipo_alerta: datosFinales.tipoAlerta || null,
    tipo_riesgo: datosFinales.tipoRiesgo || null,
    subtipo_riesgo: datosFinales.subtipoRiesgo || null,
    aduana: datosFinales.aduana || null,
    punto_tactico: datosFinales.puntoTactico || null,
    tipo_trafico: datosFinales.trafico || null
  }
});

const formatearRegistroComoTablaBD = (fila, numeroFila) =>
  [
    `-- TABLA: public."ALT_Alerta" | FILA #${numeroFila} | FECHA: ${fila.fecha_registro}`,
    `INSERT INTO public."ALT_Alerta" ("Id_Direccion", "Id_Area", "Usuario", "Id_DependenciaSolicitante", "Id_TipoAlerta", "Id_TipoRiesgo", "Id_SubtipoRiesgo", "Id_Aduana", "Id_PuntoTactico", "Id_TipoTrafico", "Descripcion", "Stat_Baja")`,
    `VALUES (${fila.id_direccion ?? 'NULL'}, ${fila.id_area ?? 'NULL'}, ${fila.usuario ? `'${String(fila.usuario).replace(/'/g, "''")}'` : 'NULL'}, ${fila.id_dependencia_solicitante ?? 'NULL'}, ${fila.id_tipo_alerta ?? 'NULL'}, ${fila.id_tipo_riesgo ?? 'NULL'}, ${fila.id_subtipo_riesgo ?? 'NULL'}, ${fila.id_aduana ?? 'NULL'}, ${fila.id_punto_tactico ?? 'NULL'}, ${fila.id_tipo_trafico ?? 'NULL'}, ${fila.descripcion_html ? `'${String(fila.descripcion_html).replace(/'/g, "''")}'` : 'NULL'}, ${fila.stat_baja ? 'TRUE' : 'FALSE'});`,
    `/* ROW_JSON: ${JSON.stringify(fila)} */`,
    ``
  ].join('\n');

const escribirEnDatosTxtExistente = async (filaBD) => {
  let filas = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HISTORIAL_BD);
    if (raw) filas = JSON.parse(raw);
    if (!Array.isArray(filas)) filas = [];
  } catch {
    filas = [];
  }

  filas.push(filaBD);
  localStorage.setItem(STORAGE_KEY_HISTORIAL_BD, JSON.stringify(filas));

  const bloqueSQL = formatearRegistroComoTablaBD(filaBD, filas.length);

  // Escribe directamente en src/components/Datos.txt vía middleware/endpoint del servidor
  const resp = await fetch(ENDPOINT_ESCRITURA_DIRECTA, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contenido: bloqueSQL })
  });

  if (!resp.ok) {
    throw new Error(`No se pudo escribir directamente en Datos.txt (${resp.status})`);
  }
};

const copiarContenidoAcumuladoAlPortapapeles = async () => {
  let filas = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HISTORIAL_BD);
    if (raw) filas = JSON.parse(raw);
  } catch {
    filas = [];
  }

  const texto = [
    (datosTxtInicial || '').trim(),
    ...filas.map((f, idx) => formatearRegistroComoTablaBD(f, idx + 1))
  ]
    .filter(Boolean)
    .join('\n\n');

  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(texto);
  }
};

async function obtenerUsuarioActivo(userData) {
  if (
    userData &&
    (userData.username ||
      userData.first_name ||
      userData.last_name ||
      userData.id_direccion !== undefined ||
      userData.id_area !== undefined ||
      userData.id_dependencia !== undefined ||
      userData.dependencia_id !== undefined)
  ) {
    return userData;
  }

  try {
    const token = localStorage.getItem('token');
    if (token) {
      const response = await fetch('http://localhost:8000/api/usuario/perfil/', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        return await response.json();
      }
    }
  } catch (e) {
    // Continúa con valores por defecto si no hay sesión o falla la red
  }

  return {
    username: 'Guillermo David Manzano Antonio',
    id_direccion: 1,
    id_area: 2,
    id_dependencia: 20
  };
}

function Atl_nueva_alerta({ isOpen, onClose, onSaveSuccess, initialData = null, userData = null }) {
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
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const editorRef = useRef(null);
  const precargaPuntoPendienteRef = useRef(null);
  const precargaSubtipoPendienteRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (!isEditMode) {
      setFormData(DEFAULT_FORM);
      precargaPuntoPendienteRef.current = null;
      precargaSubtipoPendienteRef.current = null;
      if (editorRef.current?.setHtml) {
        editorRef.current.setHtml('<p>Justificación Alerta</p>');
      } else {
        editorRef.current?.reset?.();
      }
    } else {
      precargaPuntoPendienteRef.current =
        initialData.punto_tactico_id ?? initialData.puntoTactico ?? null;
      precargaSubtipoPendienteRef.current =
        initialData.subtipo_riesgo_id ?? initialData.subtipoRiesgo ?? null;
    }

    async function cargarCatalogosYDatosIniciales() {
      try {
        const [
          direccionesRaw,
          areasRaw,
          dependenciasRaw,
          tipoAlertaRaw,
          tipoRiesgoRaw,
          subtipoRiesgoRaw,
          aduanasRaw,
          tipoTraficoRaw,
          usuarioActivo
        ] = await Promise.all([
          formService.getCatalogo('alt_cat_direccion', 100),
          formService.getCatalogo('alt_cat_area', 100),
          formService.getCatalogo('CAT_Dependencia', 100),
          formService.getCatalogo('CAT_TipoAlerta', 100),
          formService.getCatalogo('CAT_TipoRiesgo', 100),
          formService.getCatalogo('CAT_SubtipoRiesgo', 100).catch(() => []),
          formService.getCatalogo('CAT_Aduana', 100),
          formService.getCatalogo('CAT_TipoTrafico', 100),
          obtenerUsuarioActivo(userData)
        ]);

        const listaDirecciones = normalizarLista(direccionesRaw).filter(esStatBajaTrue);
        const listaAreas = normalizarLista(areasRaw).filter(esStatBajaTrue);
        const listaDependencias = normalizarLista(dependenciasRaw).filter(esStatBajaTrue);
        const tiposAlertaActivos = normalizarLista(tipoAlertaRaw).filter(esStatBajaTrue);
        const listaTipoRiesgo = normalizarLista(tipoRiesgoRaw).filter(esStatBajaTrue);
        const listaSubtipoRiesgo = normalizarLista(subtipoRiesgoRaw).filter(esStatBajaTrue);
        const listaAduanas = normalizarLista(aduanasRaw).filter(esStatBajaTrue);
        const listaTipoTrafico = normalizarLista(tipoTraficoRaw).filter(esStatBajaTrue);

        setCatalogos((prev) => ({
          ...prev,
          direcciones: listaDirecciones,
          areas: listaAreas,
          dependencias: listaDependencias,
          tipoAlerta: tiposAlertaActivos,
          tipoRiesgo: listaTipoRiesgo,
          subtipoRiesgo: listaSubtipoRiesgo,
          aduanas: listaAduanas,
          tipoTrafico: listaTipoTrafico
        }));

        const nombreUsuarioPrecargado = resolverNombreUsuario(usuarioActivo) || DEFAULT_FORM.usuario;

        if (isEditMode && initialData) {
          const areaId = buscarIdEnCatalogo(
            listaAreas,
            initialData.area_id ?? initialData.area,
            ['Id_Area', 'id_area', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          let direccionId = buscarIdEnCatalogo(
            listaDirecciones,
            initialData.direccion_id ?? initialData.direccion,
            ['Id_Direccion', 'id_direccion', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          if (!direccionId && areaId) {
            const areaObj = listaAreas.find(
              (a) => String(a.id_area ?? a.Id_Area ?? a.id).trim() === String(areaId).trim()
            );
            if (areaObj) {
              direccionId = buscarIdEnCatalogo(
                listaDirecciones,
                areaObj.id_direccion ?? areaObj.Id_Direccion,
                ['Id_Direccion', 'id_direccion', 'id'],
                ['Descripcion', 'descripcion', 'nombre']
              );
            }
          }

          const depId = buscarIdEnCatalogo(
            listaDependencias,
            initialData.dependencia_solicitante_id ?? initialData.dependencia,
            ['Id_Dependencia', 'id_dependencia', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          const tipoAlertaId = buscarIdEnCatalogo(
            tiposAlertaActivos,
            initialData.tipo_alerta_id ?? initialData.tipoAlerta,
            ['Id_TipoAlerta', 'id_tipo_alerta', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          const tipoRiesgoId = buscarIdEnCatalogo(
            listaTipoRiesgo,
            initialData.tipo_riesgo_id ?? initialData.tipoRiesgo,
            ['Id_TipoRiesgo', 'id_tiporiesgo', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          const subtiposDeRiesgoInicial = tipoRiesgoId
            ? listaSubtipoRiesgo.filter(
                (s) => String(obtenerIdTipoRiesgoSubtipo(s)).trim() === String(tipoRiesgoId).trim()
              )
            : [];

          const subtipoRiesgoId = buscarIdEnCatalogo(
            subtiposDeRiesgoInicial,
            initialData.subtipo_riesgo_id ?? initialData.subtipoRiesgo,
            ['Id_SubtipoRiesgo', 'id_subtipo_riesgo', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          const aduanaId = buscarIdEnCatalogo(
            listaAduanas,
            initialData.aduana_id ?? initialData.aduana,
            ['Id_Aduana', 'id_aduana', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          const traficoId = buscarIdEnCatalogo(
            listaTipoTrafico,
            initialData.tipo_trafico_id ?? initialData.trafico,
            ['Id_TipoTrafico', 'id_tipotrafico', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          setFormData({
            direccion_id: direccionId,
            area_id: areaId,
            usuario: initialData.usuarioAsignado ?? initialData.usuario ?? nombreUsuarioPrecargado,
            dependencia_solicitante_id: depId,
            tipo_alerta_id: tipoAlertaId,
            tipo_riesgo_id: tipoRiesgoId,
            subtipo_riesgo_id: subtipoRiesgoId,
            aduana_id: aduanaId,
            punto_tactico_id: '',
            tipo_trafico_id: traficoId
          });
        } else {
          const areaUsuarioId = buscarIdEnCatalogo(
            listaAreas,
            usuarioActivo?.id_area ?? usuarioActivo?.area_id ?? 2,
            ['Id_Area', 'id_area', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          let direccionUsuarioId = buscarIdEnCatalogo(
            listaDirecciones,
            usuarioActivo?.id_direccion ?? usuarioActivo?.direccion_id ?? 1,
            ['Id_Direccion', 'id_direccion', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          if (!direccionUsuarioId && areaUsuarioId) {
            const areaObj = listaAreas.find(
              (a) => String(a.id_area ?? a.Id_Area ?? a.id).trim() === String(areaUsuarioId).trim()
            );
            if (areaObj) {
              direccionUsuarioId = buscarIdEnCatalogo(
                listaDirecciones,
                areaObj.id_direccion ?? areaObj.Id_Direccion,
                ['Id_Direccion', 'id_direccion', 'id'],
                ['Descripcion', 'descripcion', 'nombre']
              );
            }
          }

          const areaPerteneceADireccion = listaAreas.some((a) => {
            const idA = String(a.id_area ?? a.Id_Area ?? a.id).trim();
            const idD = String(a.id_direccion ?? a.Id_Direccion ?? '').trim();
            return idA === String(areaUsuarioId).trim() && idD === String(direccionUsuarioId).trim();
          });

          const areasDeDir = listaAreas.filter(
            (a) => String(a.id_direccion ?? a.Id_Direccion ?? '').trim() === String(direccionUsuarioId).trim()
          );

          const areaFinalId = areaPerteneceADireccion
            ? areaUsuarioId
            : String(areasDeDir[0]?.id_area ?? areasDeDir[0]?.Id_Area ?? areasDeDir[0]?.id ?? '');

          const dependenciaUsuarioId = buscarIdEnCatalogo(
            listaDependencias,
            usuarioActivo?.id_dependencia ?? usuarioActivo?.dependencia_id ?? 20,
            ['Id_Dependencia', 'id_dependencia', 'id'],
            ['Descripcion', 'descripcion', 'nombre']
          );

          const tipoAlertaPrecargadoId =
            buscarIdEnCatalogo(
              tiposAlertaActivos,
              1,
              ['Id_TipoAlerta', 'id_tipo_alerta', 'id'],
              ['Descripcion', 'descripcion', 'nombre']
            ) ||
            String(
              tiposAlertaActivos[0]?.Id_TipoAlerta ??
                tiposAlertaActivos[0]?.id_tipo_alerta ??
                tiposAlertaActivos[0]?.id ??
                ''
            );

          setFormData({
            ...DEFAULT_FORM,
            direccion_id: direccionUsuarioId,
            area_id: areaFinalId,
            usuario: nombreUsuarioPrecargado,
            dependencia_solicitante_id: dependenciaUsuarioId,
            tipo_alerta_id: tipoAlertaPrecargadoId,
            aduana_id: String(
              listaAduanas[0]?.Id_Aduana ?? listaAduanas[0]?.id_aduana ?? listaAduanas[0]?.id ?? ''
            )
          });
        }
      } catch (error) {
        console.error('Error al cargar los catálogos de la base de datos:', error);
      }
    }

    cargarCatalogosYDatosIniciales();
  }, [isOpen, isEditMode, initialData, userData]);

  const areasFiltradas = useMemo(() => {
    if (!formData.direccion_id && formData.direccion_id !== 0) return [];
    const dirStr = String(formData.direccion_id).trim();
    return catalogos.areas.filter((item) => {
      if (!esStatBajaTrue(item)) return false;
      const idDirArea = item.id_direccion ?? item.Id_Direccion;
      return String(idDirArea ?? '').trim() === dirStr;
    });
  }, [catalogos.areas, formData.direccion_id]);

  const subtiposRiesgoFiltrados = useMemo(() => {
    if (!formData.tipo_riesgo_id && formData.tipo_riesgo_id !== 0) return [];
    const riesgoStr = String(formData.tipo_riesgo_id).trim();
    return catalogos.subtipoRiesgo.filter((item) => {
      if (!esStatBajaTrue(item)) return false;
      const idRiesgoItem = obtenerIdTipoRiesgoSubtipo(item);
      return String(idRiesgoItem ?? '').trim() === riesgoStr;
    });
  }, [catalogos.subtipoRiesgo, formData.tipo_riesgo_id]);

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

        const filtrados = normalizarLista(registros).filter((item) => {
          const idAduanaItem = item.id_aduana ?? item.Id_Aduana;
          const coincideAduana = String(idAduanaItem).trim() === String(formData.aduana_id).trim();
          return coincideAduana && esStatBajaTrue(item);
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

    if (name === 'direccion_id') {
      setFormData((prev) => ({
        ...prev,
        direccion_id: value,
        area_id: ''
      }));
      return;
    }

    if (name === 'tipo_riesgo_id') {
      setFormData((prev) => ({
        ...prev,
        tipo_riesgo_id: value,
        subtipo_riesgo_id: ''
      }));
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');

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
        subtipoRiesgo: obtenerTextoDeCatalogo(catalogos.subtipoRiesgo, formData.subtipo_riesgo_id, ['Id_SubtipoRiesgo', 'id_subtipo_riesgo', 'id'], ['Descripcion', 'descripcion', 'nombre']),
        aduana: obtenerTextoDeCatalogo(catalogos.aduanas, formData.aduana_id, ['Id_Aduana', 'id_aduana', 'id'], ['Descripcion', 'descripcion', 'nombre']),
        puntoTactico: obtenerTextoDeCatalogo(catalogos.puntosTacticos, formData.punto_tactico_id, ['id_puntotactico', 'Id_PuntoTactico', 'id'], ['descripcion', 'Descripcion', 'nombre']),
        trafico: obtenerTextoDeCatalogo(catalogos.tipoTrafico, formData.tipo_trafico_id, ['Id_TipoTrafico', 'id_tipotrafico', 'id'], ['Descripcion', 'descripcion', 'nombre'])
      };

      const filaBD = construirFilaBaseDatos(datosFinales, isEditMode, initialData);
      await escribirEnDatosTxtExistente(filaBD);

      setSubmitting(false);
      setSuccessMsg('¡Registro agregado directamente a src/components/Datos.txt con estructura de BD!');

      setTimeout(() => {
        setSuccessMsg('');
        if (onSaveSuccess) onSaveSuccess(filaBD);
        onClose();
      }, 700);
    } catch (error) {
      console.error('Error al escribir en src/components/Datos.txt:', error);
      setSubmitting(false);
      setErrorMsg(
        'No se pudo escribir directo en src/components/Datos.txt. Agrega el middleware en vite.config.js para escritura directa en disco.'
      );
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
        <div className="relative bg-[#691C32] text-white px-6 py-4 flex justify-between items-center shadow-md shrink-0">
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#4E232E]"></div>
          <div className="flex items-center gap-3 pt-1 min-w-0">
            <h2 className="text-sm font-bold tracking-wide text-white uppercase truncate">
              {isEditMode
                ? `Editar Datos Generales de la Alerta #${initialData.id}`
                : 'Nueva Alerta - Datos Generales (Simulación BD Datos.txt)'}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1 bg-gray-50/40 min-w-0">
          {successMsg && (
            <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-medium flex items-center gap-2">
              <CheckCircle2 size={16} />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-amber-50 text-amber-900 border border-amber-200 rounded-xl text-xs font-medium">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 min-w-0">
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

            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Área
              </label>
              <select
                name="area_id"
                value={formData.area_id}
                onChange={handleChange}
                disabled={!formData.direccion_id}
                className="w-full min-w-0 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-[#691C32] transition cursor-pointer disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
              >
                <option value="">
                  {formData.direccion_id
                    ? 'Selecciona un Área'
                    : 'Selecciona primero una Dirección'}
                </option>
                {areasFiltradas.map((item, idx) => {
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

            <div className="space-y-1 min-w-0">
              <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block">
                Subtipo de Riesgo
              </label>
              <select
                name="subtipo_riesgo_id"
                value={formData.subtipo_riesgo_id}
                onChange={handleChange}
                disabled={!formData.tipo_riesgo_id}
                className="w-full min-w-0 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs text-gray-700 focus:outline-none focus:border-[#691C32] transition cursor-pointer disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
              >
                <option value="">
                  {formData.tipo_riesgo_id
                    ? 'Selecciona un Subtipo de Riesgo'
                    : 'Selecciona primero un Tipo de Riesgo'}
                </option>
                {subtiposRiesgoFiltrados.map((item, idx) => {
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
                {catalogos.aduanas.map((item, idx) => {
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

          {!isEditMode && (
            <div className="min-w-0">
              <EditorDescripcion ref={editorRef} />
            </div>
          )}

          <div className="pt-4 border-t border-gray-200/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs px-5 py-2.5 rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={copiarContenidoAcumuladoAlPortapapeles}
                className="bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 font-semibold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-1.5"
                title="Copiar estructura BD acumulada"
              >
                <FileText size={14} />
                <span>Copiar estructura BD</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="bg-[#691C32] hover:bg-[#521527] text-white font-bold text-xs px-6 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-2 shadow-md"
            >
              <Save size={15} />
              <span>{submitting ? 'Guardando...' : 'Guardar en Datos.txt'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

export default Atl_nueva_alerta;