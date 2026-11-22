import { useState, useEffect, createContext, useContext } from 'react';
import {
  LayoutDashboard, MessageCircle, BookOpen, StickyNote, FileText,
  FileQuestion, Layers, Brain, RotateCcw, CalendarDays, BarChart3,
  Settings, GraduationCap, Plus, Search, Bell, Sun, Moon, Menu, X,
} from 'lucide-react';
import Dashboard from '@/pages/Dashboard';
import Learn from '@/pages/Learn';
import Notes from '@/pages/Notes';
import AskTeacher from '@/pages/AskTeacher';
import ActiveRecall from '@/pages/ActiveRecall';
import Quizzes from '@/pages/Quizzes';
import Progress from '@/pages/Progress';
import StudyPlanner from '@/pages/StudyPlanner';
import Flashcards from '@/pages/Flashcards';
import Documents from '@/pages/Documents';
import AddTopicModal from '@/components/AddTopicModal';
import TopicSelector from '@/components/TopicSelector';
import type { Topic } from '@/lib/types';
import { fetchTopics } from '@/lib/db';

type PageId =
  | 'dashboard' | 'ask' | 'learn' | 'notes' | 'quiz'
  | 'flashcards' | 'recall' | 'progress' | 'planner' | 'documents' | 'settings';

