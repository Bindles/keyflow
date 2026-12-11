import { IconStar } from './Icons'

export function Stars({ count, size = 14 }: { count: number; size?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${count} of 3 stars`}>
      {[0, 1, 2].map((index) => (
        <IconStar key={index} size={size} filled={index < count} />
      ))}
    </span>
  )
}
