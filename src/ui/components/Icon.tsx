export type IconName = 'food' | 'larvae' | 'pheromone' | 'gems' | 'queen' | 'lock' | 'settings' | 'pause' | 'play' | 'rain' | 'ant' | 'colony';

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  const props = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round' as const, 'stroke-linejoin': 'round' as const };
  switch (name) {
    case 'food':
      return (
        <svg {...props} style={{ color: '#7ce85d' }}>
          <path d="M5 19c8 0 14-6 14-14-8 0-14 6-14 14z" fill="currentColor" fillOpacity="0.25" />
          <path d="M5 19l9-9" />
        </svg>
      );
    case 'larvae':
      return (
        <svg {...props} style={{ color: '#ffe8c2' }}>
          <ellipse cx="12" cy="13" rx="6" ry="8" fill="currentColor" fillOpacity="0.28" />
        </svg>
      );
    case 'pheromone':
      return (
        <svg {...props} style={{ color: '#c77dff' }}>
          <path d="M12 21s-7-4.5-7-10a7 7 0 0 1 14 0c0 5.5-7 10-7 10z" fill="currentColor" fillOpacity="0.3" />
        </svg>
      );
    case 'gems':
      return (
        <svg {...props} style={{ color: '#5ce1e6' }}>
          <polygon points="6 4 18 4 22 10 12 21 2 10" fill="currentColor" fillOpacity="0.28" />
        </svg>
      );
    case 'queen':
      return (
        <svg {...props} style={{ color: '#ffd23f' }}>
          <path d="M3 18h18l-2-10-4 4-3-6-3 6-4-4z" fill="currentColor" fillOpacity="0.35" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...props}>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3m0 14v3M4.9 4.9l2.1 2.1m10 10l2.1 2.1M2 12h3m14 0h3M4.9 19.1L7 17m10-10l2.1-2.1" />
        </svg>
      );
    case 'pause':
      return (
        <svg {...props}>
          <rect x="6" y="5" width="4" height="14" fill="currentColor" />
          <rect x="14" y="5" width="4" height="14" fill="currentColor" />
        </svg>
      );
    case 'play':
      return (
        <svg {...props}>
          <polygon points="6 4 20 12 6 20" fill="currentColor" />
        </svg>
      );
    case 'rain':
      return (
        <svg {...props} style={{ color: '#7df56c' }}>
          <path d="M7 14l-1.5 4M12 14l-1.5 4M17 14l-1.5 4" />
          <path d="M6 12a4 4 0 0 1 .8-7.9A5.5 5.5 0 0 1 17.5 6a3.5 3.5 0 0 1 .5 6z" fill="currentColor" fillOpacity="0.25" />
        </svg>
      );
    case 'ant':
      return (
        <svg {...props}>
          <circle cx="12" cy="7" r="2.5" />
          <circle cx="12" cy="12" r="2" />
          <ellipse cx="12" cy="17.5" rx="3" ry="3.5" />
        </svg>
      );
    case 'colony':
      return (
        <svg {...props}>
          <path d="M3 19L12 6l9 13z" fill="currentColor" fillOpacity="0.25" />
        </svg>
      );
  }
}
