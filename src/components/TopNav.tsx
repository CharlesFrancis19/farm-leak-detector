/** Centred pill navigation, in the style of the reference dashboard. */
const ITEMS = [
  { label: "Overview", href: "#overview", active: true },
  { label: "Milk", href: "#milk", active: false },
  { label: "Feed", href: "#feed", active: false },
  { label: "Paddocks", href: "#paddocks", active: false },
  { label: "Months", href: "#months", active: false },
  { label: "Assistant", href: "#assistant", active: false },
];

export default function TopNav() {
  return (
    <nav className="top-nav" aria-label="Sections">
      <div className="nav-pill">
        {ITEMS.map((item) => (
          <a key={item.label} href={item.href} className={item.active ? "active" : undefined}>
            {item.label}
          </a>
        ))}
      </div>
    </nav>
  );
}
