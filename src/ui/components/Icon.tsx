export type IconName =
  | 'food'
  | 'larvae'
  | 'pheromone'
  | 'gems'
  | 'queen'
  | 'lock'
  | 'settings'
  | 'pause'
  | 'play'
  | 'rain'
  | 'ant'
  | 'colony'
  | 'horn';

const ICON_SRCS: Partial<Record<IconName, string>> = {
  food: './assets/icons/food.webp',
  larvae: './assets/icons/larvae.webp',
  pheromone: './assets/icons/pheromone.webp',
  gems: './assets/icons/gems.webp',
  queen: './assets/icons/queen.webp',
  rain: './assets/icons/rain.webp',
  horn: './assets/icons/horn.webp',
  settings: './assets/icons/settings.webp',
  lock: './assets/icons/lock.webp',
  pause: './assets/icons/pause.webp',
  play: './assets/icons/play.webp',
  ant: './assets/sprites/ant_soldier.webp',
  colony: './assets/sprites/mound.webp',
};

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const src = ICON_SRCS[name];
  if (src) {
    return (
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        aria-hidden="true"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          objectFit: 'contain',
          display: 'inline-block',
          verticalAlign: 'middle',
          flexShrink: 0,
          filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.5))',
        }}
      />
    );
  }
  return null;
}
