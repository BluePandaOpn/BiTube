import { useEffect, useRef, useState } from "react";
import { fetchUserProfile, saveUserProfileRemote } from "../lib/platform";
import { loadUserProfile, normalizeUserProfile, saveUserProfile } from "../lib/userStore";
import type { UserProfile } from "../types/user";

type ProfileUpdater = (current: UserProfile) => UserProfile;

export function useUserProfile() {
  const [userProfile, setUserProfile] = useState<UserProfile>(() => loadUserProfile());
  const remoteSyncEnabled = useRef(true);

  useEffect(() => {
    let mounted = true;
    const profileId = userProfile.id;

    async function hydrate() {
      try {
        const remote = await fetchUserProfile(profileId);
        if (!mounted) return;
        const normalized = normalizeUserProfile(remote.profile);
        const persisted = saveUserProfile(normalized);
        setUserProfile(persisted);
      } catch (_error) {
        // Si falla API, mantiene localStorage.
        remoteSyncEnabled.current = false;
      }
    }

    void hydrate();
    return () => {
      mounted = false;
    };
    // Solo hidrata una vez al montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!remoteSyncEnabled.current) return;

    const timer = setTimeout(() => {
      void saveUserProfileRemote(userProfile.id, userProfile).catch(() => {
        // Sincronizacion remota no bloqueante.
        remoteSyncEnabled.current = false;
      });
    }, 420);
    return () => clearTimeout(timer);
  }, [userProfile]);

  function updateProfile(updater: ProfileUpdater) {
    setUserProfile((current) => {
      const next = updater(current);
      return saveUserProfile(next);
    });
  }

  return {
    userProfile,
    setUserProfile,
    updateProfile
  };
}
