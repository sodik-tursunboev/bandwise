'use client';

import dynamic from 'next/dynamic';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpenText, Film, Headphones, LayoutDashboard, MessageCircle, Mic, PenLine } from '@/components/ui/icons';
import ChatTab from '@/components/ChatTab';
import SpeakingTab from '@/components/SpeakingTab';
import VocabularyTab from '@/components/VocabularyTab';
import ReadingTab from '@/components/ReadingTab';
import ListeningTab from '@/components/ListeningTab';
import WritingTab from '@/components/WritingTab';
import SmileCameraGate from '@/components/SmileCameraGate';
import AboutModal from '@/components/AboutModal';
import EveningCheckInModal from '@/components/EveningCheckInModal';
import AppShell from '@/components/AppShell';

// Browser only: the tip, weekdays and lesson of the day come from today's date,
// and a page prepared at build time would carry the date of the build.
const DashboardTab = dynamic(() => import('@/components/DashboardTab'), { ssr: false, loading: () => <div className="min-h-screen" /> });

const TABS = [
  { id: 'dashboard', title: 'Home', sub: '', icon: LayoutDashboard },
  { id: 'chat', title: 'Chat with Sara', sub: 'Write or talk in English', icon: MessageCircle },
  { id: 'speaking', title: 'Speaking', sub: 'Parts 1, 2 and 3, scored', icon: Mic },
  { id: 'reading', title: 'Reading', sub: 'A passage and questions', icon: BookOpenText },
  { id: 'listening', title: 'Listening', sub: 'Hear it once, then answer', icon: Headphones },
  { id: 'writing', title: 'Writing', sub: 'Your essay with a band score', icon: PenLine },
  { id: 'vault', title: 'Vocabulary', sub: 'Words, clips and dictionary', icon: Film },
];

const T = { back: 'Back', settings: 'Settings', logout: 'Log out', lesson: 'Lesson', about: 'About this app' };

export default function Home() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [chatSeed, setChatSeed] = useState(null); // topic text passed from Vocabulary tab
  const [showAbout, setShowAbout] = useState(false);
  const [username, setUsername] = useState('Emma');
  const [greetingDone, setGreetingDone] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const stored = localStorage.getItem('bandwise_username');
    if (stored) setUsername(stored);
  }, []);

  // On phones, switching tabs while scrolled down leaves you mid-page on the
  // new tab, which is disorienting — always start at the top instead.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [activeTab]);

  const discussWithAI = (topicText) => {
    setChatSeed({ text: topicText, ts: Date.now() });
    setActiveTab('chat');
  };

  // Sends her words to the AI exactly as written (used by the evening check-in,
  // where "Let's talk about this: ..." would sound odd).
  const sendToChat = (message) => {
    setChatSeed({ text: message, raw: true, ts: Date.now() });
    setActiveTab('chat');
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  return (
    <>
      <SmileCameraGate onDismiss={() => setGreetingDone(true)} />
      <EveningCheckInModal enabled={greetingDone} onSend={sendToChat} />
      <AboutModal show={showAbout} onClose={() => setShowAbout(false)} />
      <AppShell
        brand="Bandwise"
        tabs={TABS}
        active={activeTab}
        home="dashboard"
        onOpen={setActiveTab}
        onLogout={logout}
        onAbout={() => setShowAbout(true)}
        level={null}
        t={T}
      >
        {activeTab === 'dashboard' && <DashboardTab name={username} tabs={TABS} onOpen={setActiveTab} />}
        {activeTab === 'chat' && <ChatTab seed={chatSeed} />}
        {activeTab === 'speaking' && <SpeakingTab onChatBreak={discussWithAI} />}
        {activeTab === 'reading' && <ReadingTab onChatBreak={discussWithAI} />}
        {activeTab === 'listening' && <ListeningTab onChatBreak={discussWithAI} />}
        {activeTab === 'writing' && <WritingTab onChatBreak={discussWithAI} />}
        {activeTab === 'vault' && <VocabularyTab onDiscuss={discussWithAI} />}
      </AppShell>
    </>
  );
}
