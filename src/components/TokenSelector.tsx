import { ChevronDown, Check } from 'lucide-react';
import { TOKENS } from '../utils/arcConfig';
import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface TokenSelectorProps {
  selectedToken: string;
  onSelect: (token: string) => void;
  otherToken: string;
}

export const TokenSelector = ({ selectedToken, onSelect, otherToken }: TokenSelectorProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const token = (TOKENS as any)[selectedToken];

  const availableTokens = Object.keys(TOKENS);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 bg-white hover:bg-gray-50 px-4 py-2 rounded-2xl transition-all border border-gray-100 shadow-sm min-w-[120px] group active:scale-95"
      >
        <div className={`w-2 h-2 rounded-full ${selectedToken === 'EURC' ? 'bg-indigo-600' : 'bg-blue-500'}`} />
        <span className="font-bold text-gray-900 text-sm flex-1 text-left uppercase tracking-tight">{token.symbol}</span>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-50" onClick={() => setIsOpen(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -10 }}
              className="absolute top-full mt-3 right-0 w-52 bg-white border border-gray-100 rounded-3xl p-2 shadow-2xl z-[60] overflow-hidden"
            >
              <div className="px-3 py-2 text-[10px] font-bold text-gray-400 uppercase tracking-widest">Select Asset</div>
              {availableTokens.map((key) => {
                const isSelected = selectedToken === key;
                return (
                  <button
                    key={key}
                    onClick={() => {
                      onSelect(key);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all ${
                      isSelected ? 'bg-violet-50 text-violet-600' : 'hover:bg-gray-50 text-gray-700'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-2.5 h-2.5 rounded-full ${key === 'EURC' ? 'bg-indigo-600' : 'bg-blue-500'}`} />
                      <span className="font-bold uppercase">{key}</span>
                    </div>
                    {isSelected && <Check className="w-4 h-4" />}
                  </button>
                )
              })}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
