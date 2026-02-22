import {
  CircleUserRound,
  Compass,
  Flame,
  History,
  Home,
  ListVideo,
  PlaySquare,
  Radio,
  ThumbsUp
} from "lucide-react";

const primaryItems = [
  { icon: Home, label: "Inicio" },
  { icon: Flame, label: "Shorts" },
  { icon: PlaySquare, label: "Suscripciones" }
];

const userItems = [
  { icon: CircleUserRound, label: "Tu canal" },
  { icon: ListVideo, label: "Biblioteca" },
  { icon: History, label: "Historial" }
];

const exploreItems = [
  { icon: Compass, label: "Explorar" },
  { icon: Radio, label: "En directo" },
  { icon: ThumbsUp, label: "Me gusta" }
];

interface SidebarProps {
  activeSection: string;
  onSelectSection: (section: string) => void;
}

export default function Sidebar({ activeSection, onSelectSection }: SidebarProps) {
  return (
    <aside className="sidebar">
      <nav className="menu-group">
        {primaryItems.map(({ icon: Icon, label }) => (
          <button
            key={label}
            className={`menu-item ${activeSection === label ? "active" : ""}`}
            onClick={() => onSelectSection(label)}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <hr />
      <h4>Tu</h4>
      <nav className="menu-group">
        {userItems.map(({ icon: Icon, label }) => (
          <button
            key={label}
            className={`menu-item ${activeSection === label ? "active" : ""}`}
            onClick={() => onSelectSection(label)}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <hr />
      <h4>Explorar</h4>
      <nav className="menu-group">
        {exploreItems.map(({ icon: Icon, label }) => (
          <button
            key={label}
            className={`menu-item ${activeSection === label ? "active" : ""}`}
            onClick={() => onSelectSection(label)}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </aside>
  );
}
