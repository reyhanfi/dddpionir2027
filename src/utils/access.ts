import type { HubLink, LinkSection, Subdivision } from '../types';

export function mergeSharedLinks(links: HubLink[]): HubLink[] {
  return links.map(link => link.section === 'ALL_DDD' ? { ...link, section: 'UMUM' } : link);
}

export function canAccessLinkSection(profile: { subdivision: Subdivision; isOrganizer: boolean } | null, section: LinkSection): boolean {
  if (section === 'JUNDAN') return false;
  return Boolean(profile && (profile.isOrganizer || section === 'UMUM' || section === 'ALL_DDD' || section === profile.subdivision
    || (profile.subdivision === 'INTERNAL' && ['DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL'].includes(section))));
}

export function canAddLinkSection(profile: { subdivision: Subdivision; isOrganizer: boolean } | null, section: LinkSection): boolean {
  if (section === 'JUNDAN') return false;
  return Boolean(profile && (profile.isOrganizer || section === 'UMUM' || section === 'ALL_DDD' || section === profile.subdivision));
}

export function hasSignedInProfile(user: { id: string } | null, profile: { id: string } | null): boolean {
  return Boolean(user && profile && user.id === profile.id);
}

export function requireSignedInProfile(user: { id: string } | null, profile: { id: string } | null): void {
  if (!hasSignedInProfile(user, profile)) throw new Error('Masuk dan lengkapi profil akun terlebih dahulu.');
}
