import { Camera, History, Home, Menu, Package } from 'lucide-react';
import type { Ref } from 'react';

export function MobileNavigation({ activeKey, onHome, onEquipment, onAttendance, onActivity, onMenu, hiddenByDrawer = false, menuButtonRef }: {
  activeKey: string; onHome: () => void; onEquipment: () => void; onAttendance: () => void; onActivity: () => void; onMenu: () => void;
  hiddenByDrawer?: boolean; menuButtonRef?: Ref<HTMLButtonElement>;
}) {
  return <nav className={`mobile-bottom-nav${hiddenByDrawer ? ' is-drawer-covered' : ''}`} aria-label="Menu cepat mobile" aria-hidden={hiddenByDrawer || undefined} inert={hiddenByDrawer || undefined}>
    <button type="button" className="mobile-bottom-btn" data-active={activeKey === 'HOME' || undefined} onClick={onHome}><Home size={20} /><span>Beranda</span></button>
    <button type="button" className="mobile-bottom-btn" data-active={['EQUIPMENT_LIST','EQUIPMENT_BOOKING','LOAN_HISTORY'].includes(activeKey) || undefined} onClick={onEquipment}><Package size={20} /><span>Alat</span></button>
    <button type="button" className="mobile-bottom-btn" onClick={onAttendance}><Camera size={21} /><span>Absen</span></button>
    <button type="button" className="mobile-bottom-btn" data-active={activeKey === 'MY_ACTIVITY' || undefined} onClick={onActivity}><History size={20} /><span>Aktivitas</span></button>
    <button ref={menuButtonRef} type="button" className="mobile-bottom-btn" aria-label="Buka menu navigasi" aria-controls="main-navigation" aria-expanded={hiddenByDrawer} onClick={onMenu}><Menu size={20} /><span>Menu</span></button>
  </nav>;
}
