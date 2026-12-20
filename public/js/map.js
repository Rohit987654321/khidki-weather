/* global maplibregl */
const ATTR = 'Imagery © Esri, Maxar · Terrain: Mapzen/AWS · Weather: Open-Meteo · Places: Wikipedia · News: Google News';

export function initMap(el) {
  const map = new maplibregl.Map({
    container: el,
    center: [79, 22.5], zoom: 3.6, pitch: 0, bearing: 0, maxPitch: 75,
    attributionControl: false,
    style: {
      version: 8,
      sources: {
        sat: { type: 'raster', tileSize: 256, maxzoom: 18, tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'] },
        labels: { type: 'raster', tileSize: 256, maxzoom: 18, tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'] },
        dem: { type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 12, tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'] },
      },
      layers: [
        { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': -0.1, 'raster-contrast': 0.08 } },
        { id: 'labels', type: 'raster', source: 'labels', paint: { 'raster-opacity': 0.85 } },
      ],
      terrain: { source: 'dem', exaggeration: 1.4 },
      sky: { 'sky-color': '#7fa7c9', 'horizon-color': '#e8d8c0', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-color': '#c9c3b8', 'fog-ground-blend': 0.4 },
    },
  });
  map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: ATTR }), 'bottom-right');
  // Gentle drift after each flight, so the view never feels frozen. Any user drag stops it.
  map.on('moveend', (e) => { if (e.drift || e.originalEvent) return; map.easeTo({ bearing: map.getBearing() + 18, duration: 45000, easing: (t) => t }, { drift: true }); });
  return map;
}

export function flyToPlace(map, { lat, lon, zoom = 11.5, pitch = 62 }) {
  map.stop();
  map.flyTo({ center: [lon, lat], zoom, pitch, bearing: (Math.random() * 50) - 25, duration: 5200, curve: 1.7, essential: true });
}

// Night dims the land and turns the sky dark; day restores it.
export function setTimeOfDay(map, isDay) {
  const apply = () => {
    map.setPaintProperty('sat', 'raster-brightness-max', isDay ? 1 : 0.45);
    map.setSky(isDay
      ? { 'sky-color': '#7fa7c9', 'horizon-color': '#e8d8c0', 'fog-color': '#c9c3b8', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.4 }
      : { 'sky-color': '#060b1a', 'horizon-color': '#1d2a44', 'fog-color': '#0b1020', 'sky-horizon-blend': 0.5, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.5 });
  };
  map.isStyleLoaded() ? apply() : map.once('load', apply);
}

let markers = [];
export function setPins(map, items, onClick) {
  markers.forEach((m) => m.remove());
  markers = items.map((it) => {
    const el = document.createElement('div');
    el.className = 'pin';
    el.innerHTML = '<i></i><span></span>';
    el.querySelector('span').textContent = it.name;
    el.addEventListener('click', (e) => { e.stopPropagation(); onClick?.(it); });
    return new maplibregl.Marker({ element: el, anchor: 'left' }).setLngLat([it.lon, it.lat]).addTo(map);
  });
}
