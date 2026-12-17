import L from 'leaflet';

// Importar las imágenes
import posteImg from '../assets/icons/luz-de-la-calle.png';
import posteOcupadoImg from '../assets/icons/energia.png';
import clienteImg from '../assets/icons/clasificacion.png';

const iconCache = new Map();
const cacheIcon = (key, icon) => {
    if (iconCache.size >= 1000) {
        iconCache.delete(iconCache.keys().next().value);
    }
    iconCache.set(key, icon);
    return icon;
};

// Detectar si es dispositivo móvil
const isMobile = () => typeof window !== 'undefined' && window.innerWidth < 768;

const getZoomScale = (zoomLevel) => {
    if (zoomLevel >= 18) return 1.0;
    if (zoomLevel >= 16) return 0.55;
    if (zoomLevel >= 14) return 0.38;
    if (zoomLevel >= 12) return 0.28;
    return 0.22;
};

const escapeHtml = (value) => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const getShortName = (name) => {
    return String(name || '').trim().slice(0, 5);
};

const getIconoNodo = ({ tipo, codigo, zoomLevel, isMufa, bgColor }) => {
    const isMob = isMobile();
    const showName = zoomLevel >= (isMob ? 21 : 15);
    const label = showName ? getShortName(codigo) : '';
    const baseSize = isMob ? (isMufa ? 16 : 18) : (isMufa ? 36 : 40);
    const size = Math.max(10, Math.round(baseSize * getZoomScale(zoomLevel)));
    const isCompactLabel = !isMob && zoomLevel < 18;
    const height = label ? Math.max(size, isMob ? 24 : isCompactLabel ? 16 : 32) : size;
    const fontSize = isMob ? '8px' : isCompactLabel ? '8px' : '11px';
    const labelWidth = label
        ? Math.max(size, Math.ceil(label.length * (isMob ? 5.5 : isCompactLabel ? 5.2 : 7) + (isMob ? 16 : isCompactLabel ? 14 : 22)))
        : size;
    const borderRadius = isMufa ? '3px' : '999px';
    const cacheKey = `${tipo}:${isMob}:${zoomLevel}:${label}`;
    if (iconCache.has(cacheKey)) return iconCache.get(cacheKey);

    const icon = L.divIcon({
        html: `<div style="background:${bgColor};border:2px solid #fff;border-radius:${borderRadius};box-sizing:border-box;width:${labelWidth}px;height:${height}px;display:flex;align-items:center;justify-content:center;padding:0 6px;color:#fff;font-size:${fontSize};font-weight:700;line-height:1;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,.4);">${escapeHtml(label)}</div>`,
        className: 'custom-div-icon',
        iconSize: [labelWidth, height],
        iconAnchor: [Math.round(labelWidth / 2), Math.round(height / 2)],
        popupAnchor: [0, -height / 2]
    });
    return cacheIcon(cacheKey, icon);
};

// ==================== ICONOS DINÁMICOS (RESPONSIVE) ====================

export const getIconoPoste = (zoomLevel = 18) => {
    const isMob = isMobile();
    const cacheKey = `poste:${isMob}:${zoomLevel}`;
    if (iconCache.has(cacheKey)) return iconCache.get(cacheKey);
    const baseSize = isMob ? 16 : 24;
    const size = Math.max(14, Math.round(baseSize * getZoomScale(zoomLevel)));
    const icon = new L.Icon({
        iconUrl: posteImg,
        iconSize: [size, size],
        iconAnchor: [Math.round(size / 2), size],
        popupAnchor: [0, -size],
    });
    return cacheIcon(cacheKey, icon);
};

export const getIconoPosteOcupado = (zoomLevel = 18) => {
    const isMob = isMobile();
    const cacheKey = `poste-ocupado:${isMob}:${zoomLevel}`;
    if (iconCache.has(cacheKey)) return iconCache.get(cacheKey);
    const baseSize = isMob ? 16 : 24;
    const size = Math.max(14, Math.round(baseSize * getZoomScale(zoomLevel)));
    const icon = new L.Icon({
        iconUrl: posteOcupadoImg,
        iconSize: [size, size],
        iconAnchor: [Math.round(size / 2), size],
        popupAnchor: [0, -size],
    });
    return cacheIcon(cacheKey, icon);
};

export const getIconoMufa = (zoomLevel = 18, codigo = '') => {
    return getIconoNodo({
        tipo: 'mufa',
        codigo,
        zoomLevel,
        isMufa: true,
        bgColor: '#7c3aed'
    });
};

export const getIconoCaja = (codigo = '', zoomLevel = 18) => {
    return getIconoNodo({
        tipo: 'caja',
        codigo,
        zoomLevel,
        isMufa: false,
        bgColor: '#f97316'
    });
};

export const getIconoCliente = (zoomLevel = 18) => {
    const isMob = isMobile();
    const cacheKey = `cliente:${isMob}:${zoomLevel}`;
    if (iconCache.has(cacheKey)) return iconCache.get(cacheKey);
    const baseSize = isMob ? 14 : 20;
    const width = Math.max(12, Math.round(baseSize * getZoomScale(zoomLevel)));
    const height = Math.max(14, Math.round((isMob ? 18 : 26) * getZoomScale(zoomLevel)));
    const icon = new L.Icon({
        iconUrl: clienteImg,
        iconSize: [width, height],
        iconAnchor: [Math.round(width / 2), height],
        popupAnchor: [0, -height],
    });
    return cacheIcon(cacheKey, icon);
};

// Icono temporal (opcional)
export const getIconoPosteTemporal = (zoomLevel = 18) => {
    const isMob = isMobile();
    const cacheKey = `poste-temporal:${isMob}:${zoomLevel}`;
    if (iconCache.has(cacheKey)) return iconCache.get(cacheKey);
    const baseSize = isMob ? 19 : 28;
    const size = Math.max(16, Math.round(baseSize * getZoomScale(zoomLevel)));
    const icon = new L.Icon({
        iconUrl: posteImg,
        iconSize: [size, size],
        iconAnchor: [Math.round(size / 2), size],
        popupAnchor: [0, -size],
    });
    return cacheIcon(cacheKey, icon);
};

// ==================== BACKWARD COMPATIBILITY: ICONOS ESTÁTICOS ====================

export const iconoPoste = getIconoPoste();

export const iconoPosteOcupado = getIconoPosteOcupado();

export const iconoMufa = getIconoMufa();

export const iconoCaja = getIconoCaja();

export const iconoCliente = getIconoCliente();

// Icono temporal (opcional)
export const iconoPosteTemporal = getIconoPosteTemporal();

export default {
    iconoPoste,
    iconoPosteOcupado,
    iconoMufa,
    iconoCaja,
    iconoCliente,
    iconoPosteTemporal
};