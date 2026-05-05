"use client";

import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface Notification {
  id: string;
  title: string;
  message: string;
  read: boolean;
}

export function NotificationsBell() {
  const [items, setItems] = useState<Notification[]>([]);
  const unread = items.filter((item) => !item.read).length;

  useEffect(() => {
    api<Notification[]>("/notifications").then(setItems).catch(() => setItems([]));
  }, []);

  return (
    <div className="relative">
      <button className="rounded-md border border-slate-200 bg-white p-2" title="Notifications">
        <Bell size={18} />
      </button>
      {unread > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-coral px-1.5 text-xs font-semibold text-white">{unread}</span>}
    </div>
  );
}
