import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, Bell, CheckCheck, Gem, Info, Shield, ShieldAlert } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../lib/voidService';
import { NotificationRecord } from '../types/void';

function CategoryIcon({ category }: { category: NotificationRecord['category'] }) {
  switch (category) {
    case 'security':
      return <Shield className="w-4 h-4 text-sky-400 shrink-0" />;
    case 'badge':
      return <Award className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'premium':
      return <Gem className="w-4 h-4 text-[#9B87F5] shrink-0" />;
    case 'moderation':
      return <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />;
    default:
      return <Info className="w-4 h-4 text-[#9B87F5] shrink-0" />;
  }
}

export function NotificationBell() {
  const { firebaseUser } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const load = () => {
    if (!firebaseUser) return;
    listUserNotifications(firebaseUser.uid)
      .then(setItems)
      .catch(() => undefined);
  };

  useEffect(() => {
    load();
  }, [firebaseUser]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      window.addEventListener('mousedown', onOutside);
    }
    return () => window.removeEventListener('mousedown', onOutside);
  }, [open]);

  if (!firebaseUser) return null;

  const unreadCount = items.filter((i) => !i.read).length;

  const handleOpenItem = async (item: NotificationRecord) => {
    if (!item.read) {
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, read: true } : x)));
      await markNotificationRead(item.id).catch(() => undefined);
    }
    setOpen(false);
    if (item.actionUrl && item.actionUrl.startsWith('/')) {
      navigate(item.actionUrl);
    }
  };

  const handleMarkAll = async () => {
    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    await markAllNotificationsRead(firebaseUser.uid).catch(() => undefined);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) load();
        }}
        aria-label="Open notifications"
        className="relative p-2 rounded-xl bg-[#141419] border border-[#26262E] hover:border-[#9B87F5]/60 text-[#91919E] hover:text-[#F5F5F7] transition-colors cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#9B87F5] text-[#08080B] text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-[#141419] border border-[#26262E] shadow-2xl overflow-hidden z-50"
          >
            <div className="px-4 py-3 border-b border-[#26262E] bg-[#101014] flex items-center justify-between">
              <span className="text-xs font-semibold text-[#F5F5F7]">
                Notifications {unreadCount > 0 ? `(${unreadCount} unread)` : ''}
              </span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  className="text-[11px] text-[#9B87F5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[#26262E]">
              {items.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#91919E]">
                  No notifications yet. Security alerts, badge awards, and account updates appear here.
                </div>
              ) : (
                items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenItem(item)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-[#1B1B22] transition-colors cursor-pointer ${
                      item.read ? 'opacity-70' : 'bg-[#9B87F5]/5'
                    }`}
                  >
                    <div className="mt-0.5">
                      <CategoryIcon category={item.category} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#F5F5F7] truncate">{item.title}</p>
                        {!item.read && <span className="w-1.5 h-1.5 rounded-full bg-[#9B87F5] shrink-0" />}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#91919E] leading-relaxed">{item.body}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
