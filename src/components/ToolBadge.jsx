import { TONES } from '../lib/registry.jsx'

/** Crisp coloured rounded-square icon badge used by the nav menus. */
export default function ToolBadge({ tool, size = 15, box = 'h-7 w-7 rounded-md' }) {
  return (
    <span
      className={`flex ${box} shrink-0 items-center justify-center transition-transform group-hover:scale-105 ${TONES[tool.tone] || TONES.slate}`}
    >
      <tool.icon size={size} strokeWidth={2} />
    </span>
  )
}
