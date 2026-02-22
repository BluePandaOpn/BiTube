import type { FormEvent } from "react";
import { Bell, Menu, Mic, Search, Upload, UserCircle2 } from "lucide-react";

interface NavbarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  onSubmitSearch?: () => void;
  onMenuClick?: () => void;
  onVoiceSearch?: () => void;
  onCreateClick?: () => void;
  notificationCount?: number;
  onToggleNotifications: () => void;
  onToggleProfile: () => void;
}

export default function Navbar({
  searchTerm,
  onSearchChange,
  onSubmitSearch,
  onMenuClick,
  onVoiceSearch,
  onCreateClick,
  notificationCount = 0,
  onToggleNotifications,
  onToggleProfile
}: NavbarProps) {
  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmitSearch?.();
  }

  return (
    <header className="navbar">
      <div className="navbar-left">
        <button className="icon-btn ghost" aria-label="Menu principal" onClick={onMenuClick}>
          <Menu size={20} />
        </button>
        <div className="yt-brand" aria-label="BiTube">
          <span className="yt-brand-icon">{">"}</span>
          <span className="yt-brand-text">BiTube</span>
        </div>
      </div>
      <div className="navbar-center">
        <form className="search-box" onSubmit={handleSearchSubmit}>
          <label htmlFor="search" className="sr-only">
            Buscar videos
          </label>
          <input
            id="search"
            type="text"
            placeholder="Buscar"
            value={searchTerm}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          <button className="search-btn" aria-label="Buscar" type="submit">
            <Search size={18} />
          </button>
        </form>
        <button className="icon-btn ghost" aria-label="Busqueda por voz" onClick={onVoiceSearch}>
          <Mic size={18} />
        </button>
      </div>
      <div className="navbar-actions">
        <button className="icon-btn ghost" aria-label="Crear" onClick={onCreateClick}>
          <Upload size={18} />
        </button>
        <button
          className="icon-btn ghost"
          aria-label="Notificaciones"
          onClick={onToggleNotifications}
        >
          <Bell size={18} />
          {notificationCount > 0 ? (
            <span className="icon-badge">{notificationCount > 99 ? "99+" : notificationCount}</span>
          ) : null}
        </button>
        <button className="icon-btn ghost" aria-label="Perfil" onClick={onToggleProfile}>
          <UserCircle2 size={20} />
        </button>
      </div>
    </header>
  );
}
