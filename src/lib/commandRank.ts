import { defaultFilter } from "cmdk";

export interface Rankable {
  label: string;
  hint?: string;
}

/** A hit on the name always outranks one in the hint. */
function score({ label, hint }: Rankable, query: string) {
  const byName = defaultFilter(label, query);
  if (byName > 0) return 1 + byName;
  return hint?.toLowerCase().includes(query.toLowerCase()) ? 1 : 0;
}

/**
 * Filters the groups and puts the best match first, so Enter does the obvious
 * thing. cmdk 1.1 sorts rows inside a group but never the groups themselves.
 */
export function rankGroups<Row extends Rankable, Group extends { rows: Row[] }>(
  groups: Group[],
  search: string,
): Group[] {
  const query = search.trim();
  if (!query) return groups;
  return groups
    .map((group) => {
      const hits = group.rows
        .map((row) => ({ row, score: score(row, query) }))
        .filter((hit) => hit.score > 0)
        .sort((a, b) => b.score - a.score);
      return { group: { ...group, rows: hits.map((hit) => hit.row) }, best: hits[0]?.score ?? 0 };
    })
    .filter(({ best }) => best > 0)
    .sort((a, b) => b.best - a.best)
    .map(({ group }) => group);
}
