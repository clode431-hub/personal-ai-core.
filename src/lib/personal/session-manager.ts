/**
 * Session manager for Personal AI Core.
 * Tracks user sessions and conversation context.
 */

export type Session = {
  id: string;
  userId: string;
  createdAt: number;
  lastActive: number;
  messageCount: number;
  context: string[];
};

const sessions = new Map<string, Session>();

export function createSession(userId: string): Session {
  const id = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const session: Session = {
    id,
    userId,
    createdAt: Date.now(),
    lastActive: Date.now(),
    messageCount: 0,
    context: [],
  };
  sessions.set(id, session);
  return session;
}

export function getSession(id: string): Session | undefined {
  return sessions.get(id);
}

export function updateSession(id: string, message: string): Session | undefined {
  const session = sessions.get(id);
  if (!session) return undefined;
  session.lastActive = Date.now();
  session.messageCount++;
  session.context.push(message);
  if (session.context.length > 20) {
    session.context = session.context.slice(-20);
  }
  return session;
}

export function endSession(id: string): boolean {
  return sessions.delete(id);
}

export function getActiveSessions(userId: string): Session[] {
  return [...sessions.values()].filter(s => s.userId === userId);
}
