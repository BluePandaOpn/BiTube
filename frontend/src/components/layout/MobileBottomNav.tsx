import { CircleUserRound, Flame, Home, PlaySquare } from "lucide-react";

interface MobileBottomNavProps {
  activeSection: string;
  onSelectSection: (section: string) => void;
}

const tabs = [
  { icon: Home, label: "Inicio" },
  { icon: Flame, label: "Shorts" },
  { icon: PlaySquare, label: "Suscripciones" },
  { icon: CircleUserRound, label: "Tu" }
];

export default function MobileBottomNav({
  activeSection,
  onSelectSection
}: MobileBottomNavProps) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Navegacion movil">
      {tabs.map(({ icon: Icon, label }) => (
        <button
          key={label}
          className={`mobile-tab ${activeSection === label ? "active" : ""}`}
          onClick={() => onSelectSection(label)}
        >
          <Icon size={20} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}
