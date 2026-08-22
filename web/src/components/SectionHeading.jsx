export function SectionHeading({ id, number, tone, title }) {
  return (
    <header className={`section-heading section-heading--${tone}`}>
      <span className="section-heading__number" aria-hidden="true">{String(number).padStart(2, "0")}</span>
      <h2 id={id}>{title}</h2>
    </header>
  );
}
