/**
 * The Code tab of each example: how the table itself is set up in that state, not the example's own wrapper.
 * The whole setup is under "Code" in TableSpecs.mdx.
 */
export const usage = {
  table: `// The whole setup is in Table > Specs, under "Code"
<RespondentsTable table={table} pinLimit={width * 0.5} onWidthChange={setWidth} />`,

  textCell: `// The column's cell
<EditableText
  label={\`Email for \${r.name}\`}
  type="email"
  value={r.email ?? ''}
  rule={emailRule((v) => meta.emailTaken(v, r.id))}
  onCommit={(v) => meta.onUpdate(r.id, { email: v || undefined })}
>
  <span className="cell-main">{r.email}</span>
</EditableText>`,

  error: `// The cell's rule: \`check\` returns the message, or null when the value is valid
const rule: TextRule = {
  label: 'Email',
  max: 254,
  check: (v) =>
    !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(v)
      ? 'Enter an email like name@example.com.'
      : emailTaken(v)
        ? 'Another respondent already uses this email.'
        : null,
}`,

  optionsCell: `// The column's cell. A long list, such as Timezone, also takes \`search={{ label: 'Search timezones' }}\`
<EditableOptions
  label={\`Interview role for \${r.name}\`}
  anchorKey={\`cell:\${r.id}:role\`}
  value={r.role ? [r.role] : []}
  options={['Main', 'Backup']}
  emptyLabel="Not set"
  onCommit={([role]) => meta.onUpdate(r.id, { role })}
>
  {r.role && <Tag>{r.role}</Tag>}
</EditableOptions>`,

  sorted: `const table = useTable({
  // …
  state: { sorting: [{ id: 'respondent', desc: false }] },
})`,

  filtered: `const table = useTable({
  // …
  meta: {
    // The filter icon in the header: what its tooltip says, and what a click opens
    columnFilter: (columnId) =>
      columnId === 'role' ? { text: 'Role is Main', onEdit: () => openFilters('role') } : undefined,
  },
})`,

  pinned: `const table = useTable({
  // …
  // Respondent is always first
  state: { columnPinning: { start: ['respondent', 'pid'], end: [] } },
})`,

  loading: `<RespondentsTable table={table} pinLimit={width * 0.5} onWidthChange={setWidth} loading loadingCount={4} />`,

  noResults: `<RespondentsTable
  table={table}
  pinLimit={width * 0.5}
  onWidthChange={setWidth}
  emptyState={<NoResultsOverlay onClear={clearFilters} />}
/>`,

  viewOnly: `const table = useTable({
  // …
  meta: { readOnly: true, hasRowMenu: false },
})`,
}
