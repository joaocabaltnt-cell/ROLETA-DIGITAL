
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import Wheel from './components/Wheel';
import { RouletteOption, RouletteConfig, SpinResult } from './types';
import { playWinSound } from './utils/audio';

const INITIAL_OPTIONS: RouletteOption[] = [
  { id: uuidv4(), label: 'Sub de Graça!', color: '#ef4444', weight: 1 },
  { id: uuidv4(), label: 'Escolhe o Jogo', color: '#3b82f6', weight: 1 },
  { id: uuidv4(), label: 'Ban 1 Minuto', color: '#10b981', weight: 1 },
  { id: uuidv4(), label: 'Vip Mensal', color: '#f59e0b', weight: 1 },
  { id: uuidv4(), label: 'Shoutout', color: '#8b5cf6', weight: 1 },
  { id: uuidv4(), label: 'Imita um Pokémon', color: '#ec4899', weight: 1 },
];

const INITIAL_CONFIG: RouletteConfig = {
  title: 'RECOMPENSAS DA LIVE',
  spinDuration: 5,
  spinSpeed: 5,
  enableSound: true,
  shortcutEnabled: true,
  shortcutKey: ' ',
  darkMode: true,
  streamerMode: false,
};

const App: React.FC = () => {
  const [options, setOptions] = useState<RouletteOption[]>(() => {
    try {
      const saved = localStorage.getItem('roulette_options');
      return saved ? JSON.parse(saved) : INITIAL_OPTIONS;
    } catch {
      return INITIAL_OPTIONS;
    }
  });

  const [config, setConfig] = useState<RouletteConfig>(() => {
    try {
      const saved = localStorage.getItem('roulette_config');
      return saved ? JSON.parse(saved) : INITIAL_CONFIG;
    } catch {
      return INITIAL_CONFIG;
    }
  });

  const [history, setHistory] = useState<SpinResult[]>(() => {
    try {
      const saved = localStorage.getItem('roulette_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<RouletteOption | null>(null);
  const [isSettingKey, setIsSettingKey] = useState(false);
  const [chromaKey, setChromaKey] = useState<'transparent' | 'green' | 'magenta'>('transparent');

  const requestRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const currentRotationRef = useRef(0);

  useEffect(() => {
    localStorage.setItem('roulette_options', JSON.stringify(options));
    localStorage.setItem('roulette_config', JSON.stringify(config));
    localStorage.setItem('roulette_history', JSON.stringify(history));
    
    if (config.darkMode && !config.streamerMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [options, config, history]);

  // Cleanup animation on unmount
  useEffect(() => {
    return () => {
        if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  const spin = useCallback(() => {
    if (isSpinning || options.length < 2) return;

    setIsSpinning(true);
    setWinner(null);
    startTimeRef.current = performance.now();

    const totalWeight = options.reduce((sum, opt) => sum + opt.weight, 0);
    const randomValue = Math.random() * totalWeight;
    
    let cumulativeWeight = 0;
    let winnerIdx = 0;
    for (let i = 0; i < options.length; i++) {
      cumulativeWeight += options[i].weight;
      if (randomValue <= cumulativeWeight) {
        winnerIdx = i;
        break;
      }
    }

    const winnerOption = options[winnerIdx];
    
    let winnerStartWeight = 0;
    for (let i = 0; i < winnerIdx; i++) {
        winnerStartWeight += options[i].weight;
    }
    const winnerEndWeight = winnerStartWeight + winnerOption.weight;
    const sliceMidDeg = ((winnerStartWeight + winnerEndWeight) / 2 / totalWeight) * 360;

    const baseRotation = 360 * config.spinSpeed * config.spinDuration;
    // Target 270 (top pointer) minus mid of slice
    const extraRotation = (270 - sliceMidDeg + 360) % 360;
    const totalRotationGoal = currentRotationRef.current + baseRotation + extraRotation;

    const animate = (time: number) => {
      if (!startTimeRef.current) return;
      const elapsed = (time - startTimeRef.current) / 1000;
      const progress = Math.min(elapsed / config.spinDuration, 1);
      
      const easeOut = (t: number) => 1 - Math.pow(1 - t, 3.5);
      const current = currentRotationRef.current + (totalRotationGoal - currentRotationRef.current) * easeOut(progress);
      
      setRotation(current);

      if (progress < 1) {
        requestRef.current = requestAnimationFrame(animate);
      } else {
        currentRotationRef.current = current;
        setIsSpinning(false);
        setWinner(winnerOption);
        setHistory(prev => [{ id: uuidv4(), optionLabel: winnerOption.label, timestamp: Date.now() }, ...prev].slice(0, 15));
        if (config.enableSound) playWinSound();
      }
    };

    requestRef.current = requestAnimationFrame(animate);
  }, [isSpinning, options, config]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 's') {
        setConfig(prev => ({ ...prev, streamerMode: !prev.streamerMode }));
        return;
      }

      if (isSettingKey) {
        e.preventDefault();
        setConfig(prev => ({ ...prev, shortcutKey: e.key }));
        setIsSettingKey(false);
        return;
      }

      if (config.shortcutEnabled && e.key === config.shortcutKey && !isSpinning) {
        if (e.key === ' ') e.preventDefault();
        spin();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [config, isSpinning, isSettingKey, spin]);

  const addOption = () => {
    const colors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f43f5e'];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];
    setOptions([...options, { id: uuidv4(), label: `Opção ${options.length + 1}`, color: randomColor, weight: 1 }]);
  };

  const removeOption = (id: string) => {
    setOptions(options.filter(opt => opt.id !== id));
  };

  const updateOption = (id: string, updates: Partial<RouletteOption>) => {
    setOptions(options.map(opt => opt.id === id ? { ...opt, ...updates } : opt));
  };

  const getBackgroundClass = () => {
    if (!config.streamerMode) return config.darkMode ? 'bg-slate-900' : 'bg-slate-50';
    if (chromaKey === 'green') return 'bg-chroma-green';
    if (chromaKey === 'magenta') return 'bg-chroma-magenta';
    return 'bg-transparent';
  };

  return (
    <div className={`min-h-screen flex flex-col md:flex-row transition-colors duration-300 ${getBackgroundClass()}`}>
      
      {!config.streamerMode && (
        <div className="w-full md:w-96 p-6 bg-white dark:bg-slate-800 shadow-2xl z-40 overflow-y-auto custom-scrollbar md:h-screen">
          <div className="flex items-center justify-between mb-8">
              <h1 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                  <i className="fas fa-dharmachakra text-indigo-600 animate-spin-slow"></i> CONFIGURAÇÕES
              </h1>
              <button 
                  onClick={() => setConfig(prev => ({...prev, darkMode: !prev.darkMode}))}
                  className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
              >
                  {config.darkMode ? <i className="fas fa-sun"></i> : <i className="fas fa-moon"></i>}
              </button>
          </div>

          <div className="space-y-6">
            <section className="p-4 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-500/30">
                <h3 className="text-sm font-bold mb-1 flex items-center gap-2">
                    <i className="fas fa-video"></i> MODO STREAMER
                </h3>
                <p className="text-[10px] opacity-80 mb-3">Oculta menus para captura limpa no OBS.</p>
                <button 
                    onClick={() => setConfig(prev => ({...prev, streamerMode: true}))}
                    className="w-full py-2 bg-white text-indigo-600 font-black text-xs rounded-lg hover:bg-indigo-50 transition-colors"
                >
                    ATIVAR (ALT+S)
                </button>
            </section>

            <section>
              <label className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 block">Título</label>
              <input 
                type="text" 
                value={config.title} 
                onChange={(e) => setConfig({ ...config, title: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </section>

            <section className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 block">Duração</label>
                <input 
                  type="number" 
                  value={config.spinDuration} 
                  onChange={(e) => setConfig({ ...config, spinDuration: Number(e.target.value) })}
                  className="w-full px-4 py-3 rounded-xl border dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-2 block">Veloc.</label>
                <input 
                  type="number" 
                  value={config.spinSpeed} 
                  onChange={(e) => setConfig({ ...config, spinSpeed: Number(e.target.value) })}
                  className="w-full px-4 py-3 rounded-xl border dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </section>

            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-black text-slate-800 dark:text-white text-sm">ITENS ({options.length})</h3>
                <button 
                  onClick={addOption}
                  className="px-3 py-1 bg-indigo-600 text-white text-[10px] font-bold rounded-full hover:bg-indigo-700"
                >
                  + NOVO
                </button>
              </div>

              <div className="space-y-2 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                {options.map((opt) => (
                  <div key={opt.id} className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-100 dark:border-slate-700 group">
                    <div className="flex items-center gap-2 mb-2">
                      <input 
                        type="color" 
                        value={opt.color} 
                        onChange={(e) => updateOption(opt.id, { color: e.target.value })}
                        className="w-6 h-6 rounded cursor-pointer bg-transparent border-none"
                      />
                      <input 
                        type="text" 
                        value={opt.label} 
                        onChange={(e) => updateOption(opt.id, { label: e.target.value })}
                        className="flex-1 bg-transparent border-none text-xs font-bold dark:text-white outline-none"
                      />
                      <button onClick={() => removeOption(opt.id)} className="text-slate-300 hover:text-red-500 transition-colors">
                        <i className="fas fa-times"></i>
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                        <span className="text-[9px] font-black text-slate-400">PESO</span>
                        <input 
                            type="range" min="1" max="10" 
                            value={opt.weight} 
                            onChange={(e) => updateOption(opt.id, { weight: Number(e.target.value) })}
                            className="flex-1 h-1 bg-indigo-200 rounded-lg appearance-none accent-indigo-600"
                        />
                        <span className="text-xs font-mono dark:text-white">{opt.weight}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col items-center justify-center relative p-4">
        {!config.streamerMode && (
          <div className="absolute inset-0 pointer-events-none opacity-30">
              <div className="absolute top-0 left-0 w-96 h-96 bg-indigo-500 rounded-full blur-[150px] -translate-x-1/2 -translate-y-1/2"></div>
              <div className="absolute bottom-0 right-0 w-96 h-96 bg-pink-500 rounded-full blur-[150px] translate-x-1/2 translate-y-1/2"></div>
          </div>
        )}

        {config.streamerMode && (
          <div className="absolute top-4 right-4 z-50 flex gap-2 opacity-0 hover:opacity-100 transition-opacity">
             <div className="bg-white/10 backdrop-blur-md p-1 rounded-xl flex border border-white/20">
                <button onClick={() => setChromaKey('transparent')} className="w-8 h-8 m-1 border border-white/40 rounded-lg flex items-center justify-center text-white"><i className="fas fa-ghost"></i></button>
                <button onClick={() => setChromaKey('green')} className="w-8 h-8 m-1 bg-chroma-green rounded-lg"></button>
                <button onClick={() => setChromaKey('magenta')} className="w-8 h-8 m-1 bg-chroma-magenta rounded-lg"></button>
             </div>
             <button 
                onClick={() => setConfig(prev => ({...prev, streamerMode: false}))}
                className="bg-white text-black font-black px-4 rounded-xl hover:bg-slate-200"
             >
                SAIR
             </button>
          </div>
        )}

        <div className={`transition-all duration-700 flex flex-col items-center ${config.streamerMode ? 'scale-110' : 'scale-100'}`}>
            {config.title && (
                <h2 className={`font-black text-center mb-12 tracking-tighter drop-shadow-lg ${config.streamerMode ? 'text-4xl text-white' : 'text-5xl text-slate-800 dark:text-white'}`}>
                    {config.title}
                </h2>
            )}

            <Wheel 
                options={options} 
                rotation={rotation} 
                isSpinning={isSpinning} 
                size={config.streamerMode ? 420 : 450}
            />
            
            <div className="mt-12 text-center pointer-events-none">
              <span className="text-7xl md:text-9xl pokemon-font select-none inline-block">
                nordesta
              </span>
            </div>
        </div>

        {!config.streamerMode && (
          <div className="mt-16 flex flex-col items-center gap-4">
            <button 
                onClick={spin}
                disabled={isSpinning || options.length < 2}
                className={`
                    px-16 py-5 rounded-3xl text-2xl font-black text-white shadow-2xl transition-all active:scale-90
                    ${isSpinning || options.length < 2 
                        ? 'bg-slate-400 cursor-not-allowed' 
                        : 'bg-indigo-600 hover:bg-indigo-700 hover:-translate-y-1'
                    }
                `}
            >
                {isSpinning ? 'SORTEANDO...' : 'GIRAR AGORA!'}
            </button>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.3em]">Pressione Espaço para Girar</p>
          </div>
        )}

        {winner && !isSpinning && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-md animate-in fade-in duration-300">
                <div className="bg-white dark:bg-slate-800 p-12 rounded-[3rem] shadow-[0_0_50px_rgba(79,70,229,0.4)] text-center scale-up border-4 border-indigo-500 max-w-sm w-full mx-4">
                    <div className="w-24 h-24 bg-indigo-600 rounded-full flex items-center justify-center mx-auto mb-8 shadow-xl">
                        <i className="fas fa-gift text-5xl text-white"></i>
                    </div>
                    <p className="text-indigo-600 font-black uppercase tracking-widest text-xs mb-3">SORTEADO!</p>
                    <h3 className="text-4xl md:text-5xl font-black text-slate-800 dark:text-white mb-10 leading-tight">
                        {winner.label}
                    </h3>
                    <button 
                        onClick={() => setWinner(null)}
                        className="w-full bg-slate-900 dark:bg-white dark:text-slate-900 text-white font-black py-5 rounded-2xl hover:opacity-90 transition-all text-lg"
                    >
                        FECHAR
                    </button>
                </div>
            </div>
        )}
      </main>
    </div>
  );
};

export default App;
