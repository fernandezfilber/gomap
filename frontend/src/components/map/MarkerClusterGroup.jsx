import { createElementObject, createLayerComponent } from '@react-leaflet/core';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';

const MarkerClusterGroup = createLayerComponent((props, context) => {
    const options = { ...props };
    delete options.children;
    const group = L.markerClusterGroup({
        chunkedLoading: true,
        chunkInterval: 100,
        chunkDelay: 25,
        maxClusterRadius: 40,
        disableClusteringAtZoom: 19,
        animate: false,
        animateAddingMarkers: false,
        showCoverageOnHover: false,
        ...options
    });

    return createElementObject(group, context);
});

export default MarkerClusterGroup;
