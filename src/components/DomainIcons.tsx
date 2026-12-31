import React from 'react';
import {
  Aperture,
  BatteryCharging,
  Box,
  Camera,
  Clapperboard,
  Crosshair,
  FileText,
  FolderOpen,
  Link2,
  Mic,
  Paintbrush,
  Palette,
  Sparkles,
  Sun,
  Table2,
  Users,
} from 'lucide-react';
import { EquipmentCategory, LinkKind, Subdivision } from '../types';

export const SubdivisionIcon: React.FC<{ sub: Subdivision; className?: string }> = ({
  sub,
  className = 'w-4 h-4',
}) => {
  switch (sub) {
    case 'DESIGN':
      return <Palette className={className} />;
    case 'DEKOR':
      return <Paintbrush className={className} />;
    case 'EDITING':
      return <Clapperboard className={className} />;
    case 'INTERNAL':
      return <Users className={className} />;
    case 'DOKUM':
      return <Camera className={className} />;
  }
};

export const LinkKindIcon: React.FC<{ kind: LinkKind; className?: string }> = ({
  kind,
  className = 'w-4 h-4',
}) => {
  switch (kind) {
    case 'DOCS':
      return <FileText className={className} />;
    case 'SHEETS':
      return <Table2 className={className} />;
    case 'DRIVE':
      return <FolderOpen className={className} />;
    case 'FIGMA':
      return <Palette className={className} />;
    case 'CANVA':
      return <Sparkles className={className} />;
    default:
      return <Link2 className={className} />;
  }
};

export const EquipmentCategoryIcon: React.FC<{ cat: EquipmentCategory; className?: string }> = ({
  cat,
  className = 'w-4 h-4',
}) => {
  switch (cat) {
    case 'CAMERA':
      return <Camera className={className} />;
    case 'LENS':
      return <Aperture className={className} />;
    case 'TRIPOD':
      return <Crosshair className={className} />;
    case 'LIGHTING':
      return <Sun className={className} />;
    case 'AUDIO':
      return <Mic className={className} />;
    case 'BATTERY_MEMORY':
      return <BatteryCharging className={className} />;
    default:
      return <Box className={className} />;
  }
};
