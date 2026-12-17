// src/components/Map/MapaPrincipal.jsx
import { useState, useEffect, useRef, useCallback, useMemo, Fragment } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, LayersControl, LayerGroup, ZoomControl } from 'react-leaflet';
import { X, Trash2, Ruler, Navigation } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet-polylineoffset';
import 'leaflet-rotate';
import toast from 'react-hot-toast';

import useProyectos from '../../hooks/useProyectos';
import usePostes from '../../hooks/usePostes';
import useTramos from '../../hooks/useTramos';
import useMufas from '../../hooks/useMufas';
import useCajas from '../../hooks/useCajas';
import useClientes from '../../hooks/useClientes';

import {
    getIconoMufa,
    getIconoCaja,
    getIconoCliente
} from '../../utils/mapIcons';

import FormMufa from '../forms/FormMufa';
import FormCaja from '../forms/FormCaja';
import FormCajaRapida from '../forms/FormCajaRapida';
import FormCliente from '../forms/FormCliente';
import FormTramo from '../forms/FormTramo';
import FormOpcionesContinuar from '../forms/FormOpcionesContinuar';
import SearchCajaCercana from '../modals/SearchCajaCercana';
import MatrizEmpalmes from '../modals/MatrizEmpalmes';
import MarkerClusterGroup from './MarkerClusterGroup';

const esCoordenadaValida = (lat, lng) => {
    const latitud = Number.parseFloat(lat);
    const longitud = Number.parseFloat(lng);
    return Number.isFinite(latitud) && Number.isFinite(longitud);
};

const getZoomBucket = (zoom) => {
    if (zoom >= 22) return 22;
    if (zoom >= 21) return 21;
    if (zoom >= 20) return 20;
    if (zoom >= 19) return 19;
    if (zoom >= 18) return 18;
    if (zoom >= 17) return 17;
    if (zoom >= 16) return 16;
    if (zoom >= 15) return 15;
    if (zoom >= 14) return 14;
    if (zoom >= 12) return 12;
    return 11;
};

const MapEvents = ({ mapRef, onMapClick, onZoomChange }) => {
    const map = useMap();
    const handlersRef = useRef({ onMapClick, onZoomChange });

    useEffect(() => {
        handlersRef.current = { onMapClick, onZoomChange };
    }, [onMapClick, onZoomChange]);

    useEffect(() => {
        mapRef.current = map;
        const updateZoom = () => handlersRef.current.onZoomChange(getZoomBucket(map.getZoom()));
        const handleClick = (event) => handlersRef.current.onMapClick(event);

        updateZoom();
        map.on('zoomend', updateZoom);
        map.on('click', handleClick);
        map.on('contextmenu', handleClick);
        return () => {
            map.off('click', handleClick);
            map.off('contextmenu', handleClick);
            map.off('zoomend', updateZoom);
        };
    }, [map, mapRef]);

    return null;
};

