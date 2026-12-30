import { Shield, Sparkles, Cpu, Flame, Compass, MapPin, Landmark, Swords, Gem, Users, ScrollText, Feather, Cog } from 'lucide-react';
import type { WikiCategoryKey } from '@/lib/wiki-types';

export function PillarIcon({
  category,
  className = 'h-4 w-4',
}: {
  category: WikiCategoryKey;
  className?: string;
}) {
  switch (category) {
    case 'character':
      return <Swords className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'featured_character':
      return <Users className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'creature':
      return <Flame className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'asi':
      return <Sparkles className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'mech':
      return <Cpu className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'location':
      return <MapPin className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'myriad_life':
      return <Feather className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'polity':
      return <Landmark className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'martial_art':
      return <Compass className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'item':
      return <Gem className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'chronicle':
      return <ScrollText className={className} strokeWidth={1.75} aria-hidden="true" />;
    case 'construct':
      return <Cog className={className} strokeWidth={1.75} aria-hidden="true" />;
    default:
      return <Shield className={className} strokeWidth={1.75} aria-hidden="true" />;
  }
}

export function getPillarCssColor(category: WikiCategoryKey): string {
  switch (category) {
    case 'character':
      return 'var(--pillar-character)';
    case 'featured_character':
      return 'var(--pillar-featured)';
    case 'creature':
      return 'var(--pillar-creature)';
    case 'asi':
      return 'var(--pillar-asi)';
    case 'mech':
      return 'var(--pillar-mech)';
    case 'location':
      return 'var(--pillar-location)';
    case 'myriad_life':
      return 'var(--pillar-myriad)';
    case 'polity':
      return 'var(--pillar-polity)';
    case 'item':
      return 'var(--pillar-item)';
    case 'martial_art':
      return 'var(--pillar-martial)';
    case 'chronicle':
      return 'var(--pillar-chronicle)';
    case 'construct':
      return 'var(--pillar-construct)';
    default:
      return 'var(--pillar-extra)';
  }
}
