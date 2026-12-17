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
    if (zoomLevel >= 16) return 0.75;
    if (zoomLevel >= 14) return 0.55;
    if (zoomLevel >= 12) return 0.38;
    return 0.25;
};

const getShortCode = (code) => {
    const value = String(code || '');
    const digits = value.match(/\d/g);
    return digits ? digits.slice(0, 4).join('') : value.replace(/[^a-z0-9]/gi, '').slice(0, 4);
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
    const isMob = isMobile();
    const showCode = zoomLevel >= 19;
    const shortCode = showCode ? getShortCode(codigo) : '';
    const cacheKey = `mufa:${isMob}:${zoomLevel}:${shortCode}`;
    if (iconCache.has(cacheKey)) return iconCache.get(cacheKey);
    const baseSize = isMob ? 14 : 28;
    const size = Math.max(14, Math.round(baseSize * getZoomScale(zoomLevel)));
    const fontSize = size < 20 ? '6px' : '9px';
    const bgColor = '#7c3aed';
    const borderColor = '#ffffff';

    const icon = L.divIcon({
        html: `<div style="background:${bgColor};border:2px solid ${borderColor};border-radius:3px;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;color:white;font-size:${fontSize};font-weight:700;">${shortCode}</div>`,
        className: 'custom-div-icon',
        iconSize: [size, size],
        iconAnchor: [Math.round(size / 2), Math.round(size / 2)],
        popupAnchor: [0, -size / 2]
    });
    return cacheIcon(cacheKey, icon);
};

export const getIconoCaja = (codigo = '', zoomLevel = 18) => {
    const isMob = isMobile();
    const showCode = zoomLevel >= 19;
    const shortCode = showCode ? getShortCode(codigo) : '';
    const cacheKey = `caja:${isMob}:${zoomLevel}:${shortCode}`;
    if (iconCache.has(cacheKey)) return iconCache.get(cacheKey);
    const baseSize = isMob ? 16 : 32;
    const size = Math.max(14, Math.round(baseSize * getZoomScale(zoomLevel)));
    const fontSize = size < 22 ? '6px' : '10px';
    const bgColor = '#f97316';
    const borderColor = '#ffffff';

    const icon = L.divIcon({
        html: `<div style="background:${bgColor};border:2px solid ${borderColor};border-radius:50%;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;color:white;font-size:${fontSize};font-weight:700;">${shortCode}</div>`,
        className: 'custom-div-icon',
        iconSize: [size, size],
        iconAnchor: [Math.round(size / 2), Math.round(size / 2)],
        popupAnchor: [0, -size / 2]
    });
    return cacheIcon(cacheKey, icon);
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