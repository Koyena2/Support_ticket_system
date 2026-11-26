import React, { useEffect, useState } from 'react';
import api from './api';
import AuthPage from './components/AuthPage';
import Navbar from './components/Navbar';
import TicketModal from './components/TicketModal';
import TicketDetailModal from './components/TicketDetailModal';
import { Plus, Search, MessageSquare, Filter } from 'lucide-react';

const STATUS_STYLES = {
  OPEN: 'bg-sky-100 text-sky-700',
  IN_PROGRESS: 'bg-amber-100 text-amber-800',
  RESOLVED: 'bg-emerald-100 text-emerald-700',
  CLOSED: 'bg-slate-200 text-slate-700',
};

const PRIORITY_STYLES = {
  LOW: 'bg-slate-100 text-slate-600',
  MEDIUM: 'bg-indigo-50 text-indigo-700',
  HIGH: 'bg-orange-100 text-orange-700',
  URGENT: 'bg-rose-100 text-rose-700',
};

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState({ total: 0, open: 0, inProgress: 0, resolved: 0 });
  const [notifications, setNotifications] = useState([]);

  const [filters, setFilters] = useState({ status: 'ALL', priority: 'ALL', search: '' });
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTicket, setEditingTicket] = useState(null);
  const [selectedTicketId, setSelectedTicketId] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setAuthChecked(true);
      return;
    }
    api
      .get('/auth/me')
      .then(({ data }) => setUser(data.user))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setAuthChecked(true));
  }, []);

  const loadDashboardData = async () => {
    if (!user) return;
    const [ticketsRes, statsRes, notifRes] = await Promise.all([
      api.get('/tickets', { params: filters }),
      api.get('/tickets/stats'),
      api.get('/notifications'),
    ]);
    setTickets(ticketsRes.data.tickets);
    setStats(statsRes.data.stats);
    setNotifications(notifRes.data.notifications);
  };

  useEffect(() => {
    loadDashboardData();
  }, [user, filters]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  if (!authChecked) return null;
  if (!user) return <AuthPage onAuthSuccess={setUser} />;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar
        user={user}
        notifications={notifications}
        onRefreshNotifications={loadDashboardData}
        onLogout={handleLogout}
      />

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {user.role === 'ADMIN' ? 'Support Queue Overview' : 'My Support Tickets'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {user.role === 'ADMIN'
                ? 'Manage, prioritize, and resolve customer issues across all accounts.'
                : 'Track your active requests and communicate with the support team.'}
            </p>
          </div>

          {user.role === 'USER' && (
            <button
              onClick={() => {
                setEditingTicket(null);
                setShowCreateModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-4 h-4" />
              New Ticket
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Total Tickets', value: stats.total, accent: 'text-slate-900' },
            { label: 'Open', value: stats.open, accent: 'text-sky-600' },
            { label: 'In Progress', value: stats.inProgress, accent: 'text-amber-600' },
            { label: 'Resolved', value: stats.resolved, accent: 'text-emerald-600' },
          ].map((card) => (
            <div
              key={card.label}
              className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-2xs"
            >
              <p className="text-xs text-slate-500">{card.label}</p>
              <p className={`text-2xl font-bold mt-1 ${card.accent}`}>{card.value}</p>
            </div>
          ))}
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 mb-6 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              placeholder="Search tickets by title or description..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              className="w-full pl-9 pr-3.5 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400 hidden sm:block" />
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>

            <select
              value={filters.priority}
              onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
            >
              <option value="ALL">All Priorities</option>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
          {tickets.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-600">No support tickets found</p>
              <p className="text-xs text-slate-400 mt-1">
                Try adjusting your filters or create a new ticket.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
                    <th className="py-3 px-4">Ticket</th>
                    {user.role === 'ADMIN' && <th className="py-3 px-4">Requester</th>}
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Replies</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {tickets.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedTicketId(t.id)}
                      className="hover:bg-indigo-50/40 cursor-pointer transition"
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-800">{t.title}</p>
                        <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                          {t.description}
                        </p>
                      </td>
                      {user.role === 'ADMIN' && (
                        <td className="py-3.5 px-4 text-slate-600">{t.user?.name}</td>
                      )}
                      <td className="py-3.5 px-4 text-slate-600">{t.category}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            PRIORITY_STYLES[t.priority]
                          }`}
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            STATUS_STYLES[t.status]
                          }`}
                        >
                          {t.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" />
                          {t._count?.comments || 0}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {showCreateModal && (
        <TicketModal
          initialData={editingTicket}
          onClose={() => {
            setShowCreateModal(false);
            setEditingTicket(null);
          }}
          onSaved={loadDashboardData}
        />
      )}

      {selectedTicketId && (
        <TicketDetailModal
          ticketId={selectedTicketId}
          user={user}
          onClose={() => setSelectedTicketId(null)}
          onUpdated={loadDashboardData}
          onEditClick={(ticket) => {
            setEditingTicket(ticket);
            setShowCreateModal(true);
          }}
        />
      )}
    </div>
  );
}