import FileCard from './FileCard.jsx'

/**
 * Page/file thumbnail grid: fixed 200x275 cards, centered rows that wrap.
 * Never stretches cards to the stage width, so landscape and portrait pages
 * both keep their natural proportions.
 *
 * Props:
 * - items: [{ key, label, url, selected, badge, rotation, footer }]
 * - onSelect(item, index), onRotate(item, index), onDelete(item, index)
 */
export default function PageGrid({ items, onSelect, onRotate, onDelete }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-6">
      {items.map((item, index) => (
        <FileCard
          key={item.key}
          url={item.url}
          label={item.label}
          footer={item.footer}
          badge={item.badge}
          selected={Boolean(item.selected)}
          dimmed={Boolean(item.selected)}
          rotation={item.rotation || 0}
          onSelect={onSelect ? () => onSelect(item, index) : undefined}
          onRotate={onRotate ? () => onRotate(item, index) : undefined}
          onRemove={onDelete ? () => onDelete(item, index) : undefined}
        />
      ))}
    </div>
  )
}
