import { motion } from 'motion/react';
import Lottie from 'lottie-react';
import { ArrowRight, Zap, Shield, Globe } from 'lucide-react';

export const HomeHero = ({ onStartSwap }: { onStartSwap: () => void }) => {
  return (
    <div className="relative overflow-hidden min-h-[80vh] flex flex-col items-center justify-center py-12 px-6">
      {/* Background Decorative elements */}
      <div className="absolute top-1/4 -left-20 w-72 h-72 bg-violet-400/20 rounded-full blur-[100px]" />
      <div className="absolute bottom-1/4 -right-20 w-72 h-72 bg-blue-400/20 rounded-full blur-[100px]" />

      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-2 gap-12 items-center relative z-10">
        <motion.div 
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          className="space-y-8"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-violet-600/10 border border-violet-600/10 rounded-full text-violet-600 text-xs font-bold uppercase tracking-widest">
            <Zap className="w-3 h-3 fill-violet-600" />
            Live on Arc Testnet
          </div>

          <h1 className="text-5xl md:text-7xl font-bold text-gray-900 leading-[1.1]">
            Swap Tokens with <span className="text-violet-600">Pure Speed.</span>
          </h1>

          <p className="text-xl text-gray-500 max-w-lg leading-relaxed">
            Experience the next generation of decentralized exchange on Arc. 
            Native Circle integration, zero slippage liquidity, and professional trading tools.
          </p>

          <div className="flex flex-wrap gap-4 pt-4">
            <button 
              onClick={onStartSwap}
              className="gradient-btn px-8 py-4 rounded-2xl text-white font-bold text-lg shadow-xl shadow-violet-200 flex items-center gap-3 active:scale-95 transition-transform"
            >
              Start Swapping <ArrowRight className="w-5 h-5" />
            </button>
            <button 
              onClick={() => window.open('https://docs.arc.network/arc/concepts/welcome-to-arc', '_blank')}
              className="px-8 py-4 bg-white border border-gray-100 rounded-2xl text-gray-600 font-bold text-lg hover:bg-gray-50 transition-all shadow-sm active:scale-95"
            >
              Read Docs
            </button>
          </div>

          <div className="flex items-center gap-8 pt-8">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-gray-400" />
              <span className="text-sm font-bold text-gray-400">Audited</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-gray-400" />
              <span className="text-sm font-bold text-gray-400">Global</span>
            </div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.8, rotate: 5 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          className="relative flex justify-center"
        >
          {/* The Dancing Girl Animation Container */}
          <div className="w-full max-w-[450px] relative">
             <div className="absolute inset-0 bg-violet-600/5 rounded-full blur-3xl" />
             <Lottie 
                animationData={null}
                path="https://assets10.lottiefiles.com/packages/lf20_m6cu96ze.json"
                loop={true}
                className="w-full h-full relative z-10"
             />
          </div>
        </motion.div>
      </div>
    </div>
  );
};
