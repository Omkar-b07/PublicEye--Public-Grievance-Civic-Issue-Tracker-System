export const shortcuts = [
  { key: 'Roads & Sidewalks', label: 'Roads' },
  { key: 'Water & Plumbing', label: 'Water supply' },
  { key: 'Sanitation & Waste', label: 'Waste' },
  { key: 'Street Lighting', label: 'Streetlights' },
  { key: 'Parks & Recreation', label: 'Parks & trees' },
];

export const categories = [...shortcuts.map(item => item.key), 'Public Safety', 'Other'];
