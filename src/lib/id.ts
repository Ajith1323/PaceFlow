/**
 * Collision-resistant id for locally created records (sortable by creation time).
 * Local ids stay valid when records later sync to Supabase (text primary keys).
 */
export function createId(prefix = ''): string {
  const time = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}${time}${rand}`;
}
