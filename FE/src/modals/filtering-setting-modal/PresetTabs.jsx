import React from 'react';
// import { Button } from '@/components/ui/button';

const presets = [
  { id: 'kids', label: '키즈/청정 방송' },
  { id: 'mild', label: '순한맛 방송' },
  { id: 'spicy', label: '매운맛 방송' },
];

function PresetTabs({ activePreset, onSelectPreset }) {
  return (
    <div className="self-stretch flex gap-4">
      {presets.map(({ id, label }) => (
        <button
          key={id}
          onClick={() => onSelectPreset(id)}
          className={`px-4 py-2 rounded-lg border text-sm transition-all
            ${activePreset === id
              ? 'bg-black text-white font-semibold'
              : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-100'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default PresetTabs;
