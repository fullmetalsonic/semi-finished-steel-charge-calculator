export function SectionHeading({ id, number, title }) {
  return (
    <header className="section-heading">
      <span className="section-heading__number" aria-hidden="true">{number}</span>
      <h2 id={id}>{title}</h2>
    </header>
  );
}
