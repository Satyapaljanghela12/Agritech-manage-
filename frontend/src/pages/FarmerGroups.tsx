import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { Group, GroupJoinRequest, GroupMember, GroupMessage, GroupMessageType } from '../types';
import {
  Users,
  Plus,
  Search,
  Send,
  ArrowLeft,
  LogOut,
  Trash2,
  Lightbulb,
  Target,
  MessageSquare,
  X,
  Info,
  UserPlus,
  Check,
  Clock,
} from 'lucide-react';

const POLL_MESSAGES_MS = 3000;
const POLL_GROUPS_MS = 15000;

const typeStyles: Record<GroupMessageType, { label: string; icon: typeof Lightbulb; badge: string }> = {
  message: { label: 'Message', icon: MessageSquare, badge: '' },
  idea: { label: 'Idea', icon: Lightbulb, badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  goal: { label: 'Goal', icon: Target, badge: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' },
};

const initials = (name = '?') =>
  name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';

const formatTime = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

const creatorId = (group: Group) =>
  typeof group.createdBy === 'string' ? group.createdBy : group.createdBy?._id;

export const FarmerGroups = () => {
  const { user } = useAuth();
  // Login returns `id`, profile reload returns `_id`
  const myId = (user as any)?.id || (user as any)?._id;

  const [tab, setTab] = useState<'mine' | 'discover'>('mine');
  const [myGroups, setMyGroups] = useState<Group[]>([]);
  const [discover, setDiscover] = useState<Group[]>([]);
  const [search, setSearch] = useState('');
  const [loadingGroups, setLoadingGroups] = useState(true);

  const [activeGroup, setActiveGroup] = useState<Group | null>(null);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [showRequests, setShowRequests] = useState(false);
  const [joinRequests, setJoinRequests] = useState<GroupJoinRequest[]>([]);
  const [busyRequest, setBusyRequest] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const [draft, setDraft] = useState('');
  const [draftType, setDraftType] = useState<GroupMessageType>('message');
  const [sending, setSending] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const [error, setError] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastTimestampRef = useRef<string | undefined>(undefined);

  const loadMyGroups = useCallback(async () => {
    try {
      const data = await api.getMyGroups();
      setMyGroups(data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingGroups(false);
    }
  }, []);

  const loadDiscover = useCallback(async (term: string) => {
    try {
      const data = await api.discoverGroups(term);
      setDiscover(data || []);
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadMyGroups();
    const timer = setInterval(loadMyGroups, POLL_GROUPS_MS);
    return () => clearInterval(timer);
  }, [loadMyGroups]);

  // Keep the open group's request badge in sync with the periodic group list refresh
  useEffect(() => {
    if (!activeGroup) return;
    const fresh = myGroups.find((g) => g._id === activeGroup._id);
    if (fresh && fresh.pendingRequestCount !== activeGroup.pendingRequestCount) {
      setActiveGroup((prev) => (prev ? { ...prev, pendingRequestCount: fresh.pendingRequestCount } : prev));
    }
  }, [myGroups]);

  useEffect(() => {
    if (tab !== 'discover') return;
    const timer = setTimeout(() => loadDiscover(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [tab, search, loadDiscover]);

  const openGroup = async (group: Group) => {
    setError('');
    setShowMembers(false);
    setShowRequests(false);
    setJoinRequests([]);
    setActiveGroup(group);
    setMessages([]);
    lastTimestampRef.current = undefined;
    setLoadingMessages(true);
    try {
      const [details, msgs] = await Promise.all([
        api.getGroup(group._id),
        api.getGroupMessages(group._id),
      ]);
      setActiveGroup(details);
      setMessages(msgs);
      lastTimestampRef.current = msgs.length ? msgs[msgs.length - 1].createdAt : undefined;
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoadingMessages(false);
    }
  };

  // Poll for new messages in the open group
  useEffect(() => {
    if (!activeGroup || loadingMessages) return;
    const groupId = activeGroup._id;

    const poll = async () => {
      try {
        const newer: GroupMessage[] = await api.getGroupMessages(groupId, lastTimestampRef.current);
        if (newer.length) {
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m._id));
            return [...prev, ...newer.filter((m) => !seen.has(m._id))];
          });
          lastTimestampRef.current = newer[newer.length - 1].createdAt;
        }
      } catch {
        // Transient network errors are retried on the next tick
      }
    };

    const timer = setInterval(poll, POLL_MESSAGES_MS);
    return () => clearInterval(timer);
  }, [activeGroup?._id, loadingMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async () => {
    const content = draft.trim();
    if (!content || !activeGroup || sending) return;
    setSending(true);
    setError('');
    try {
      const msg: GroupMessage = await api.sendGroupMessage(activeGroup._id, content, draftType);
      setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
      lastTimestampRef.current = msg.createdAt;
      setDraft('');
      setDraftType('message');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!activeGroup || !confirm('Delete this message?')) return;
    try {
      await api.deleteGroupMessage(activeGroup._id, messageId);
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCreate = async () => {
    if (newName.trim().length < 3 || creating) return;
    setCreating(true);
    setError('');
    try {
      const group: Group = await api.createGroup({ name: newName.trim(), description: newDescription.trim() });
      setShowCreate(false);
      setNewName('');
      setNewDescription('');
      setTab('mine');
      await loadMyGroups();
      openGroup(group);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const setRequested = (groupId: string, hasRequested: boolean) =>
    setDiscover((prev) => prev.map((g) => (g._id === groupId ? { ...g, hasRequested } : g)));

  const handleRequestJoin = async (group: Group) => {
    setError('');
    try {
      await api.requestToJoinGroup(group._id);
      setRequested(group._id, true);
      setNotice(`Request sent to join "${group.name}". You'll get a notification when the creator responds.`);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCancelRequest = async (group: Group) => {
    setError('');
    try {
      await api.cancelJoinRequest(group._id);
      setRequested(group._id, false);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const loadJoinRequests = useCallback(async (groupId: string) => {
    try {
      const data: GroupJoinRequest[] = await api.getJoinRequests(groupId);
      setJoinRequests(data || []);
    } catch (err: any) {
      setError(err.message);
    }
  }, []);

  const toggleRequests = () => {
    if (!activeGroup) return;
    const next = !showRequests;
    setShowRequests(next);
    if (next) {
      setShowMembers(false);
      loadJoinRequests(activeGroup._id);
    }
  };

  const handleRequestDecision = async (userId: string, approve: boolean) => {
    if (!activeGroup || busyRequest) return;
    setBusyRequest(userId);
    setError('');
    try {
      if (approve) {
        await api.approveJoinRequest(activeGroup._id, userId);
      } else {
        await api.rejectJoinRequest(activeGroup._id, userId);
      }
      setJoinRequests((prev) => prev.filter((r) => r.user._id !== userId));
      // Refresh member list and request count
      const details = await api.getGroup(activeGroup._id);
      setActiveGroup(details);
      loadMyGroups();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyRequest(null);
    }
  };

  const handleLeave = async () => {
    if (!activeGroup || !confirm(`Leave "${activeGroup.name}"?`)) return;
    try {
      await api.leaveGroup(activeGroup._id);
      setActiveGroup(null);
      loadMyGroups();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteGroup = async () => {
    if (!activeGroup || !confirm(`Delete "${activeGroup.name}" and all its messages for everyone?`)) return;
    try {
      await api.deleteGroup(activeGroup._id);
      setActiveGroup(null);
      loadMyGroups();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const isCreator = !!activeGroup && creatorId(activeGroup) === myId;
  const members = (activeGroup?.members || []).filter((m): m is GroupMember => typeof m !== 'string');
  const listed = tab === 'mine' ? myGroups : discover;

  return (
    <div className="space-y-4">
      {notice && (
        <div className="flex items-center justify-between bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300 px-4 py-3 rounded-lg text-sm">
          <span>{notice}</span>
          <button onClick={() => setNotice('')}><X className="w-4 h-4" /></button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-3 rounded-lg text-sm">
          <span>{error}</span>
          <button onClick={() => setError('')}><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden flex h-[calc(100vh-11rem)] min-h-[500px]">
        {/* Group list */}
        <aside className={`${activeGroup ? 'hidden md:flex' : 'flex'} w-full md:w-80 flex-col border-r border-gray-200 dark:border-gray-700`}>
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 space-y-3">
            <button
              onClick={() => setShowCreate(true)}
              className="w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition"
            >
              <Plus className="w-5 h-5" />
              Create Group
            </button>
            <div className="flex gap-2">
              {(['mine', 'discover'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`flex-1 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                    tab === t
                      ? 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  {t === 'mine' ? 'My Groups' : 'Discover'}
                </button>
              ))}
            </div>
            {tab === 'discover' && (
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search groups..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto">
            {loadingGroups && tab === 'mine' ? (
              <div className="flex justify-center py-10">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600" />
              </div>
            ) : listed.length === 0 ? (
              <div className="text-center px-6 py-10">
                <Users className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {tab === 'mine'
                    ? 'You have not joined any groups yet. Create one or find one in Discover.'
                    : search.trim()
                    ? 'No groups match your search.'
                    : 'No other groups yet. Create one and invite farmers to find it here.'}
                </p>
              </div>
            ) : (
              listed.map((group) => (
                <div
                  key={group._id}
                  className={`px-4 py-3 border-b border-gray-100 dark:border-gray-700 flex items-center gap-3 ${
                    tab === 'mine' ? 'cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700' : ''
                  } ${activeGroup?._id === group._id ? 'bg-green-50 dark:bg-green-900/20' : ''}`}
                  onClick={() => tab === 'mine' && openGroup(group)}
                >
                  <div className="w-10 h-10 rounded-full bg-green-600 text-white flex items-center justify-center font-semibold flex-shrink-0">
                    {initials(group.name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-800 dark:text-gray-100 truncate">{group.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                      {group.memberCount} member{group.memberCount === 1 ? '' : 's'}
                      {group.description ? ` · ${group.description}` : ''}
                    </p>
                  </div>
                  {tab === 'mine' && !!group.pendingRequestCount && (
                    <span
                      className="text-xs bg-amber-500 text-white rounded-full px-2 py-0.5 flex-shrink-0"
                      title="Pending join requests"
                    >
                      {group.pendingRequestCount}
                    </span>
                  )}
                  {tab === 'discover' && (
                    group.hasRequested ? (
                      <button
                        onClick={() => handleCancelRequest(group)}
                        className="flex items-center gap-1 text-xs border border-amber-300 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-900/30 px-3 py-1.5 rounded-lg transition flex-shrink-0"
                        title="Click to cancel your request"
                      >
                        <Clock className="w-3 h-3" />
                        Requested
                      </button>
                    ) : (
                      <button
                        onClick={() => handleRequestJoin(group)}
                        className="flex items-center gap-1 text-xs bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg transition flex-shrink-0"
                      >
                        <UserPlus className="w-3 h-3" />
                        Request to Join
                      </button>
                    )
                  )}
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Chat area */}
        <section className={`${activeGroup ? 'flex' : 'hidden md:flex'} flex-1 flex-col min-w-0`}>
          {!activeGroup ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
              <Users className="w-14 h-14 text-gray-300 mb-4" />
              <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-200">Farmer Groups</h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm mt-1">
                Talk with other farmers, share ideas, and set goals together. Pick a group or create a new one.
              </p>
            </div>
          ) : (
            <>
              <header className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center gap-3">
                <button onClick={() => setActiveGroup(null)} className="md:hidden p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700">
                  <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                </button>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-800 dark:text-gray-100 truncate">{activeGroup.name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                    {activeGroup.memberCount} member{activeGroup.memberCount === 1 ? '' : 's'}
                    {activeGroup.description ? ` · ${activeGroup.description}` : ''}
                  </p>
                </div>
                {isCreator && (
                  <button
                    onClick={toggleRequests}
                    className="relative p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                    title="Join requests"
                  >
                    <UserPlus className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                    {!!activeGroup.pendingRequestCount && (
                      <span className="absolute -top-0.5 -right-0.5 bg-amber-500 text-white text-[10px] rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                        {activeGroup.pendingRequestCount}
                      </span>
                    )}
                  </button>
                )}
                <button
                  onClick={() => {
                    setShowMembers(!showMembers);
                    setShowRequests(false);
                  }}
                  className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                  title="Members"
                >
                  <Info className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                </button>
                {isCreator ? (
                  <button onClick={handleDeleteGroup} className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30" title="Delete group">
                    <Trash2 className="w-5 h-5 text-red-600" />
                  </button>
                ) : (
                  <button onClick={handleLeave} className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30" title="Leave group">
                    <LogOut className="w-5 h-5 text-red-600" />
                  </button>
                )}
              </header>

              <div className="flex flex-1 min-h-0 relative">
                <div className="flex-1 flex flex-col min-w-0">
                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50 dark:bg-gray-900/40">
                    {loadingMessages ? (
                      <div className="flex justify-center py-10">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600" />
                      </div>
                    ) : messages.length === 0 ? (
                      <p className="text-center text-sm text-gray-500 dark:text-gray-400 py-10">
                        No messages yet. Say hello or share an idea.
                      </p>
                    ) : (
                      messages.map((msg) => {
                        const mine = msg.sender?._id === myId;
                        const style = typeStyles[msg.type] || typeStyles.message;
                        const TypeIcon = style.icon;
                        return (
                          <div key={msg._id} className={`group flex gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
                            {!mine && (
                              <div className="w-8 h-8 rounded-full bg-emerald-500 text-white text-xs flex items-center justify-center font-semibold flex-shrink-0 mt-5">
                                {initials(msg.sender?.fullName)}
                              </div>
                            )}
                            <div className={`max-w-[75%] ${mine ? 'items-end' : 'items-start'} flex flex-col`}>
                              {!mine && (
                                <span className="text-xs text-gray-500 dark:text-gray-400 mb-1 ml-1">
                                  {msg.sender ? msg.sender.fullName || 'Farmer' : 'Former member'}
                                </span>
                              )}
                              <div
                                className={`rounded-2xl px-4 py-2 ${
                                  mine
                                    ? 'bg-green-600 text-white rounded-br-sm'
                                    : 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 border border-gray-200 dark:border-gray-700 rounded-bl-sm'
                                }`}
                              >
                                {msg.type !== 'message' && (
                                  <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full mb-1 ${style.badge}`}>
                                    <TypeIcon className="w-3 h-3" />
                                    {style.label}
                                  </span>
                                )}
                                <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                              </div>
                              <div className="flex items-center gap-2 mt-1 px-1">
                                <span className="text-[11px] text-gray-400">{formatTime(msg.createdAt)}</span>
                                {mine && (
                                  <button
                                    onClick={() => handleDeleteMessage(msg._id)}
                                    className="opacity-0 group-hover:opacity-100 transition"
                                    title="Delete message"
                                  >
                                    <Trash2 className="w-3 h-3 text-gray-400 hover:text-red-600" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  <div className="p-3 border-t border-gray-200 dark:border-gray-700 space-y-2">
                    <div className="flex gap-2">
                      {(Object.keys(typeStyles) as GroupMessageType[]).map((t) => {
                        const Icon = typeStyles[t].icon;
                        return (
                          <button
                            key={t}
                            onClick={() => setDraftType(t)}
                            className={`flex items-center gap-1 text-xs px-3 py-1 rounded-full border transition ${
                              draftType === t
                                ? 'bg-green-600 border-green-600 text-white'
                                : 'border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                            }`}
                          >
                            <Icon className="w-3 h-3" />
                            {typeStyles[t].label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex gap-2 items-end">
                      <textarea
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={handleKeyDown}
                        rows={1}
                        maxLength={2000}
                        placeholder={
                          draftType === 'idea' ? 'Share an idea...' : draftType === 'goal' ? 'Set a goal for the group...' : 'Type a message...'
                        }
                        className="flex-1 resize-none px-4 py-3 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent max-h-32"
                      />
                      <button
                        onClick={handleSend}
                        disabled={!draft.trim() || sending}
                        className="bg-green-600 hover:bg-green-700 text-white p-3 rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Send className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>

                {showRequests && isCreator && (
                  <aside className="w-72 border-l border-gray-200 dark:border-gray-700 overflow-y-auto absolute sm:static inset-y-0 right-0 bg-white dark:bg-gray-800 z-10">
                    <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                      <span className="font-semibold text-sm text-gray-800 dark:text-gray-100">Join Requests</span>
                      <button onClick={() => setShowRequests(false)}>
                        <X className="w-4 h-4 text-gray-500" />
                      </button>
                    </div>
                    {joinRequests.length === 0 ? (
                      <p className="text-sm text-gray-500 dark:text-gray-400 px-4 py-6 text-center">No pending requests.</p>
                    ) : (
                      joinRequests.map((r) => (
                        <div key={r.user._id} className="px-4 py-3 border-b border-gray-100 dark:border-gray-700">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-emerald-500 text-white text-xs flex items-center justify-center font-semibold flex-shrink-0">
                              {initials(r.user.fullName)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm text-gray-800 dark:text-gray-100 truncate">{r.user.fullName}</p>
                              <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                {[r.user.farmName, r.user.location].filter(Boolean).join(' · ') || formatTime(r.requestedAt)}
                              </p>
                            </div>
                          </div>
                          <div className="flex gap-2 mt-2">
                            <button
                              onClick={() => handleRequestDecision(r.user._id, true)}
                              disabled={busyRequest === r.user._id}
                              className="flex-1 flex items-center justify-center gap-1 text-xs bg-green-600 hover:bg-green-700 text-white py-1.5 rounded-lg disabled:opacity-50"
                            >
                              <Check className="w-3 h-3" />
                              Approve
                            </button>
                            <button
                              onClick={() => handleRequestDecision(r.user._id, false)}
                              disabled={busyRequest === r.user._id}
                              className="flex-1 flex items-center justify-center gap-1 text-xs border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 py-1.5 rounded-lg disabled:opacity-50"
                            >
                              <X className="w-3 h-3" />
                              Decline
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </aside>
                )}

                {showMembers && (
                  <aside className="w-64 border-l border-gray-200 dark:border-gray-700 overflow-y-auto hidden sm:block">
                    <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                      <span className="font-semibold text-sm text-gray-800 dark:text-gray-100">Members</span>
                      <button onClick={() => setShowMembers(false)}>
                        <X className="w-4 h-4 text-gray-500" />
                      </button>
                    </div>
                    {members.map((m) => (
                      <div key={m._id} className="px-4 py-2 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-emerald-500 text-white text-xs flex items-center justify-center font-semibold">
                          {initials(m.fullName)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm text-gray-800 dark:text-gray-100 truncate">
                            {m.fullName}
                            {m._id === creatorId(activeGroup) && <span className="text-xs text-green-600 ml-1">(creator)</span>}
                          </p>
                          {(m.farmName || m.location) && (
                            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                              {[m.farmName, m.location].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </aside>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100">Create a Group</h3>
              <button onClick={() => setShowCreate(false)}>
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Group name</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={60}
                placeholder="e.g. Punjab Wheat Growers"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
              <p className="text-xs text-gray-400 mt-1">3 to 60 characters</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description (optional)</label>
              <textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                maxLength={500}
                rows={3}
                placeholder="What is this group about?"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent resize-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={newName.trim().length < 3 || creating}
                className="px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {creating ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
