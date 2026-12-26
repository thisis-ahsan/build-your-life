import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { roomApi } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const RoomContext = createContext(null);
const ACTIVE_ROOM_KEY = 'byl_active_room';

export function RoomProvider({ children }) {
  const { user } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [activeRoomId, setActiveRoomId] = useState(() => localStorage.getItem(ACTIVE_ROOM_KEY));
  const [loading, setLoading] = useState(false);

  const refreshRooms = useCallback(async () => {
    if (!user?.onboarding?.completed) return [];
    setLoading(true);
    try {
      const { rooms: loaded } = await roomApi.list();
      setRooms(loaded);
      setActiveRoomId((current) => {
        if (current && loaded.some((r) => r.id === current)) return current;
        const social = loaded.find((r) => r.type === 'social');
        const next = (social || loaded[0])?.id || null;
        if (next) localStorage.setItem(ACTIVE_ROOM_KEY, next);
        else localStorage.removeItem(ACTIVE_ROOM_KEY);
        return next;
      });
      return loaded;
    } finally {
      setLoading(false);
    }
  }, [user?.onboarding?.completed]);

  useEffect(() => {
    refreshRooms().catch(() => {});
  }, [refreshRooms]);

  const selectRoom = useCallback((roomId) => {
    setActiveRoomId(roomId);
    if (roomId) localStorage.setItem(ACTIVE_ROOM_KEY, roomId);
    else localStorage.removeItem(ACTIVE_ROOM_KEY);
  }, []);

  const activeRoom = rooms.find((r) => r.id === activeRoomId) || null;

  return (
    <RoomContext.Provider value={{ rooms, activeRoom, activeRoomId, selectRoom, refreshRooms, loading }}>
      {children}
    </RoomContext.Provider>
  );
}

export function useRoom() {
  const ctx = useContext(RoomContext);
  if (!ctx) throw new Error('useRoom must be used within RoomProvider');
  return ctx;
}
