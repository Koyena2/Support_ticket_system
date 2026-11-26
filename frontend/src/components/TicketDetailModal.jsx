import React, { useEffect, useState } from 'react';
import { X, Send, Activity, MessageSquare, Trash2, Edit3 } from 'lucide-react';
import api from '../api';

export default function TicketDetailModal({ ticketId, user, onClose, onUpdated, onEditClick }) {
  const [ticket, setTicket] = useState(null);
  const [comment, setComment] = useState('');
  const [activeTab, setActiveTab] = useState('comments');
  const [submitting, setSubmitting] = useState(false);

  const fetchDetails = async () => {
    const { data } = await api.get(`/tickets/${ticketId}`);
    setTicket(data.ticket);
  };

  useEffect(() => {
    fetchDetails();
  }, [ticketId]);

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmitting(true);
    try {
      await api.post(`/tickets/${ticketId}/comments`, { content: comment });
      setComment('');
      await fetchDetails();
      onUpdated();
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminChange = async (field, value) => {
    await api.patch(`/tickets/${ticketId}`, { [field]: value });
    await fetchDetails();
    onUpdated();
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this ticket?')) return;
    await api.delete(`/tickets/${ticketId}`);
    onUpdated();
    onClose();
  };

  if (!ticket) return null;

  const canUserEditOrDelete =
    user.role === 'ADMIN' || (ticket.userId === user.id && ticket.status === 'OPEN');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono text-slate-400">#{ticket.id.slice(0, 8)}</span>
              <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-indigo-50 text-indigo-700">
                {ticket.category}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">{ticket.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Submitted by <span className="font-medium text-slate-700">{ticket.user.name}</span> on{' '}
              {new Date(ticket.createdAt).toLocaleString()}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {user.role === 'USER' && ticket.status === 'OPEN' && (
              <button
                onClick={() => {
                  onClose();
                  onEditClick(ticket);
                }}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70"
                title="Edit Ticket"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            )}
            {canUserEditOrDelete && (
              <button
                onClick={handleDelete}
                className="p-2 rounded-lg text-rose-500 hover:bg-rose-50"
                title="Delete Ticket"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-slate-700">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {user.role === 'ADMIN' && (
          <div className="px-6 py-3 bg-emerald-50/60 border-b border-emerald-100 flex flex-wrap items-center gap-4">
            <span className="text-xs font-semibold text-emerald-800">Admin Controls:</span>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-600">Status:</label>
              <select
                value={ticket.status}
                onChange={(e) => handleAdminChange('status', e.target.value)}
                className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-300 bg-white"
              >
                <option value="OPEN">OPEN</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-600">Priority:</label>
              <select
                value={ticket.priority}
                onChange={(e) => handleAdminChange('priority', e.target.value)}
                className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-300 bg-white"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
          </div>
        )}

        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-700 whitespace-pre-wrap">
            {ticket.description}
          </div>

          <div>
            <div className="flex gap-4 border-b border-slate-200 mb-4">
              <button
                onClick={() => setActiveTab('comments')}
                className={`flex items-center gap-1.5 pb-2.5 text-xs font-semibold border-b-2 transition ${
                  activeTab === 'comments'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Discussion ({ticket.comments.length})
              </button>
              <button
                onClick={() => setActiveTab('activity')}
                className={`flex items-center gap-1.5 pb-2.5 text-xs font-semibold border-b-2 transition ${
                  activeTab === 'activity'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                Event Audit Log ({ticket.activityLogs.length})
              </button>
            </div>

            {activeTab === 'comments' ? (
              <div className="space-y-3">
                {ticket.comments.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No comments yet.</p>
                ) : (
                  ticket.comments.map((c) => (
                    <div
                      key={c.id}
                      className={`p-3.5 rounded-xl border text-xs ${
                        c.user.role === 'ADMIN'
                          ? 'bg-indigo-50/50 border-indigo-100'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-slate-800">
                          {c.user.name}{' '}
                          {c.user.role === 'ADMIN' && (
                            <span className="ml-1 px-1.5 py-0.2 rounded bg-indigo-600 text-white text-[10px]">
                              Support
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(c.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">{c.content}</p>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {ticket.activityLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between p-3 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
                  >
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-mono text-[10px] mr-2">
                        {log.action}
                      </span>
                      <span className="text-slate-700">{log.details}</span>
                      <p className="text-[11px] text-slate-400 mt-1">By {log.actor.name}</p>
                    </div>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <form
          onSubmit={handleAddComment}
          className="p-4 bg-slate-50 border-t border-slate-200 flex gap-2"
        >
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Write a reply or update..."
            className="flex-1 px-3.5 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            Reply
          </button>
        </form>
      </div>
    </div>
  );
}