const MapaPrincipal = ({ modo = 'select', setModo = () => { }, medirDistancia, cajaInicial = null }) => {
    const [puntosTemporales, setPuntosTemporales] = useState([]);
    const [colorTramoTemporal, setColorTramoTemporal] = useState('#ef4444');
    const [modal, setModal] = useState({ show: false, type: null, data: null });
    const [puntosDistancia, setPuntosDistancia] = useState([]);
    const [miUbicacion, setMiUbicacion] = useState(null);
    const location = useLocation();

    const { proyectoSeleccionado } = useProyectos();
    const { postes, crearPoste } = usePostes(proyectoSeleccionado?.id, true);
    const { tramos, crearTramo, eliminarTramo, actualizarTramo } = useTramos(proyectoSeleccionado?.id);
    const { mufas, crearMufa, eliminarMufa, actualizarMufa } = useMufas(proyectoSeleccionado?.id);
    const { cajas, crearCaja, eliminarCaja, actualizarCaja, fetchCajas } = useCajas(proyectoSeleccionado?.id);
    const { clientes, crearCliente, eliminarCliente, actualizarCliente } = useClientes(proyectoSeleccionado?.id);

    const [cajaResaltada, setCajaResaltada] = useState(null);
    const [puntoVerificado, setPuntoVerificado] = useState(null);
    const [nodoInicio, setNodoInicio] = useState(null);
    const [nodoFin, setNodoFin] = useState(null);
    const [tramoBaseParaContinuar, setTramoBaseParaContinuar] = useState(null);

    const markerRefs = useRef(new window.Map());
    const mapRef = useRef(null);
    const inicializadoRef = useRef(false);
    const [, setIconosActualizados] = useState(0);
    const [zoomLevel, setZoomLevel] = useState(18);

    const postesValidos = useMemo(() => postes.filter(p => esCoordenadaValida(p.latitud, p.longitud)), [postes]);
    const cajasValidas = useMemo(() => cajas.filter(c => esCoordenadaValida(c.latitud, c.longitud)), [cajas]);
    const mufasValidas = useMemo(() => mufas.filter(m => esCoordenadaValida(m.latitud, m.longitud)), [mufas]);
    const clientesValidos = useMemo(() => clientes.filter(cl => esCoordenadaValida(cl.latitud, cl.longitud)), [clientes]);

    const posiciones = useMemo(() => ({
        postes: new Map(postesValidos.map(p => [p.id, [Number(p.latitud), Number(p.longitud)]])),
        cajas: new Map(cajasValidas.map(c => [c.id, [Number(c.latitud), Number(c.longitud)]])),
        mufas: new Map(mufasValidas.map(m => [m.id, [Number(m.latitud), Number(m.longitud)]])),
        clientes: new Map(clientesValidos.map(cl => [cl.id, [Number(cl.latitud), Number(cl.longitud)]]))
    }), [postesValidos, cajasValidas, mufasValidas, clientesValidos]);

    const cajaPorId = useMemo(() => new Map(cajas.map(c => [c.id, c])), [cajas]);

    const posicionesConexionCliente = useMemo(() => new Map(clientesValidos.map(cliente => {
        const caja = cajaPorId.get(cliente.cajaId || cliente.caja?.id);
        const posicionCaja = caja && posiciones.cajas.get(caja.id);
        return [
            cliente.id,
            posicionCaja ? [posicionCaja, posiciones.clientes.get(cliente.id)] : null
        ];
    })), [clientesValidos, cajaPorId, posiciones]);

    const cajasPorMufa = useMemo(() => {
        const counts = new Map();
        cajas.forEach(c => {
            if (c.mufaId) counts.set(c.mufaId, (counts.get(c.mufaId) || 0) + 1);
        });
        return counts;
    }, [cajas]);

    const offsetsTramos = useMemo(() => {
        const grupos = new Map();
        tramos.forEach(tramo => {
            if (!tramo.posteInicioId || !tramo.posteFinId) return;
            const extremos = [tramo.posteInicioId, tramo.posteFinId].sort();
            const key = `${extremos[0]}:${extremos[1]}`;
            if (!grupos.has(key)) grupos.set(key, []);
            grupos.get(key).push(tramo);
        });

        const offsets = new Map();
        grupos.forEach(grupo => {
            grupo.sort((a, b) => String(a.id).localeCompare(String(b.id)));
            grupo.forEach((tramo, index) => offsets.set(tramo.id, index * 8));
        });
        return offsets;
    }, [tramos]);

    const opcionesTramos = useMemo(() => {
        const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
        const pesoBase = isDesktop ? 1.5 : 2;
        return new Map(tramos.map(tramo => [tramo.id, {
            color: tramo.colorVisual || '#ef4444',
            weight: zoomLevel >= 17 ? pesoBase + 1 : zoomLevel >= 15 ? pesoBase : isDesktop ? 1 : pesoBase - 1,
            opacity: zoomLevel >= 16 ? 0.85 : 0.65,
            offset: offsetsTramos.get(tramo.id) || 0,
            lineCap: 'round',
            lineJoin: 'round',
            dashArray: zoomLevel >= 14 ? undefined : '4, 4'
        }]));
    }, [tramos, zoomLevel, offsetsTramos]);

    const posicionPorDefecto = useMemo(() => {
        const caja = cajasValidas[cajasValidas.length - 1];
        const mufa = mufasValidas[mufasValidas.length - 1];
        const poste = postesValidos[postesValidos.length - 1];
        return posiciones.cajas.get(caja?.id) ||
            posiciones.mufas.get(mufa?.id) ||
            posiciones.postes.get(poste?.id) ||
            [-11.95, -76.72];
    }, [cajasValidas, mufasValidas, postesValidos, posiciones]);

    // Listener para cambios de tamaño de ventana - regenerar iconos
    useEffect(() => {
        const handleResize = () => {
            setIconosActualizados(prev => prev + 1);
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Volar y resaltar caja cuando se selecciona desde el buscador
    useEffect(() => {
        if (cajaInicial && esCoordenadaValida(cajaInicial.latitud, cajaInicial.longitud)) {
            setCajaResaltada(cajaInicial);
            if (mapRef.current) {
                mapRef.current.setView([parseFloat(cajaInicial.latitud), parseFloat(cajaInicial.longitud)], 20, { animate: false });
                setTimeout(() => {
                    const marker = markerRefs.current.get(cajaInicial.id);
                    if (marker) marker.openPopup();
                }, 1200);
            }
        }
    }, [cajaInicial, cajas]);

    // ==================== AUTO-CENTRAR AL INICIO ====================
    useEffect(() => {
        if (!inicializadoRef.current && mapRef.current) {
            // Revisar si viene de URL (ej. ?lat=x&lng=y)
            const params = new URLSearchParams(window.location.search);
            const urlLat = params.get('lat');
            const urlLng = params.get('lng');
            
            if (urlLat && urlLng && esCoordenadaValida(urlLat, urlLng)) {
                mapRef.current.setView([parseFloat(urlLat), parseFloat(urlLng)], 20);
                inicializadoRef.current = true;
                return;
            }

            if (cajasValidas.length > 0 || mufasValidas.length > 0) {
                const coords = [
                    ...posiciones.cajas.values(),
                    ...posiciones.mufas.values()
                ];
                if (coords.length > 0) {
                    const bounds = L.latLngBounds(coords);
                    mapRef.current.fitBounds(bounds, { padding: [100, 100], maxZoom: 18 });
                    inicializadoRef.current = true;
                }
            }
        }
    }, [cajasValidas, mufasValidas, posiciones]);

    // ==================== ABRIR MODAL DESDE OTRA PÁGINA ====================
    useEffect(() => {
        if (location.state?.action === 'edit_cliente' && location.state?.targetId && clientes.length > 0) {
            const clienteToEdit = clientes.find(c => c.id === location.state.targetId);
            if (clienteToEdit) {
                // Remove state so it doesn't keep opening on every re-render
                window.history.replaceState({}, document.title);
                
                // Fly to coordinate if valid
                if (esCoordenadaValida(clienteToEdit.latitud, clienteToEdit.longitud) && mapRef.current) {
                    mapRef.current.setView([parseFloat(clienteToEdit.latitud), parseFloat(clienteToEdit.longitud)], 20, { animate: false });
                }
                
                // Open modal
                setTimeout(() => {
                    setModal({ show: true, type: 'cliente', data: clienteToEdit });
                }, 500);
            }
        }
    }, [location.state, clientes]);

    // ==================== ESCUCHAR EVENTOS GLOBALES ====================
    useEffect(() => {
        const handleVerificarPunto = (e) => {
            const { lat, lng, res } = e.detail;
            setPuntoVerificado({ lat, lng });
            if (mapRef.current) mapRef.current.setView([lat, lng], 19, { animate: false });
            if (res?.cajaMasCercana) {
                setCajaResaltada(res.cajaMasCercana);
                setTimeout(() => {
                    const marker = markerRefs.current.get(res.cajaMasCercana.id);
                    if (marker) marker.openPopup();
                }, 1500);
            }
        };

        const handleCajaSeleccionada = (e) => {
            const caja = e.detail;
            if (!esCoordenadaValida(caja.latitud, caja.longitud)) return;
            setCajaResaltada(caja);
            if (mapRef.current) {
                mapRef.current.setView([parseFloat(caja.latitud), parseFloat(caja.longitud)], 21, { animate: false });
                setTimeout(() => {
                    const marker = markerRefs.current.get(caja.id);
                    if (marker) marker.openPopup();
                }, 1200);
            }
        };

        const handleAbrirBusqueda = () => setModal({ show: true, type: 'search', data: null });

        const handleBuscarPorCodigo = (e) => {
            const query = e.detail?.trim();
            if (!query) return;

            // 1. Check if it's a coordinate or Google Maps link
            // Extracts two floats separated by space, comma, or %2C
            const decodedQuery = decodeURIComponent(query);
            const coordRegex = /(-?\d{1,3}\.\d+)[\s,]+(-?\d{1,3}\.\d+)/;
            const match = decodedQuery.match(coordRegex);

            if (match && match[1] && match[2]) {
                const lat = parseFloat(match[1]);
                const lng = parseFloat(match[2]);
                if (esCoordenadaValida(lat, lng) && mapRef.current) {
                    mapRef.current.setView([lat, lng], 20, { animate: false });
                    toast.success('Ubicación encontrada');
                    // Add a temporary marker for 5 seconds
                    const marker = L.marker([lat, lng]).addTo(mapRef.current);
                    marker.bindPopup("<b>Coordenada Buscada</b>").openPopup();
                    setTimeout(() => mapRef.current.removeLayer(marker), 5000);
                    return; // Exit after flying to coords
                }
            }

            // Si es un link acortado de Google Maps
            if (query.includes('http') || query.includes('maps') || query.includes('goo.gl')) {
                import('../../api/fvApi').then(({ default: fvApi }) => {
                    fvApi.post('/cajas/resolver-coordenadas', { url: query })
                        .then(({ data }) => {
                            if (data.success && data.lat && data.lng && mapRef.current) {
                                mapRef.current.setView([data.lat, data.lng], 20, { animate: false });
                                const marker = L.marker([data.lat, data.lng]).addTo(mapRef.current);
                                marker.bindPopup("<b>Ubicación del Enlace Resuelta</b>").openPopup();
                                setTimeout(() => mapRef.current.removeLayer(marker), 6000);
                                toast.success('Ubicación de Google Maps encontrada');
                            }
                        })
                        .catch(() => {});
                });
            }

            // 2. Normal text search
            const q = query.toLowerCase();
            const target = postes.find(p => p.codigo?.toLowerCase().includes(q)) || 
                           cajas.find(c => c.codigo?.toLowerCase().includes(q)) || 
                           mufas.find(m => m.codigo?.toLowerCase().includes(q)) || 
                           clientes.find(cl => cl.nombre?.toLowerCase().includes(q) || cl.dni?.includes(q));
            
            if (target) {
                const lat = target.latitud || target.lat;
                const lng = target.longitud || target.lng;
                if (esCoordenadaValida(lat, lng)) {
                    if (mapRef.current) {
                        mapRef.current.setView([parseFloat(lat), parseFloat(lng)], 20, { animate: false });
                        setTimeout(() => {
                            const marker = markerRefs.current.get(target.id);
                            if (marker) marker.openPopup();
                        }, 1200);
                    }
                }
            } else {
                toast.error('No se encontró el código ni la coordenada');
            }
        };

        window.addEventListener('verificarPunto', handleVerificarPunto);
        window.addEventListener('cajaSeleccionada', handleCajaSeleccionada);
        window.addEventListener('abrirBusquedaAvanzada', handleAbrirBusqueda);
        window.addEventListener('buscarPorCodigo', handleBuscarPorCodigo);

        return () => {
            window.removeEventListener('verificarPunto', handleVerificarPunto);
            window.removeEventListener('cajaSeleccionada', handleCajaSeleccionada);
            window.removeEventListener('abrirBusquedaAvanzada', handleAbrirBusqueda);
            window.removeEventListener('buscarPorCodigo', handleBuscarPorCodigo);
        };
    }, [postes, cajas, mufas, clientes]);

    useEffect(() => {
        const handleImprimir = () => {
            if (!mapRef.current) return;
            const coords = [];
            postes.forEach(p => { if (esCoordenadaValida(p.latitud, p.longitud)) coords.push([parseFloat(p.latitud), parseFloat(p.longitud)]); });
            if (coords.length > 0) {
                mapRef.current.fitBounds(L.latLngBounds(coords), { padding: [50, 50] });
                setTimeout(() => window.print(), 1500);
            } else window.print();
        };
        window.addEventListener('imprimirTodoElSector', handleImprimir);
        return () => window.removeEventListener('imprimirTodoElSector', handleImprimir);
    }, [postes]);

    const handleMiUbicacion = () => {
        if (!mapRef.current) return;
        navigator.geolocation.getCurrentPosition((pos) => {
            const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            setMiUbicacion(loc);
            mapRef.current.setView([loc.lat, loc.lng], 18, { animate: false });
        }, () => alert("No se pudo obtener la ubicación"));
    };

    const calcularDistancia = (lat1, lon1, lat2, lon2) => {
        const R = 6371;
        const dLat = (parseFloat(lat2) - parseFloat(lat1)) * Math.PI / 180;
        const dLon = (parseFloat(lon2) - parseFloat(lon1)) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(parseFloat(lat1) * Math.PI / 180) * Math.cos(parseFloat(lat2) * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    const calcularCajaMasCercana = useCallback((lat, lng) => {
        if (!lat || !lng || !cajas?.length) return null;
        let masCercana = null; let dMin = Infinity;
        cajas.forEach((c) => {
            if (!esCoordenadaValida(c.latitud, c.longitud)) return;
            const d = calcularDistancia(lat, lng, c.latitud, c.longitud);
            if (d < dMin) { dMin = d; masCercana = c; }
        });
        return masCercana;
    }, [cajas]);

    const handleMapClick = (event) => {
        if (event.type === 'contextmenu' || (event.originalEvent && event.originalEvent.button === 2)) {
            event.originalEvent?.preventDefault?.();
            setModal({ show: true, type: 'cliente', data: { latitud: event.latlng.lat, longitud: event.latlng.lng } });
            return;
        }
        if (medirDistancia) {
            setPuntosDistancia(prev => [...prev, [event.latlng.lat, event.latlng.lng]]);
            return;
        }
        if ((modo === 'tramo' || event.originalEvent?.shiftKey) && proyectoSeleccionado) {
            const poste = postes.find(p => esCoordenadaValida(p.latitud, p.longitud) &&
                calcularDistancia(event.latlng.lat, event.latlng.lng, p.latitud, p.longitud) * 1000 <= 15);
            if (poste) {
                if (puntosTemporales.length === 0) setNodoInicio({ id: poste.id, tipo: 'poste' });
                else setNodoFin({ id: poste.id, tipo: 'poste' });
                setPuntosTemporales(prev => [...prev, posiciones.postes.get(poste.id)]);
            } else {
                setPuntosTemporales(prev => [...prev, [event.latlng.lat, event.latlng.lng]]);
            }
            return;
        }
        if (modo === 'poste' && proyectoSeleccionado) {
            crearPoste({
                codigo: `P-${Date.now().toString().slice(-5)}`,
                latitud: event.latlng.lat,
                longitud: event.latlng.lng,
                tipo: 'CONCRETO',
                proyectoId: proyectoSeleccionado.id
            });
        }
    };

    const mapCenter = posicionPorDefecto;

    return (
        <div className="relative h-full w-full bg-slate-950">
            {/* Stats Flotantes */}
            <div className="hidden md:block absolute top-4 left-4 lg:top-6 lg:left-6 z-[1001] bg-slate-950/80 backdrop-blur-xl border border-white/10 p-5 lg:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.5)] text-white max-w-[160px] lg:max-w-xs rounded-[2rem]">
                <div className="flex items-center gap-2 mb-4"><div className="w-2 h-2 rounded-full bg-emerald-500"></div><p className="font-black uppercase text-[10px] tracking-[0.2em] text-slate-400">RED ACTIVA</p></div>
                <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-sm">
                    <div><p className="text-slate-500 text-[10px] uppercase font-bold tracking-tighter">Postes</p><p className="text-white font-black">{postes.length}</p></div>
                    <div><p className="text-slate-500 text-[10px] uppercase font-bold tracking-tighter">Cajas</p><p className="text-white font-black">{cajas.length}</p></div>
                    <div><p className="text-slate-500 text-[10px] uppercase font-bold tracking-tighter">Mufas</p><p className="text-white font-black">{mufas.length}</p></div>
                    <div><p className="text-slate-500 text-[10px] uppercase font-bold tracking-tighter">Clientes</p><p className="text-white font-black">{clientes.length}</p></div>
                </div>
            </div>

            {/* Medidor Distancia */}
            {medirDistancia && puntosDistancia.length > 0 && (
                <div className="absolute top-4 right-4 lg:top-6 lg:right-6 z-[1002] bg-blue-600/10 backdrop-blur-xl border border-blue-500/30 px-6 py-5 rounded-[2rem] text-white shadow-2xl min-w-[220px]">
                    <div className="flex items-center gap-2 mb-3"><div className="w-2 h-2 rounded-full bg-blue-500"></div><p className="text-blue-400 text-[10px] font-black uppercase tracking-[0.2em]">DISTANCIA TOTAL</p></div>
                    <div className="flex items-baseline gap-1"><span className="text-5xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-br from-white to-slate-500">{(puntosDistancia.length > 1 ? puntosDistancia.reduce((acc, p, i) => i === 0 ? 0 : acc + calcularDistancia(puntosDistancia[i-1][0], puntosDistancia[i-1][1], p[0], p[1]), 0) * 1000 : 0).toFixed(2)}</span><span className="text-lg font-bold text-blue-500">m</span></div>
                    <div className="mt-5 flex items-center justify-between border-t border-white/5 pt-4">
                        <div className="flex flex-col"><span className="text-[9px] text-slate-500 font-black uppercase tracking-tighter">Nodos</span><span className="text-xs font-bold text-white">{puntosDistancia.length}</span></div>
                        <button onClick={() => setPuntosDistancia([])} className="bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black py-2.5 px-5 rounded-xl">Reiniciar</button>
                    </div>
                </div>
            )}

            <button onClick={handleMiUbicacion} className="absolute top-24 right-4 z-[1001] bg-slate-900/80 backdrop-blur p-3 rounded-full shadow-xl hover:bg-slate-800 transition-all text-blue-500 border border-slate-700/50" title="Mi Ubicación"><Navigation size={20} fill="currentColor" /></button>

            <MapContainer center={mapCenter} zoom={18} zoomSnap={1} maxZoom={22} className="h-full w-full" zoomControl={false} zoomAnimation={false} fadeAnimation={false} markerZoomAnimation={false} preferCanvas={true} rotate={true} touchRotate={true} rotateControl={{ closeOnZeroBearing: false }}>
                <ZoomControl position="bottomright" />
                <LayersControl position="bottomright">
                    <LayersControl.BaseLayer name="Google Satélite + Calles"><TileLayer url="https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}" attribution='&copy; Google Maps' maxZoom={22} maxNativeZoom={20} /></LayersControl.BaseLayer>
                    <LayersControl.BaseLayer checked name="Google Street"><TileLayer url="https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}" attribution='&copy; Google Maps' maxZoom={22} maxNativeZoom={20} /></LayersControl.BaseLayer>
                    <LayersControl.BaseLayer name="Sin nombres y detalles"><TileLayer url="https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}.png" attribution='' maxZoom={19} /></LayersControl.BaseLayer>
                    <LayersControl.BaseLayer name="OpenStreetMap"><TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap' maxZoom={22} /></LayersControl.BaseLayer>
                    
                    <LayersControl.Overlay checked name="Cables"><LayerGroup>{tramos.map(t => {
                        return (
                            <Polyline key={t.id} positions={t.path} pathOptions={opcionesTramos.get(t.id)}>
                                <Popup><div className="text-center min-w-[180px] p-2"><p className="font-bold text-lg text-emerald-500 mb-1">{t.nombre || `Tramo ${t.id.slice(0,6)}`}</p><p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider mb-4">{t.capacidadHilos || 48} Hilos Totales</p><div className="flex flex-col gap-3"><button onClick={() => { setTramoBaseParaContinuar(t); setPuntosTemporales([t.path[t.path.length - 1]]); setNodoInicio({ id: t.posteFinId || t.posteInicioId, tipo: 'poste' }); setModo('tramo'); }} className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-4 rounded-xl text-sm w-full shadow-lg shadow-emerald-600/30">Continuar Tramo</button><button onClick={() => eliminarTramo(t.id)} className="text-red-500 hover:text-red-400 font-bold text-sm border border-red-500/50 hover:bg-red-50/10 rounded-xl py-2 w-full transition-colors">Eliminar</button></div></div></Popup>
                            </Polyline>
                        );
                    })}</LayerGroup></LayersControl.Overlay>
                    
                    <LayersControl.Overlay checked name="Mufas"><MarkerClusterGroup>{mufasValidas.map(m => {
                        const simpleMode = !proyectoSeleccionado;
                        return (
                            <Marker key={m.id} position={posiciones.mufas.get(m.id)} icon={getIconoMufa(zoomLevel, m.codigo)} ref={el => el ? markerRefs.current.set(m.id, el) : markerRefs.current.delete(m.id)}>
                                {!simpleMode && <Popup><div className="text-center p-3"><p className="font-bold text-orange-400 text-xl mb-1">🌀 Mufa: {m.codigo}</p><p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mb-1">Splitter: {m.ratioSplitteo || 'N/A'}</p>{(() => { const cap = parseInt((m.ratioSplitteo || '1:16').split(':')[1]) || 16; const ocu = cajasPorMufa.get(m.id) || 0; const libre = cap - ocu; return <p className={`text-xs font-black mb-2 ${libre <= 0 ? 'text-red-400' : libre <= 2 ? 'text-yellow-400' : 'text-emerald-400'}`}>Hilos: {ocu}/{cap} usados ({libre} libres)</p>; })()}<div className="flex gap-2 mt-4"><button onClick={() => setModal({ show: true, type: 'mufa', data: m })} className="flex-1 bg-orange-600 text-white py-2 px-1 rounded-xl text-xs font-bold">Editar</button><button onClick={() => setModal({ show: true, type: 'matriz_empalmes', data: { nodoId: m.id, tipoNodo: 'MUFA' } })} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 px-1 rounded-xl text-xs font-bold transition-colors">Empalmes</button><button onClick={() => eliminarMufa(m.id)} className="flex-1 bg-red-600 text-white py-2 px-1 rounded-xl text-xs font-bold">Borrar</button></div></div></Popup>}
                            </Marker>
                        );
                    })}</MarkerClusterGroup></LayersControl.Overlay>

                    <LayersControl.Overlay checked name="Cajas"><MarkerClusterGroup>{cajasValidas.map(c => {
                        const simpleMode = !proyectoSeleccionado;
                        return (
                            <Marker key={c.id} position={posiciones.cajas.get(c.id)} icon={getIconoCaja(c.codigo, zoomLevel)} ref={el => el ? markerRefs.current.set(c.id, el) : markerRefs.current.delete(c.id)} zIndexOffset={cajaResaltada?.id === c.id ? 5000 : 1000}>
                                {!simpleMode && <Popup>
                                    <div className="text-center p-3">
                                        <p className="font-bold text-emerald-400 text-xl mb-1">📦 Caja: {c.codigo}</p>
                                        <div className="mb-3 space-y-1">
                                            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Empresa: <span className="text-white">{c.poste?.proyecto?.empresa?.nombre || 'N/A'}</span></p>
                                            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Hilo: <span className="text-emerald-400">{c.colorHiloCaja || 'Azul'}</span></p>
                                            {c.mufa && <p className="text-[10px] text-purple-400 uppercase font-bold tracking-wider">Mufa: {c.mufa.codigo}</p>}
                                            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Puertos: <span className="text-white">{c.puertosLibres}/{c.capacidadTotal}</span></p>
                                        </div>
                                        <div className="flex gap-2 justify-center mt-4">
                                            <button onClick={() => setModal({ show: true, type: 'caja', data: c })} className="flex-1 text-xs font-bold text-blue-500 hover:text-blue-400">Editar</button>
                                            <button onClick={() => setModal({ show: true, type: 'matriz_empalmes', data: { nodoId: c.id, tipoNodo: 'CAJA' } })} className="flex-1 text-xs font-bold bg-blue-600 text-white rounded px-2 py-1">Empalmes</button>
                                            <button onClick={() => eliminarCaja(c.id)} className="flex-1 text-xs font-bold text-red-500 hover:text-red-400"><Trash2 size={14} className="inline" /> Borrar</button>
                                        </div>
                                    </div>
                                </Popup>}
                            </Marker>
                        );
                    })}</MarkerClusterGroup></LayersControl.Overlay>
                    
                    <LayersControl.Overlay checked name="Clientes">
                        <MarkerClusterGroup>
                            {clientesValidos.map(cl => {
                                const caja = cajaPorId.get(cl.cajaId || cl.caja?.id);
                                return (
                                    <Fragment key={cl.id}>
                                        <Marker position={posiciones.clientes.get(cl.id)} icon={getIconoCliente(zoomLevel)} ref={el => el ? markerRefs.current.set(cl.id, el) : markerRefs.current.delete(cl.id)}>
                                            <Popup>
                                                <div className="text-center">
                                                    <p className="font-bold text-violet-400 text-xl mb-1">{cl.nombre}</p>
                                                    <p className="text-xs text-slate-500">{cl.dni}</p>
                                                    <div className="flex gap-3 mt-4">
                                                        <button onClick={() => setModal({ show: true, type: 'cliente', data: cl })} className="flex-1 bg-violet-600 text-white py-2 rounded-xl text-xs">Editar</button>
                                                        <button onClick={() => eliminarCliente(cl.id)} className="flex-1 bg-red-600 text-white py-2 rounded-xl text-xs">Eliminar</button>
                                                    </div>
                                                </div>
                                            </Popup>
                                        </Marker>
                                        {caja && posicionesConexionCliente.get(cl.id) && (
                                            <Polyline 
                                                positions={posicionesConexionCliente.get(cl.id)}
                                                pathOptions={{ color: '#8b5cf6', weight: 3, dashArray: '5, 5', opacity: 0.7 }} 
                                            />
                                        )}
                                    </Fragment>
                                );
                            })}
                        </MarkerClusterGroup>
                    </LayersControl.Overlay>
                </LayersControl>
                <MapEvents mapRef={mapRef} onMapClick={handleMapClick} onZoomChange={setZoomLevel} />
                {puntoVerificado && (<Marker position={[puntoVerificado.lat, puntoVerificado.lng]} icon={L.divIcon({ html: `<div class="no-print bg-[#00E5FF] p-2 rounded-full border-2 border-white shadow-lg shadow-[#00E5FF]/50"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></div>`, className: 'custom-div-icon', iconSize: [40, 40], iconAnchor: [20, 20] })} />)}
                {miUbicacion && (<Marker position={[miUbicacion.lat, miUbicacion.lng]} icon={L.divIcon({ html: `<div class="no-print bg-blue-500 p-2 rounded-full border-2 border-white shadow-lg shadow-blue-500/50"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg></div>`, className: 'custom-div-icon', iconSize: [40, 40], iconAnchor: [20, 20] })}><Popup>Tu ubicación actual</Popup></Marker>)}

                {puntosTemporales.length > 1 && <Polyline positions={puntosTemporales} pathOptions={{ color: colorTramoTemporal, weight: 6, opacity: 0.85, dashArray: '8, 6' }} />}
                {medirDistancia && puntosDistancia.length > 1 && <Polyline positions={puntosDistancia} pathOptions={{ color: '#ec4899', weight: 5, dashArray: '10, 5' }} />}
            </MapContainer>

            {puntosTemporales.length > 0 && (
                <div className="absolute bottom-36 lg:bottom-8 left-1/2 -translate-x-1/2 bg-slate-900 border border-slate-700 text-white px-4 py-3 lg:px-8 lg:py-5 shadow-2xl flex flex-wrap lg:flex-nowrap items-center justify-center gap-3 lg:gap-5 z-[1001] rounded-2xl lg:rounded-[2rem] w-[90%] max-w-[320px] lg:max-w-max">
                    <span className="font-bold uppercase tracking-widest text-[10px] lg:text-xs text-slate-400 w-full lg:w-auto text-center">TRAMO EN PROGRESO</span>
                    <input type="color" value={colorTramoTemporal} onChange={(e) => setColorTramoTemporal(e.target.value)} className="w-8 h-8 rounded cursor-pointer" />
                    <button onClick={() => { 
                        if (puntosTemporales.length < 2 || !nodoInicio || !nodoFin) return alert('Datos incompletos');
                        if (tramoBaseParaContinuar) {
                            setModal({ show: true, type: 'opciones_continuar', data: { tramoBase: tramoBaseParaContinuar, nuevosPuntos: puntosTemporales, nuevoFin: nodoFin } });
                        } else {
                            setModal({ show: true, type: 'tramo', data: { path: puntosTemporales, proyectoId: proyectoSeleccionado.id, posteInicioId: nodoInicio.id, posteFinId: nodoFin.id, colorVisual: colorTramoTemporal } });
                        }
                    }} className="bg-violet-600 hover:bg-violet-700 px-4 py-2 lg:px-8 lg:py-3 rounded-xl font-bold transition-all text-sm lg:text-base">Finalizar Tramo</button>
                    <button onClick={() => { setPuntosTemporales([]); setNodoInicio(null); setNodoFin(null); setTramoBaseParaContinuar(null); setModo('select'); }} className="text-red-400 hover:text-red-300 ml-auto lg:ml-0"><X size={24} className="lg:w-7 lg:h-7" /></button>
                </div>
            )}

            {modal.show && (
                <div className="fixed inset-0 bg-black/80 z-[1003] flex items-center justify-center p-4 backdrop-blur-sm">
                    {modal.type === 'mufa' && <FormMufa data={modal.data} cajas={cajas} onCancel={() => setModal({show:false})} onSuccess={() => setModal({show:false})} crearMufa={crearMufa} actualizarMufa={actualizarMufa} />}
                    {modal.type === 'caja' && <FormCaja data={modal.data} mufas={mufas} cajas={cajas} onCancel={() => setModal({show:false})} onSuccess={() => { fetchCajas(); setModal({show:false}); }} crearCaja={crearCaja} actualizarCaja={actualizarCaja} />}
                    {modal.type === 'caja_rapida' && <FormCajaRapida coordenadas={{ latitud: modal.data.latitud, longitud: modal.data.longitud }} posteId={modal.data.posteId} onCancel={() => setModal({show:false})} onSuccess={() => { fetchCajas(); setModal({show:false}); }} />}
                    {modal.type === 'cliente' && <FormCliente data={modal.data} cajas={cajas} calcularCajaMasCercana={calcularCajaMasCercana} crearCliente={crearCliente} actualizarCliente={actualizarCliente} eliminarCliente={eliminarCliente} onCancel={() => setModal({show:false})} onSuccess={() => setModal({show:false})} />}
                    {modal.type === 'tramo' && <FormTramo data={modal.data} onCancel={() => setModal({show:false})} onSubmit={(datosCompletos) => {
                        crearTramo(datosCompletos).then(() => {
                            setPuntosTemporales([]); setNodoInicio(null); setNodoFin(null); setModo('select'); setModal({show:false});
                        }).catch(err => alert(err.message));
                    }} />}
                    {modal.type === 'search' && <SearchCajaCercana onClose={() => setModal({show:false})} />}
                    {modal.type === 'matriz_empalmes' && <MatrizEmpalmes nodoId={modal.data.nodoId} tipoNodo={modal.data.tipoNodo} onCancel={() => setModal({show:false})} />}
                    {modal.type === 'opciones_continuar' && <FormOpcionesContinuar 
                        data={modal.data} 
                        onCancel={() => setModal({show:false})}
                        onExtender={async () => {
                            try {
                                const tb = modal.data.tramoBase;
                                const mergedPath = [...tb.path, ...modal.data.nuevosPuntos.slice(1)];
                                await actualizarTramo(tb.id, {
                                    path: mergedPath,
                                    posteFinId: modal.data.nuevoFin.id
                                });
                                setPuntosTemporales([]); setNodoInicio(null); setNodoFin(null); setTramoBaseParaContinuar(null); setModo('select'); setModal({show:false});
                            } catch (e) { alert(e.message); }
                        }}
                        onPonerMufa={async (datosNuevoTramo, tipoElegido) => {
                            try {
                                const tb = modal.data.tramoBase;
                                const p = postes.find(po => po.id === tb.posteFinId || po.id === tb.posteInicioId);
                                await crearMufa({
                                    posteId: p.id,
                                    troncalId: tb.id,
                                    codigo: `MUFA-${Date.now().toString().slice(-6)}`,
                                    ratioSplitteo: tipoElegido === 'mufa_pase' ? 'PASE' : '1:16',
                                    hilosTotales: 16,
                                    hilosOcupados: 0,
                                    color: 'Naranja',
                                    latitud: p.latitud,
                                    longitud: p.longitud
                                });
                                await crearTramo(datosNuevoTramo);
                                setPuntosTemporales([]); setNodoInicio(null); setNodoFin(null); setTramoBaseParaContinuar(null); setModo('select'); setModal({show:false});
                            } catch (e) { alert(e.message); }
                        }}
                    />}
                </div>
            )}
        </div>
    );
};

export default MapaPrincipal;
