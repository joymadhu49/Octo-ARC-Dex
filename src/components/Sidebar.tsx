import { Home, Repeat, Droplets, Briefcase, Trophy, MoreHorizontal, Twitter, Github, MessageSquare, ChevronDown, Globe } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useState } from 'react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

interface MoreItem {
  id: string;
  label: string;
  external?: boolean;
  url?: string;
  soon?: boolean;
}

export const Sidebar = ({ isOpen, onClose, activeTab, setActiveTab }: SidebarProps) => {
  const [moreOpen, setMoreOpen] = useState(false);

  const menuItems = [
    { id: 'Home', icon: Home, label: 'Home' },
    { id: 'Swap', icon: Repeat, label: 'Swap' },
    { id: 'Liquidity', icon: Droplets, label: 'Liquidity' },
    { id: 'Portfolio', icon: Briefcase, label: 'Portfolio' },
    { id: 'Explore', icon: Globe, label: 'Explore' },
    { id: 'Points', icon: Trophy, label: 'Points' },
  ];

  const moreItems: MoreItem[] = [
    { id: 'Analytics', label: 'Analytics' },
    { id: 'Bridge', label: 'Bridge' },
    { id: 'Docs', label: 'Docs', external: true, url: 'https://docs.arc.network/arc/concepts/welcome-to-arc' },
    { id: 'Contact', label: 'Contact Us' },
  ];

  const handleMoreClick = (item: any) => {
    if (item.external) {
      window.open(item.url, '_blank');
      onClose();
      return;
    }
    setActiveTab(item.id);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 lg:hidden"
          />
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 left-0 bottom-0 w-72 bg-white border-r border-gray-100 shadow-2xl z-[60] flex flex-col pt-20 px-6"
          >
            <div className="flex-1 overflow-y-auto space-y-2 py-4">
              {menuItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all ${
                    activeTab === item.id 
                      ? 'bg-violet-50 text-violet-600 font-bold' 
                      : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  <item.icon className="w-5 h-5" />
                  <span className="font-medium">{item.label}</span>
                </button>
              ))}

              <div className="pt-2">
                <button
                  onClick={() => setMoreOpen(!moreOpen)}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-50 transition-all"
                >
                  <div className="flex items-center gap-4">
                    <MoreHorizontal className="w-5 h-5" />
                    <span className="font-medium">More</span>
                  </div>
                  <ChevronDown className={`w-4 h-4 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
                </button>
                
                 <AnimatePresence>
                  {moreOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden bg-white border border-gray-100 rounded-xl mt-1 shadow-inner"
                    >
                      {moreItems.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => handleMoreClick(item)}
                          className="w-full text-left px-12 py-3 text-sm font-medium text-gray-500 hover:text-violet-600 hover:bg-violet-50 transition-all border-b border-gray-50 last:border-0 flex items-center justify-between"
                        >
                          <span>{item.label}</span>
                          {item.soon && <span className="text-[8px] bg-violet-100 text-violet-600 px-1.5 py-0.5 rounded-md uppercase font-black">Soon</span>}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="border-t border-gray-100 py-8 space-y-6">
              <div className="flex items-center gap-6 justify-center">
                <a href="#" className="text-gray-400 hover:text-violet-600 transition-colors">
                  <Twitter className="w-5 h-5" />
                </a>
                <a href="#" className="text-gray-400 hover:text-violet-600 transition-colors">
                  <Github className="w-5 h-5" />
                </a>
              </div>
              <div className="text-center">
                <span className="text-[10px] text-gray-300 uppercase tracking-widest font-bold">Arc Network Ecosystem</span>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
