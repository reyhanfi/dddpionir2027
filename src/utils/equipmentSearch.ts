type SearchableEquipment = { name: string; ownerName: string };
export const equipmentOwnerKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID');

export function filterEquipment<T extends SearchableEquipment>(equipment: T[], query: string, owner: string): T[] {
  const search = query.trim().toLocaleLowerCase('id-ID');
  return equipment.filter(item => (!search || item.name.toLocaleLowerCase('id-ID').includes(search)) &&
    (owner === 'ALL' || equipmentOwnerKey(item.ownerName) === owner));
}

export function equipmentOwnerOptions(equipment: SearchableEquipment[]) {
  const owners = new Map<string, string>();
  for (const item of equipment) {
    const key = equipmentOwnerKey(item.ownerName);
    if (!owners.has(key)) owners.set(key, item.ownerName.trim().replace(/\s+/g, ' ') || 'Tanpa nama pemilik');
  }
  return [...owners].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'id-ID'));
}
