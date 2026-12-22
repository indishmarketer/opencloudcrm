/** Plain striped key/value table for the admin's free-form facts (OS, virtualization,
 * backups, regions, root access, ...) -- deliberately not icon cards; those are reserved
 * for the fixed hardware numbers above this section. */
export default function TechSpecsTable({ rows }: { rows: [string, string][] }) {
  if (!rows.length) return null;
  return <section className="sd-tech-specs"><h2>Technical Specifications</h2><table><tbody>{rows.map(([label, value], i) => <tr key={i}><th>{label}</th><td>{value}</td></tr>)}</tbody></table></section>;
}
