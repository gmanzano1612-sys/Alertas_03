import React, { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Copy,
  ClipboardPaste,
  ImagePlus,
  Plus,
  Minus,
  Palette,
  Highlighter,
  Undo2,
  Redo2,
  Trash2,
  Code2,
  Link2,
  Unlink,
  ExternalLink
} from 'lucide-react';

const sanitizeUrl = (rawUrl) => {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|mailto:|\/|#)/i.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return '';
};

const EditorDescripcion = forwardRef(function EditorDescripcion(
  { initialHtml = '<p>Justificación Alerta</p>', label = 'Descripción y Observaciones' },
  ref
) {
  const [elementPath, setElementPath] = useState('p');
  const [textColor, setTextColor] = useState('#1f2937');
  const [highlightColor, setHighlightColor] = useState('#fef08a');
  const [fontSizeLevel, setFontSizeLevel] = useState(3);
  const [statusNotice, setStatusNotice] = useState('');

  const [selectedImg, setSelectedImg] = useState(null);
  const [imgWidthPercent, setImgWidthPercent] = useState(50);

  const [selectedLink, setSelectedLink] = useState(null);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  const editorRef = useRef(null);
  const fileInputRef = useRef(null);
  const savedRangeRef = useRef(null);

  const showNotice = (msg) => {
    setStatusNotice(msg);
    setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? '' : prev));
    }, 2500);
  };

  // Compacta el HTML eliminando basura de Word, párrafos vacíos y espacios/saltos sobrantes entre etiquetas
  const compactHtml = (rawHtml) => {
    if (!rawHtml) return '';

    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');

    doc.body.querySelectorAll('*').forEach((el) => {
      const tag = el.tagName.toLowerCase();
      if (tag.includes(':')) {
        el.remove();
        return;
      }

      ['align', 'valign', 'class', 'lang', 'dir'].forEach((attr) => {
        el.removeAttribute(attr);
      });

      if (tag === 'img') {
        el.style.outline = '';
        el.style.outlineOffset = '';
      }

      if (tag === 'a') {
        const cleanHref = sanitizeUrl(el.getAttribute('href'));
        if (!cleanHref) {
          el.replaceWith(...el.childNodes);
        } else {
          el.setAttribute('href', cleanHref);
          if (/^https?:\/\//i.test(cleanHref)) {
            el.setAttribute('target', '_blank');
            el.setAttribute('rel', 'noopener noreferrer');
          }
          if (!el.getAttribute('style')) {
            el.setAttribute('style', 'color: #2563eb; text-decoration: underline;');
          }
        }
      }
    });

    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const emptyTextNodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (/^[\r\n\t]+$/.test(node.nodeValue || '')) {
        emptyTextNodes.push(node);
      }
    }
    emptyTextNodes.forEach((n) => n.remove());

    const blockSelectors = 'p, div, h1, h2, h3, h4, h5, h6';
    let removedEmptyBlock = true;
    while (removedEmptyBlock) {
      removedEmptyBlock = false;
      doc.body.querySelectorAll(blockSelectors).forEach((block) => {
        const hasMedia = block.querySelector('img, svg, video, canvas, iframe, a');
        const cleanText = (block.textContent || '').replace(/\u00a0/g, '').trim();
        if (!hasMedia && cleanText === '') {
          block.remove();
          removedEmptyBlock = true;
        }
      });
    }

    return doc.body.innerHTML
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<\/?o:[^>]*>/gi, '')
      .replace(/>\s+</g, '><')
      .replace(/(\s{2,})/g, ' ')
      .trim();
  };

  const getCleanHtml = () => {
    if (!editorRef.current) return '';
    return compactHtml(editorRef.current.innerHTML);
  };

  const saveSelection = () => {
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount || !editorRef.current) return;
    const range = selection.getRangeAt(0);
    if (editorRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  };

  const restoreSelection = () => {
    const selection = window.getSelection();
    if (!selection || !savedRangeRef.current) return;
    selection.removeAllRanges();
    selection.addRange(savedRangeRef.current);
  };

  const clearSelectedImage = () => {
    if (selectedImg) {
      selectedImg.style.outline = '';
      selectedImg.style.outlineOffset = '';
    }
    setSelectedImg(null);
  };

  const selectImageElement = (imgEl) => {
    if (!imgEl || imgEl.tagName !== 'IMG') return;
    if (selectedImg && selectedImg !== imgEl) {
      selectedImg.style.outline = '';
      selectedImg.style.outlineOffset = '';
    }
    imgEl.style.outline = '2px solid #691C32';
    imgEl.style.outlineOffset = '2px';
    setSelectedImg(imgEl);

    const currentWidth = imgEl.style.width || '';
    const matchPercent = currentWidth.match(/^(\d+)%$/);
    if (matchPercent) {
      setImgWidthPercent(Number(matchPercent[1]));
    } else if (editorRef.current && editorRef.current.clientWidth > 0) {
      const pct = Math.min(100, Math.max(10, Math.round((imgEl.clientWidth / editorRef.current.clientWidth) * 100)));
      setImgWidthPercent(pct);
    } else {
      setImgWidthPercent(50);
    }
  };

  const findAncestorLink = (startNode) => {
    let curr = startNode;
    if (curr && curr.nodeType === Node.TEXT_NODE) {
      curr = curr.parentNode;
    }
    while (curr && curr !== editorRef.current && curr.nodeType === Node.ELEMENT_NODE) {
      if (curr.tagName === 'A') return curr;
      curr = curr.parentNode;
    }
    return null;
  };

  const updateElementPath = () => {
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount || !editorRef.current) return;

    let node = selection.anchorNode;
    if (node && node.nodeType === Node.TEXT_NODE) {
      node = node.parentNode;
    }

    if (node && node.tagName === 'IMG') {
      selectImageElement(node);
    }

    const linkEl = findAncestorLink(selection.anchorNode);
    setSelectedLink(linkEl || null);

    const path = [];
    while (node && node !== editorRef.current && node.nodeType === Node.ELEMENT_NODE) {
      path.unshift(node.nodeName.toLowerCase());
      node = node.parentNode;
    }

    if (path.length === 0) path.push('p');
    setElementPath(path.join(' » '));
    saveSelection();
  };

  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.innerHTML = initialHtml;
      updateElementPath();
    }
  }, [initialHtml]);

  useImperativeHandle(ref, () => ({
    getHtml: () => getCleanHtml(),
    setHtml: (html) => {
      clearSelectedImage();
      setSelectedLink(null);
      if (editorRef.current) {
        editorRef.current.innerHTML = html;
        updateElementPath();
      }
    },
    reset: () => {
      clearSelectedImage();
      setSelectedLink(null);
      if (editorRef.current) {
        editorRef.current.innerHTML = initialHtml;
        setFontSizeLevel(3);
        updateElementPath();
      }
    }
  }));

  const execCmd = (command, value = null) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    restoreSelection();
    document.execCommand(command, false, value);
    updateElementPath();
  };

  const openLinkDialog = (existingLink = null) => {
    saveSelection();
    const targetLink = existingLink || selectedLink || findAncestorLink(window.getSelection()?.anchorNode);
    const selectionText = window.getSelection ? window.getSelection().toString().trim() : '';

    if (targetLink) {
      setSelectedLink(targetLink);
      setLinkText(targetLink.textContent || '');
      setLinkUrl(targetLink.getAttribute('href') || 'https://');
    } else {
      setSelectedLink(null);
      setLinkText(selectionText || '');
      setLinkUrl('https://');
    }
    setShowLinkModal(true);
  };

  const handleSaveLink = (e) => {
    e.preventDefault();
    const validHref = sanitizeUrl(linkUrl);
    if (!validHref) {
      showNotice('Ingresa una URL válida (ej. https://ejemplo.gob.mx).');
      return;
    }

    const textoVisible = (linkText || '').trim() || validHref;
    const isExternal = /^https?:\/\//i.test(validHref);
    const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    const linkHtml = `<a href="${validHref}"${attrs} style="color: #2563eb; text-decoration: underline;">${textoVisible}</a>`;

    if (editorRef.current) {
      editorRef.current.focus();
      if (selectedLink && editorRef.current.contains(selectedLink)) {
        const range = document.createRange();
        range.selectNode(selectedLink);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand('insertHTML', false, linkHtml);
        showNotice('Hipervínculo actualizado.');
      } else {
        restoreSelection();
        document.execCommand('insertHTML', false, linkHtml);
        showNotice('Hipervínculo insertado.');
      }
    }

    setShowLinkModal(false);
    updateElementPath();
  };

  const handleRemoveLink = () => {
    if (!editorRef.current) return;
    editorRef.current.focus();

    if (selectedLink && editorRef.current.contains(selectedLink)) {
      const range = document.createRange();
      range.selectNodeContents(selectedLink);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } else {
      restoreSelection();
    }

    document.execCommand('unlink', false, null);
    setSelectedLink(null);
    showNotice('Hipervínculo eliminado.');
    updateElementPath();
  };

  const applyFontSize = (newSize) => {
    const clamped = Math.min(7, Math.max(1, newSize));
    setFontSizeLevel(clamped);
    execCmd('fontSize', String(clamped));
  };

  const handleIncreaseFont = () => applyFontSize(fontSizeLevel + 1);
  const handleDecreaseFont = () => applyFontSize(fontSizeLevel - 1);

  const handleColorChange = (e) => {
    const color = e.target.value;
    setTextColor(color);
    execCmd('foreColor', color);
  };

  const applyHighlightColor = (color) => {
    setHighlightColor(color);
    if (!editorRef.current) return;
    editorRef.current.focus();
    restoreSelection();
    const applied = document.execCommand('hiliteColor', false, color);
    if (!applied) {
      document.execCommand('backColor', false, color);
    }
    updateElementPath();
  };

  const applyImageWidth = (percent) => {
    const clamped = Math.min(100, Math.max(10, Number(percent)));
    setImgWidthPercent(clamped);
    if (selectedImg) {
      selectedImg.style.width = `${clamped}%`;
      selectedImg.style.maxWidth = '100%';
      selectedImg.style.height = 'auto';
      selectedImg.style.display = 'inline-block';
    }
  };

  const deleteSelectedImage = () => {
    if (!selectedImg) return;
    selectedImg.remove();
    setSelectedImg(null);
    showNotice('Imagen eliminada.');
    updateElementPath();
  };

  const insertImageAtCursor = (src, alt = 'Imagen adjunta') => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    restoreSelection();

    const imgHtml = `<img src="${src}" alt="${alt}" style="width: 50%; max-width: 100%; height: auto; border-radius: 8px; display: inline-block;" />`;
    document.execCommand('insertHTML', false, imgHtml);
    updateElementPath();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showNotice('Selecciona un archivo de imagen válido.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        insertImageAtCursor(reader.result, file.name);
        showNotice('Imagen insertada.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCopy = async () => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    restoreSelection();

    const selection = window.getSelection();
    const selectedText = selection ? selection.toString() : '';

    try {
      if (selectedText && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(selectedText);
        showNotice('Texto copiado.');
        return;
      }
    } catch {
      // Respaldo con execCommand
    }

    const copied = document.execCommand('copy');
    showNotice(copied ? 'Copiado al portapapeles.' : 'Selecciona texto o usa Ctrl+C.');
  };

  const handleCopyHtml = async () => {
    const htmlToCopy = getCleanHtml();

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(htmlToCopy);
        showNotice('HTML limpio copiado.');
        return;
      }
    } catch {
      // Respaldo con textarea temporal
    }

    const tempTextArea = document.createElement('textarea');
    tempTextArea.value = htmlToCopy;
    document.body.appendChild(tempTextArea);
    tempTextArea.select();
    document.execCommand('copy');
    document.body.removeChild(tempTextArea);
    showNotice('HTML limpio copiado.');
  };

  const handlePasteButton = async () => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    restoreSelection();

    try {
      if (navigator.clipboard?.read) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imageType = item.types.find((t) => t.startsWith('image/'));
          if (imageType) {
            const blob = await item.getType(imageType);
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                insertImageAtCursor(reader.result, 'Imagen pegada');
                showNotice('Imagen pegada.');
              }
            };
            reader.readAsDataURL(blob);
            return;
          }
        }
      }

      if (navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text) {
          document.execCommand('insertText', false, text);
          updateElementPath();
          showNotice('Texto pegado.');
          return;
        }
      }
    } catch {
      // Respaldo con execCommand
    }

    const pasted = document.execCommand('paste');
    if (!pasted) {
      showNotice('Usa Ctrl+V / Cmd+V para pegar directamente.');
    }
  };

  const sanitizeWordHtmlPreservingColors = (rawHtml) => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');

    const fontSizeMap = {
      '1': '10px',
      '2': '13px',
      '3': '16px',
      '4': '18px',
      '5': '24px',
      '6': '32px',
      '7': '48px'
    };

    doc.querySelectorAll('font').forEach((fontEl) => {
      const span = doc.createElement('span');
      if (fontEl.getAttribute('color')) {
        span.style.color = fontEl.getAttribute('color');
      }
      const sizeAttr = fontEl.getAttribute('size');
      if (sizeAttr && fontSizeMap[sizeAttr]) {
        span.style.fontSize = fontSizeMap[sizeAttr];
      }
      if (fontEl.getAttribute('face')) {
        span.style.fontFamily = fontEl.getAttribute('face');
      }
      span.innerHTML = fontEl.innerHTML;
      fontEl.replaceWith(span);
    });

    doc.body.querySelectorAll('*').forEach((el) => {
      const styleAttr = el.getAttribute('style') || '';

      const extractProp = (propRegex) => {
        const match = styleAttr.match(propRegex);
        return match ? match[1].trim() : '';
      };

      const colorVal = extractProp(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
      const bgVal = extractProp(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/i);
      const fontSizeVal = extractProp(/(?:^|;)\s*font-size\s*:\s*([^;]+)/i);
      const fontWeightVal = extractProp(/(?:^|;)\s*font-weight\s*:\s*([^;]+)/i);
      const fontStyleVal = extractProp(/(?:^|;)\s*font-style\s*:\s*([^;]+)/i);
      const textDecorationVal = extractProp(/(?:^|;)\s*text-decoration\s*:\s*([^;]+)/i);
      const textAlignVal = extractProp(/(?:^|;)\s*text-align\s*:\s*([^;]+)/i);

      const preservedStyles = [];

      if (colorVal && colorVal.toLowerCase() !== 'windowtext') {
        preservedStyles.push(`color: ${colorVal}`);
      }
      if (bgVal && !['transparent', 'auto', 'inherit'].includes(bgVal.toLowerCase())) {
        preservedStyles.push(`background-color: ${bgVal}`);
      }
      if (fontSizeVal) {
        preservedStyles.push(`font-size: ${fontSizeVal}`);
      }
      if (fontWeightVal) {
        preservedStyles.push(`font-weight: ${fontWeightVal}`);
      }
      if (fontStyleVal) {
        preservedStyles.push(`font-style: ${fontStyleVal}`);
      }
      if (textDecorationVal) {
        preservedStyles.push(`text-decoration: ${textDecorationVal}`);
      }
      if (textAlignVal) {
        preservedStyles.push(`text-align: ${textAlignVal}`);
      }

      if (el.tagName === 'IMG') {
        preservedStyles.push('max-width: 100%', 'height: auto', 'border-radius: 8px');
      }

      if (el.tagName === 'A') {
        const href = sanitizeUrl(el.getAttribute('href'));
        if (href) {
          el.setAttribute('href', href);
          if (!colorVal) preservedStyles.push('color: #2563eb');
          if (!textDecorationVal) preservedStyles.push('text-decoration: underline');
        }
      }

      ['class', 'lang', 'align', 'valign'].forEach((attr) => el.removeAttribute(attr));

      if (preservedStyles.length > 0) {
        el.setAttribute('style', preservedStyles.join('; '));
      } else if (el.tagName !== 'IMG') {
        el.removeAttribute('style');
      }
    });

    return compactHtml(doc.body.innerHTML);
  };

  const handlePasteEvent = (e) => {
    const clipboardData = e.clipboardData;
    if (!clipboardData) return;

    const items = clipboardData.items;
    if (items) {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.type && item.type.startsWith('image/')) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                insertImageAtCursor(reader.result, file.name || 'Imagen pegada');
                showNotice('Imagen pegada.');
              }
            };
            reader.readAsDataURL(file);
          }
          return;
        }
      }
    }

    const htmlData = clipboardData.getData('text/html');
    if (htmlData) {
      e.preventDefault();
      editorRef.current?.focus();
      restoreSelection();
      const cleanHtml = sanitizeWordHtmlPreservingColors(htmlData);
      document.execCommand('insertHTML', false, cleanHtml);
      updateElementPath();
      showNotice('Texto, tamaños y colores pegados.');
    }
  };

  const handleDropEvent = (e) => {
    const files = e.dataTransfer?.files;
    if (!files || files.length === 0) return;

    const imageFile = Array.from(files).find((f) => f.type.startsWith('image/'));
    if (imageFile) {
      e.preventDefault();
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          insertImageAtCursor(reader.result, imageFile.name);
          showNotice('Imagen agregada.');
        }
      };
      reader.readAsDataURL(imageFile);
    }
  };

  const handleEditorClick = (e) => {
    if (e.target && e.target.tagName === 'IMG') {
      selectImageElement(e.target);
    } else {
      clearSelectedImage();
    }
    updateElementPath();
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
          {label}
        </label>
        {statusNotice && (
          <span className="text-[10px] font-semibold text-[#691C32]">
            {statusNotice}
          </span>
        )}
      </div>

      <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-2xs relative">
        <div className="bg-gray-100/90 px-3 py-1.5 border-b border-gray-200 flex items-center justify-between text-xs text-gray-700 font-medium">
          <div className="flex items-center gap-4">
            <span>Inicio</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-gray-500">Tamaño nivel: {fontSizeLevel}/7</span>
            <button
              type="button"
              onClick={handleCopyHtml}
              className="flex items-center gap-1 px-2 py-0.5 bg-white hover:bg-gray-50 border border-gray-300 rounded-md text-[11px] font-semibold text-gray-700 transition cursor-pointer"
              title="Copiar el código HTML limpio que se guardará en la base de datos"
            >
              <Code2 size={13} />
              <span>Plantillas</span>
            </button>
          </div>
        </div>

        {/* Barra de herramientas */}
        <div className="bg-white px-3 py-2 border-b border-gray-200 flex flex-wrap items-center gap-1.5 text-gray-700">
          <div className="flex items-center gap-0.5 pr-2 border-r border-gray-200">
            <button
              type="button"
              onClick={handleCopy}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Copiar"
            >
              <Copy size={15} />
            </button>
            <button
              type="button"
              onClick={handlePasteButton}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Pegar"
            >
              <ClipboardPaste size={15} />
            </button>
            <button
              type="button"
              onClick={() => execCmd('undo')}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Deshacer"
            >
              <Undo2 size={15} />
            </button>
            <button
              type="button"
              onClick={() => execCmd('redo')}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Rehacer"
            >
              <Redo2 size={15} />
            </button>
          </div>

          <div className="flex items-center gap-0.5 pr-2 border-r border-gray-200">
            <button
              type="button"
              onClick={() => execCmd('bold')}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Negrita"
            >
              <Bold size={15} />
            </button>
            <button
              type="button"
              onClick={() => execCmd('italic')}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Cursiva"
            >
              <Italic size={15} />
            </button>
            <button
              type="button"
              onClick={() => execCmd('underline')}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Subrayado"
            >
              <Underline size={15} />
            </button>
            <button
              type="button"
              onClick={() => execCmd('strikethrough')}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Tachado"
            >
              <Strikethrough size={15} />
            </button>
          </div>

          <div className="flex items-center gap-1 pr-2 border-r border-gray-200">
            <button
              type="button"
              onClick={handleDecreaseFont}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Reducir tamaño de letra"
            >
              <Minus size={14} />
            </button>
            <select
              value={fontSizeLevel}
              onChange={(e) => applyFontSize(Number(e.target.value))}
              aria-label="Tamaño de letra"
              className="px-2 py-1 border border-gray-200 rounded-lg text-xs text-gray-700 bg-white focus:outline-none focus:border-[#691C32] cursor-pointer"
              title="Tamaño de fuente"
            >
              <option value={1}>Muy pequeña</option>
              <option value={2}>Pequeña</option>
              <option value={3}>Normal</option>
              <option value={4}>Mediana</option>
              <option value={5}>Grande</option>
              <option value={6}>Muy grande</option>
              <option value={7}>Título</option>
            </select>
            <button
              type="button"
              onClick={handleIncreaseFont}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Agrandar tamaño de letra"
            >
              <Plus size={14} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 pr-2 border-r border-gray-200">
            <label
              className="flex items-center gap-1 px-2 py-1 hover:bg-gray-100 rounded-lg transition cursor-pointer text-xs"
              title="Color de letra"
            >
              <Palette size={14} className="text-gray-600" />
              <input
                type="color"
                value={textColor}
                onChange={handleColorChange}
                className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer"
              />
            </label>

            <div className="flex items-center gap-0.5 rounded-lg hover:bg-gray-100 px-1.5 py-1 transition">
              <button
                type="button"
                onClick={() => applyHighlightColor(highlightColor)}
                className="p-0.5 cursor-pointer"
                title="Resaltar texto seleccionado"
              >
                <Highlighter size={14} className="text-gray-700" />
              </button>
              <input
                type="color"
                value={highlightColor}
                onChange={(e) => applyHighlightColor(e.target.value)}
                title="Color de resaltado"
                aria-label="Color de resaltado"
                className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center gap-0.5 pr-2 border-r border-gray-200">
            <button
              type="button"
              onClick={() => execCmd('justifyLeft')}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Alinear a la izquierda"
            >
              <AlignLeft size={15} />
            </button>
            <button
              type="button"
              onClick={() => execCmd('justifyCenter')}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Centrar texto"
            >
              <AlignCenter size={15} />
            </button>
            <button
              type="button"
              onClick={() => execCmd('justifyRight')}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Alinear a la derecha"
            >
              <AlignRight size={15} />
            </button>
            <button
              type="button"
              onClick={() => execCmd('justifyFull')}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition cursor-pointer"
              title="Justificar texto"
            >
              <AlignJustify size={15} />
            </button>
          </div>

          {/* Hipervínculo e Imagen */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openLinkDialog(null)}
              className={`flex items-center gap-1 px-2.5 py-1.5 border rounded-lg text-xs font-medium transition cursor-pointer ${
                selectedLink
                  ? 'bg-[#691C32]/10 border-[#691C32]/40 text-[#691C32]'
                  : 'bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-700'
              }`}
              title="Insertar o editar hipervínculo"
            >
              <Link2 size={15} />
              <span>Enlace</span>
            </button>

            {selectedLink && (
              <button
                type="button"
                onClick={handleRemoveLink}
                className="flex items-center gap-1 px-2 py-1.5 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg text-xs font-medium text-red-700 transition cursor-pointer"
                title="Quitar hipervínculo"
              >
                <Unlink size={14} />
                <span>Quitar enlace</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                saveSelection();
                fileInputRef.current?.click();
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-xs font-medium text-gray-700 transition cursor-pointer"
              title="Insertar imagen"
            >
              <ImagePlus size={15} />
              <span>Imagen</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        {/* Barra de acción rápida para enlace activo */}
        {selectedLink && !showLinkModal && (
          <div className="bg-blue-50/70 px-3 py-1.5 border-b border-blue-200/70 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-blue-900 shrink-0">Enlace:</span>
              <span className="text-blue-700 truncate font-mono text-[11px]">
                {selectedLink.getAttribute('href')}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openLinkDialog(selectedLink)}
                className="px-2 py-0.5 bg-white hover:bg-blue-100/60 border border-blue-200 rounded-md text-[11px] font-medium text-blue-900 transition cursor-pointer"
              >
                Editar
              </button>
              <a
                href={sanitizeUrl(selectedLink.getAttribute('href')) || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-white hover:bg-blue-100/60 border border-blue-200 rounded-md text-[11px] font-medium text-blue-900 transition"
              >
                <ExternalLink size={12} />
                <span>Abrir</span>
              </a>
            </div>
          </div>
        )}

        {/* Formulario embebido para crear/editar hipervínculo */}
        {showLinkModal && (
          <div className="bg-[#691C32]/5 px-3.5 py-3 border-b border-[#691C32]/20">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block">
                  Texto visible
                </label>
                <input
                  type="text"
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  placeholder="Ej. Consulta de expediente"
                  className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:border-[#691C32]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-600 uppercase tracking-wider block">
                  URL / Enlace
                </label>
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveLink(e);
                    }
                  }}
                  placeholder="https://..."
                  className="w-full px-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:border-[#691C32]"
                />
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowLinkModal(false)}
                className="px-3 py-1 bg-white hover:bg-gray-100 border border-gray-200 rounded-lg text-[11px] font-medium text-gray-700 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveLink}
                className="px-3 py-1 bg-[#691C32] hover:bg-[#521527] rounded-lg text-[11px] font-bold text-white transition cursor-pointer"
              >
                {selectedLink ? 'Actualizar enlace' : 'Insertar enlace'}
              </button>
            </div>
          </div>
        )}

        {selectedImg && (
          <div className="bg-[#691C32]/5 px-3 py-2 border-b border-[#691C32]/20 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#691C32]">Ajustar imagen:</span>
              {[25, 50, 75, 100].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => applyImageWidth(pct)}
                  className={`px-2 py-0.5 rounded-md border text-[11px] font-medium transition cursor-pointer ${
                    imgWidthPercent === pct
                      ? 'bg-[#691C32] text-white border-[#691C32]'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {pct}%
                </button>
              ))}
              <div className="flex items-center gap-1.5 ml-1">
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={imgWidthPercent}
                  onChange={(e) => applyImageWidth(e.target.value)}
                  className="w-24 accent-[#691C32] cursor-pointer"
                  aria-label="Porcentaje de ancho de imagen"
                />
                <span className="text-[11px] font-mono text-gray-600 w-9">{imgWidthPercent}%</span>
              </div>
            </div>

            <button
              type="button"
              onClick={deleteSelectedImage}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-red-700 hover:bg-red-50 text-[11px] font-medium transition cursor-pointer"
              title="Eliminar imagen"
            >
              <Trash2 size={13} />
              <span>Quitar</span>
            </button>
          </div>
        )}

        <div
          ref={editorRef}
          contentEditable={true}
          onKeyUp={updateElementPath}
          onMouseUp={updateElementPath}
          onClick={handleEditorClick}
          onPaste={handlePasteEvent}
          onDrop={handleDropEvent}
          onDragOver={(e) => e.preventDefault()}
          className="w-full p-4 min-h-[140px] text-gray-800 focus:outline-none bg-white overflow-y-auto"
          style={{ maxHeight: '220px', fontSize: '14px' }}
        />

        <div className="bg-gray-50 px-3 py-1.5 border-t border-gray-200 text-[11px] text-gray-500 font-mono">
          {elementPath}
        </div>
      </div>
    </div>
  );
});

export default EditorDescripcion;
