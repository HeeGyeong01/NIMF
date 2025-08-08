// src/components/SeverityToggle.jsx
import React from 'react'
import { cn } from '@/lib/utils'

const OPTIONS = [
  { key: 'low',  label: '하' },
  { key: 'mid',  label: '중' },
  { key: 'high', label: '상' }
]

export default function SeverityToggle({ value, onChange }) {
  return (
    <div className="inline-flex bg-zinc-700 rounded-md">
      {OPTIONS.map(({ key, label }) => {
        const isSelected = value === key
        return (
          <button
            key={key}
            type="button"
            aria-pressed={isSelected}
            className={cn(
              'px-4 py-0.5 text-sm font-semibold focus:outline-none',
              // 첫/마지막 버튼에만 모서리 살리기
              key === 'low' ? 'rounded-l-md' : '',
              key === 'high' ? 'rounded-r-md' : '',
              // 선택된 경우 vs 아닌 경우
              isSelected
                ? 'bg-zinc-500 text-neutral-50'
                : 'bg-transparent text-zinc-400 hover:text-neutral-50'
            )}
            onClick={() => {
              if (!isSelected) onChange(key)
            }}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}
