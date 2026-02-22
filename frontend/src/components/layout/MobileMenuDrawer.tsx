import { Home, Flame, PlaySquare, CircleUserRound, ListVideo, History, Compass, Radio, ThumbsUp, X } from "lucide-react";

interface MobileMenuDrawerProps {
  open: boolean;
  activeSection: string;
  onClose: () => void;
  onSelectSection: (section: string) => void;
}

const groups = [
  {
    title: "Principal",
    items: [
      { icon: Home, label: "Inicio" },
      { icon: Flame, label: "Shorts" },
      { icon: PlaySquare, label: "Suscripciones" },
      { icon: CircleUserRound, label: "Tu" }
    ]
  },
  {
    title: "Tu espacio",
    items: [
      { icon: CircleUserRound, label: "Tu canal" },
      { icon: ListVideo, label: "Biblioteca" },
      { icon: History, label: "Historial" }
    ]
  },
  {
    title: "Explorar",
    items: [
      { icon: Compass, label: "Explorar" },
      { icon: Radio, label: "En directo" },
      { icon: ThumbsUp, label: "Me gusta" }
    ]
  }
];

export default function MobileMenuDrawer({
  open,
  activeSection,
  onClose,
  onSelectSection
}: MobileMenuDrawerProps) {
  return (
    <>
      {open ? <button className="mobile-menu-overlay" onClick={onClose} aria-label="Cerrar menu movil" /> : null}
      <aside className={`mobile-menu-drawer ${open ? "open" : ""}`} aria-hidden={!open}>
        <header className="mobile-menu-header">
          <strong>Menu</strong>
          <button type="button" className="icon-btn ghost" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </header>

        {groups.map((group) => (
          <section key={group.title} className="mobile-menu-group">
            <h4>{group.title}</h4>
            <nav>
              {group.items.map(({ icon: Icon, label }) => (
                <button
                  key={label}
                  type="button"
                  className={`mobile-menu-item ${activeSection === label ? "active" : ""}`}
                  onClick={() => {
                    onSelectSection(label);
                    onClose();
                  }}
                >
                  <Icon size={18} />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          </section>
        ))}
      </aside>
    </>
  );
}