const NAV_SECTIONS: { label: string; items: { id: PageId; label: string; icon: typeof LayoutDashboard }[] }[] = [
  {
    label: 'Main',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'ask', label: 'AI Personal Teacher', icon: MessageCircle },
    ],
  },
  {
    label: 'Study',
    items: [
      { id: 'learn', label: 'Study Materials', icon: BookOpen },
      { id: 'documents', label: 'My Documents', icon: FileText },
      { id: 'notes', label: 'AI Notes Generator', icon: StickyNote },
    ],
  },
  {
    label: 'Practice',
    items: [
      { id: 'quiz', label: 'Quiz & Tests', icon: FileQuestion },
      { id: 'flashcards', label: 'Smart Flashcards', icon: Layers },
      { id: 'recall', label: 'Active Recall', icon: Brain },
    ],
  },
  {
    label: 'Plan & Track',
    items: [
      { id: 'planner', label: 'Study Planner', icon: CalendarDays },
      { id: 'progress', label: 'Learning Progress', icon: BarChart3 },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

// Dark mode context
type ThemeCtx = { dark: boolean; toggle: () => void };
const ThemeContext = createContext<ThemeCtx>({ dark: false, toggle: () => {} });
export const useTheme = () => useContext(ThemeContext);

export default function App() {
  const [page, setPage] = useState<PageId>('dashboard');
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem('ai-teacher-theme');
    if (saved === 'dark') { setDark(true); document.documentElement.classList.add('dark'); }
  }, []);

  const toggleDark = () => {
    const next = !dark;
    setDark(next);
    if (next) { document.documentElement.classList.add('dark'); localStorage.setItem('ai-teacher-theme', 'dark'); }
    else { document.documentElement.classList.remove('dark'); localStorage.setItem('ai-teacher-theme', 'light'); }
  };

  const loadTopics = async () => {
    try {
      const t = await fetchTopics();
      setTopics(t);
    } catch (e) { console.error('Failed to load topics', e); }
  };

  useEffect(() => { loadTopics(); }, []);

  const selectedTopic = topics.find((t) => t.id === selectedTopicId) ?? null;

  const navigateToTopic = (pageId: PageId, topicId: string) => {
    setSelectedTopicId(topicId);
    setPage(pageId);
    setSidebarOpen(false);
  };

  const filteredTopics = searchQuery
    ? topics.filter((t) =>
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.subject.toLowerCase().includes(searchQuery.toLowerCase()))
    : topics;

  const renderPage = () => {
    switch (page) {
      case 'dashboard':
        return <Dashboard topics={topics} onNavigate={setPage} onSelectTopic={(id) => navigateToTopic('learn', id)} onRefresh={loadTopics} />;
      case 'ask':
        return <AskTeacher topics={topics} selectedTopic={selectedTopic} onSelectTopic={setSelectedTopicId} />;
      case 'learn':
        return <Learn topics={topics} selectedTopic={selectedTopic} onSelectTopic={setSelectedTopicId} onRefresh={loadTopics} />;
      case 'notes':
        return <Notes topics={topics} selectedTopic={selectedTopic} onSelectTopic={setSelectedTopicId} />;
      case 'quiz':
        return <Quizzes topics={topics} selectedTopic={selectedTopic} onSelectTopic={setSelectedTopicId} onRefresh={loadTopics} />;
      case 'flashcards':
        return <Flashcards topics={topics} selectedTopic={selectedTopic} onSelectTopic={setSelectedTopicId} onRefresh={loadTopics} />;
      case 'recall':
        return <ActiveRecall topics={topics} selectedTopic={selectedTopic} onSelectTopic={setSelectedTopicId} onRefresh={loadTopics} />;
      case 'progress':
        return <Progress topics={topics} onRefresh={loadTopics} />;
      case 'planner':
        return <StudyPlanner topics={topics} onRefresh={loadTopics} />;
      case 'documents':
        return <Documents topics={topics} selectedTopic={selectedTopic} onSelectTopic={setSelectedTopicId} />;
      case 'settings':
        return <SettingsPage dark={dark} toggleDark={toggleDark} />;
    }
  };

  const currentPageLabel = NAV_SECTIONS.flatMap((s) => s.items).find((i) => i.id === page)?.label ?? '';

  return (
    <ThemeContext.Provider value={{ dark, toggle: toggleDark }}>
      <div className="min-h-screen flex" style={{ background: 'rgb(var(--color-bg))' }}>
        {/* Sidebar */}
        <aside
          className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 flex flex-col
            transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
          style={{ background: 'rgb(var(--color-surface))', borderRight: '1px solid rgb(var(--color-border))' }}
        >
          {/* Logo */}
          <div className="h-16 flex items-center gap-2.5 px-5 border-b" style={{ borderColor: 'rgb(var(--color-border))' }}>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'rgb(var(--color-primary))' }}>
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-sm leading-tight" style={{ color: 'rgb(var(--color-text))' }}>AI Teacher</h1>
              <p className="text-[11px] leading-tight" style={{ color: 'rgb(var(--color-text-muted))' }}>Your Learning Companion</p>
            </div>
            <button onClick={() => setSidebarOpen(false)} className="ml-auto lg:hidden p-1 rounded-lg" style={{ color: 'rgb(var(--color-text-muted))' }}>
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Nav */}
          <nav className="flex-1 overflow-y-auto p-3 space-y-4">
            {NAV_SECTIONS.map((section) => (
              <div key={section.label}>
                <p className="text-[10px] font-bold uppercase tracking-wider px-3.5 mb-1.5" style={{ color: 'rgb(var(--color-text-muted))' }}>
                  {section.label}
                </p>
                <div className="space-y-0.5">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const active = page === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => { setPage(item.id); setSidebarOpen(false); }}
                        className={`nav-item ${active ? 'nav-item-active' : ''}`}
                      >
                        <Icon className="w-[18px] h-[18px] shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Add material button */}
          <div className="p-3 border-t" style={{ borderColor: 'rgb(var(--color-border))' }}>
            <button
              onClick={() => setShowAddModal(true)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-white font-medium text-sm transition-all active:scale-95"
              style={{ background: 'rgb(var(--color-primary))' }}
              onMouseEnter={(e) => e.currentTarget.style.background = 'rgb(var(--color-primary-dark))'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'rgb(var(--color-primary))'}
            >
              <Plus className="w-4 h-4" />
              Add Study Material
            </button>
          </div>
        </aside>

        {/* Mobile overlay */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        {/* Main content */}
        <main className="flex-1 min-w-0 flex flex-col h-screen">
          {/* Top navigation */}
          <header
            className="h-16 flex items-center gap-3 px-4 lg:px-6 sticky top-0 z-30 glass border-b"
            style={{ borderColor: 'rgb(var(--color-border))' }}
          >
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 -ml-2 rounded-lg" style={{ color: 'rgb(var(--color-text-muted))' }}>
              <Menu className="w-5 h-5" />
            </button>

            {/* Page title */}
            <h2 className="font-semibold text-sm hidden sm:block" style={{ color: 'rgb(var(--color-text))' }}>
              {currentPageLabel}
            </h2>

            {/* Search */}
            <div className="relative flex-1 max-w-md mx-auto">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'rgb(var(--color-text-muted))' }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search topics..."
                className="input-field pl-9 py-2 text-sm"
              />
              {searchQuery && filteredTopics.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 card p-2 max-h-64 overflow-y-auto z-50 animate-scale-in">
                  {filteredTopics.slice(0, 8).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => { navigateToTopic('learn', t.id); setSearchQuery(''); }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left transition-all hover:bg-[rgb(var(--color-surface-2))]"
                      style={{ color: 'rgb(var(--color-text))' }}
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: 'rgb(var(--color-primary))' }} />
                      <span className="truncate">{t.title}</span>
                      <span className="text-xs ml-auto" style={{ color: 'rgb(var(--color-text-muted))' }}>{t.subject}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right actions */}
            <div className="flex items-center gap-2">
              <button className="p-2 rounded-lg transition-all hover:bg-[rgb(var(--color-surface-2))]" style={{ color: 'rgb(var(--color-text-muted))' }} title="Notifications">
                <Bell className="w-5 h-5" />
              </button>
              <button onClick={toggleDark} className="p-2 rounded-lg transition-all hover:bg-[rgb(var(--color-surface-2))]" style={{ color: 'rgb(var(--color-text-muted))' }} title="Toggle theme">
                {dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-semibold text-xs" style={{ background: 'rgb(var(--color-primary))' }}>
                S
              </div>
            </div>
          </header>

          {/* Page content */}
          <div className="flex-1 overflow-y-auto">
            {renderPage()}
          </div>
        </main>

        {/* Add topic modal */}
        {showAddModal && (
          <AddTopicModal
            onClose={() => setShowAddModal(false)}
            onCreated={(topic) => {
              setTopics((prev) => [topic, ...prev]);
              setShowAddModal(false);
            }}
          />
        )}
      </div>
    </ThemeContext.Provider>
  );
}

function SettingsPage({ dark, toggleDark }: { dark: boolean; toggleDark: () => void }) {
  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto animate-fade-in space-y-6">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'rgb(var(--color-text))' }}>Settings</h1>
        <p className="text-sm mt-1" style={{ color: 'rgb(var(--color-text-muted))' }}>Customize your learning experience</p>
      </div>

      <div className="card p-6">
        <h2 className="font-semibold mb-4" style={{ color: 'rgb(var(--color-text))' }}>Appearance</h2>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium" style={{ color: 'rgb(var(--color-text))' }}>Dark Mode</p>
            <p className="text-xs mt-0.5" style={{ color: 'rgb(var(--color-text-muted))' }}>Switch between light and dark theme</p>
          </div>
          <button
            onClick={toggleDark}
            className="relative w-12 h-6 rounded-full transition-all"
            style={{ background: dark ? 'rgb(var(--color-primary))' : 'rgb(var(--color-border))' }}
          >
            <div
              className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all"
              style={{ left: dark ? '26px' : '2px' }}
            />
          </button>
        </div>
      </div>

      <div className="card p-6">
        <h2 className="font-semibold mb-4" style={{ color: 'rgb(var(--color-text))' }}>About</h2>
        <div className="space-y-2 text-sm" style={{ color: 'rgb(var(--color-text-muted))' }}>
          <p>AI Teacher — Your Personal Learning Companion</p>
          <p>Powered by AI for personalized explanations, quizzes, flashcards, and study planning.</p>
        </div>
      </div>
    </div>
  );
}
