'use client';

import { useEffect, useRef } from 'react';
import maplibregl, { type Map as MapLibreMap, type GeoJSONSource } from 'maplibre-gl';

export type Point = { lat: number; lng: number; accuracy?: number | null };
type Props = { current: Point; destination?: Point | null };

function circleFeature(point: Point, radius: number) {
  const steps = 48;
  const coordinates: number[][] = [];
  const latScale = 111_320;
  const lngScale = Math.max(1, 111_320 * Math.cos(point.lat * Math.PI / 180));
  for (let i = 0; i <= steps; i++) {
    const angle = 2 * Math.PI * i / steps;
    coordinates.push([point.lng + Math.cos(angle) * radius / lngScale, point.lat + Math.sin(angle) * radius / latScale]);
  }
  return { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [coordinates] } };
}

export default function TripMap({ current, destination }: Props) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  useEffect(() => {
    if (!element.current || map.current) return;
    const instance = new maplibregl.Map({
      container: element.current, center: [current.lng, current.lat], zoom: 15,
      attributionControl: true, cooperativeGestures: true,
      style: { version: 8, sources: { osm: { type: 'raster', tiles: [process.env.NEXT_PUBLIC_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' } }, layers: [{ id: 'paper', type: 'background', paint: { 'background-color': '#EAE6DF' } }, { id: 'osm-raster', type: 'raster', source: 'osm' }] },
    });
    map.current = instance;
    instance.on('load', () => {
      instance.addSource('current-accuracy', { type: 'geojson', data: circleFeature(current, Math.max(accuracy(current.accuracy), 24)) });
      instance.addLayer({ id: 'current-halo', type: 'fill', source: 'current-accuracy', paint: { 'fill-color': '#14313A', 'fill-opacity': 0.12 } });
      if (destination) {
        instance.addSource('destination-point', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [destination.lng, destination.lat] } } });
        instance.addLayer({ id: 'destination-ring', type: 'circle', source: 'destination-point', paint: { 'circle-radius': 8, 'circle-color': '#F6F2EC', 'circle-stroke-color': '#14313A', 'circle-stroke-width': 2 } });
      }
      instance.addSource('current-point', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [current.lng, current.lat] } } });
      instance.addLayer({ id: 'current-dot', type: 'circle', source: 'current-point', paint: { 'circle-radius': 7, 'circle-color': '#14313A', 'circle-stroke-color': '#F6F2EC', 'circle-stroke-width': 2.5 } });
    });
    return () => { instance.remove(); map.current = null; };
    // The map is created once, then its GeoJSON sources are updated below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const update = () => {
      (instance.getSource('current-point') as GeoJSONSource | undefined)?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [current.lng, current.lat] } });
      (instance.getSource('current-accuracy') as GeoJSONSource | undefined)?.setData(circleFeature(current, Math.max(accuracy(current.accuracy), 24)));
      instance.easeTo({ center: [current.lng, current.lat], duration: 220 });
      if (destination) (instance.getSource('destination-point') as GeoJSONSource | undefined)?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [destination.lng, destination.lat] } });
    };
    if (instance.isStyleLoaded()) update(); else instance.once('load', update);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current.lat, current.lng, current.accuracy, destination?.lat, destination?.lng]);
  return <div ref={element} aria-label="Map showing the shared trip location" role="img" className="map-muted absolute inset-0" />;
}
function accuracy(value?: number | null) { return typeof value === 'number' && Number.isFinite(value) ? Math.min(400, Math.max(12, value)) : 40; }
