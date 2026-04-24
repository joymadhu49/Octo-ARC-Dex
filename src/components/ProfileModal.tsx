import { X, Copy, ExternalLink, History as HistoryIcon, User as UserIcon, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useWallet } from '../hooks/useWallet';
import { useState, useEffect } from 'react';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProfileModal = ({ isOpen, onClose }: ProfileModalProps) => {
  const { address, shortenAddress } = useWallet();
  const [username, setUsername] = useState(localStorage.getItem('dex_username') || '');
  const [history, setHistory] = useState<any[]>([]);
  const [savedMsg, setSavedMsg] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const h = JSON.parse(localStorage.getItem('tx_history') || '[]');
      setHistory(h);
    }
  }, [isOpen]);

  const handleSaveUsername = () => {
    localStorage.setItem('dex_username', username);
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2000);
  };

  const copyAddress = () => {
    if (address) {
      navigator.clipboard.writeText(address);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2000);
    }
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
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-sm bg-white border border-gray-100 rounded-[40px] overflow-hidden z-[110] shadow-2xl"
          >
            <div className="p-6 relative">
              <button
                onClick={onClose}
                className="absolute top-6 right-6 p-2 bg-gray-50 rounded-full hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>

              <div className="flex flex-col items-center gap-4 py-6">
                <div className="w-20 h-20 bg-gray-900 rounded-full flex items-center justify-center p-1">
                  <div className="w-full h-full bg-white rounded-full flex items-center justify-center">
                    <UserIcon className="w-10 h-10 text-gray-900" />
                  </div>
                </div>

                <div className="text-center space-y-1">
                  <h3 className="text-gray-900 text-xl font-bold">{username || 'Anonymous User'}</h3>
                  <button
                    onClick={copyAddress}
                    className="flex items-center gap-2 bg-gray-50 px-3 py-1 rounded-full text-gray-500 hover:text-gray-900 transition-all group"
                  >
                    <span className="text-xs font-mono">{shortenAddress}</span>
                    {copiedMsg
                      ? <Check className="w-3 h-3 text-emerald-500" />
                      : <Copy className="w-3 h-3 group-hover:scale-110 transition-transform" />
                    }
                  </button>
                  {copiedMsg && (
                    <p className="text-[10px] text-emerald-500 font-bold">Copied!</p>
                  )}
                </div>
              </div>

              <div className="space-y-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Username</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Set username..."
                      className="flex-1 bg-gray-50 border border-gray-100 rounded-2xl px-4 py-3 text-gray-900 text-sm focus:border-violet-600 outline-none transition-all"
                    />
                    <button
                      onClick={handleSaveUsername}
                      className={`px-4 py-3 rounded-2xl text-white text-sm font-bold shadow-lg transition-all ${
                        savedMsg ? 'bg-emerald-500 shadow-emerald-200' : 'gradient-btn shadow-violet-200'
                      }`}
                    >
                      {savedMsg ? <Check className="w-4 h-4" /> : 'Save'}
                    </button>
                  </div>
                  {savedMsg && (
                    <p className="text-[10px] text-emerald-500 font-bold ml-1">Username saved!</p>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">
                    <span>Recent History</span>
                    <HistoryIcon className="w-3 h-3" />
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
                    {history.length > 0 ? history.map((tx, i) => (
                      <div key={i} className="bg-gray-50 rounded-2xl p-3 flex items-center justify-between group">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                            <RepeatIcon className="w-4 h-4 text-emerald-500" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-gray-900">
                              {tx.amount} {tx.from} → {tx.to}
                            </p>
                            <p className="text-[10px] text-gray-400">{new Date(tx.timestamp).toLocaleString()}</p>
                          </div>
                        </div>
                        {tx.hash && (
                          <a
                            href={`https://testnet.arcscan.app/tx/${tx.hash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 text-gray-300 hover:text-violet-600 opacity-0 group-hover:opacity-100 transition-all"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    )) : (
                      <div className="py-8 text-center bg-gray-50 rounded-3xl border border-dashed border-gray-100">
                        <p className="text-xs text-gray-400 font-medium">No transactions yet</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-8">
                <button
                  onClick={onClose}
                  className="w-full py-4 bg-gray-100 hover:bg-gray-200 text-gray-900 font-bold rounded-2xl transition-all active:scale-95"
                >
                  Close
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

const RepeatIcon = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>
);


interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

