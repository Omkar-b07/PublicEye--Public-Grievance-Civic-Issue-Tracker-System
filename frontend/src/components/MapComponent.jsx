import { inDemo } from '../demo/mode';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crosshair } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import toast from 'react-hot-toast';
import 'leaflet/dist/leaflet.css';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';
import StatusBadge from './StatusBadge';

const pin = L.icon({ iconUrl, shadowUrl, iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34] });

function Controls({ points, onLocationSelect, selectedPosition }) {
  const map = useMap();
  const [locating, setLocating] = useState(false);
  const bounds = JSON.stringify(points.map(i => [i.latitude, i.longitude]));
  useEffect(() => {
    const coordinates = JSON.parse(bounds);
    const fitPins = () => map.fitBounds(coordinates, { padding: [35, 35], maxZoom: 16, animate: false });
    if (coordinates.length) fitPins();
    else map.fitWorld({ animate: false });
    const resize = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
      if (coordinates.length) fitPins();
    });
    resize.observe(map.getContainer());
    return () => resize.disconnect();
  }, [map, bounds]);
  useEffect(() => {
    if (selectedPosition) map.panTo(selectedPosition, { animate: false });
  }, [map, selectedPosition]);
  useMapEvents({ click: e => onLocationSelect?.(e.latlng) });

  function locate(e) {
    e.stopPropagation();
    if (!navigator.geolocation) return toast.error('Location unavailable on this device.');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLocating(false);
      const pos = { lat: coords.latitude, lng: coords.longitude };
      map.setView(pos, 16);
      onLocationSelect?.(pos);
    }, () => {
      setLocating(false);
      toast.error('Couldn’t get your location. Check location permissions.');
    }, { timeout: 10000 });
  }
  return <div className="map-controls" ref={node => { if (node) L.DomEvent.disableClickPropagation(node); }}>
    {!inDemo && <button className="btn" type="button" disabled={locating} onClick={locate}>
      <Crosshair size={16} />{locating ? 'Locating…' : 'My location'}
    </button>}
    {onLocationSelect && <button type="button" className="btn" onClick={() => onLocationSelect(map.getCenter())}>Pin centre</button>}
  </div>;
}

export default function MapComponent({ issues = [], onLocationSelect, selectedPosition, height = '340px' }) {
  const [offline, setOffline] = useState(false);
  return <div className="map">
    <MapContainer style={{ height }} scrollWheelZoom={false}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        eventHandlers={{ tileerror: () => setOffline(true), tileload: () => setOffline(false) }}
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Controls points={issues} onLocationSelect={onLocationSelect} selectedPosition={selectedPosition} />
      {selectedPosition && <Marker icon={pin} position={selectedPosition} alt="Selected location" />}
      {issues.map(i => <Marker icon={pin} key={i.id} position={[i.latitude, i.longitude]} alt={i.title}>
        <Popup><Link to={`/issue/${i.id}`}>{i.title}</Link><br /><StatusBadge status={i.status} /></Popup>
      </Marker>)}
    </MapContainer>
    {offline && <small role="status">Map tiles unavailable. Check your connection.</small>}
  </div>;
}
