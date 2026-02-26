import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, 
  BookOpen, 
  Image as ImageIcon,
  Clapperboard, 
  Send, 
  Copy, 
  Check, 
  Loader2,
  RefreshCw,
  Link as LinkIcon,
  Lightbulb,
  History,
  Ghost,
  MapPin,
  Settings2,
  ChevronRight,
  Clock,
  Mic2,
  Download,
  FileText,
  Square
} from 'lucide-react';
import Markdown from 'react-markdown';
import { saveAs } from 'file-saver';
import { 
  generateContent, 
  generateIdeaFacts, 
  analyzeLink,
  generateImage,
  GenerationResult, 
  IdeaFact 
} from './services/geminiService';

type Tab = 'idea' | 'analyze' | 'link' | 'image-gen';

const STYLES = [
  'Realistic', 
  'Ghibli Anime', 
  'Claymotion', 
  'Cyberpunk', 
  'Oil Painting', 
  '3D Render', 
  'Sketch'
];

const DURATIONS = [6, 8, 10];

const CATEGORIES = [
  { id: 'Sejarah Indonesia', icon: History, label: 'Sejarah' },
  { id: 'Cerita Horor Kisah Nyata', icon: Ghost, label: 'Horor' },
  { id: 'Desa Unik Indonesia', icon: MapPin, label: 'Desa Unik' },
  { id: 'Kuliner Nusantara', icon: Sparkles, label: 'Kuliner' }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('analyze');
  const [topic, setTopic] = useState('');
  const [url, setUrl] = useState('');
  const [style, setStyle] = useState('Realistic');
  const [count, setCount] = useState(1);
  const [duration, setDuration] = useState(6);
  const [voiceType, setVoiceType] = useState('Male');
  
  const [loading, setLoading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisPoints, setAnalysisPoints] = useState<string[]>([]);
  const [result, setResult] = useState<GenerationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const [ideas, setIdeas] = useState<IdeaFact[]>([]);
  const [loadingIdeas, setLoadingIdeas] = useState(false);

  // Image Generation State
  const [imagePrompt, setImagePrompt] = useState('');
  const [imageCount, setImageCount] = useState(1);
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [selectedSegmentIndex, setSelectedSegmentIndex] = useState<number | ''>('');
  const [bulkPrompts, setBulkPrompts] = useState('');
  const [isGeneratingBulk, setIsGeneratingBulk] = useState(false);
  const [isStoppingBulk, setIsStoppingBulk] = useState(false);
  const shouldStopBulk = useRef(false);

  const handleAnalyzeLink = async () => {
    if (!url.trim()) return;
    setIsAnalyzing(true);
    setError(null);
    try {
      const points = await analyzeLink(url);
      setAnalysisPoints(points);
    } catch (err: any) {
      setError(err.message || "Gagal menganalisa link");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerate = async () => {
    if (activeTab === 'analyze' && !topic.trim()) return;
    if (activeTab === 'link' && !url.trim()) return;
    
    setLoading(true);
    setError(null);
    try {
      const data = await generateContent(
        topic, 
        style, 
        count, 
        duration,
        voiceType,
        activeTab === 'link' ? url : undefined
      );
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan yang tidak terduga');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchIdeas = async (category: string) => {
    setLoadingIdeas(true);
    try {
      const data = await generateIdeaFacts(category);
      setIdeas(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingIdeas(false);
    }
  };

  const handleGenerateImage = async () => {
    if (!imagePrompt.trim()) return;
    setIsGeneratingImage(true);
    setError(null);
    setGeneratedImages([]);
    try {
      const images: string[] = [];
      for (let i = 0; i < imageCount; i++) {
        const img = await generateImage(imagePrompt, aspectRatio);
        images.push(img);
      }
      setGeneratedImages(images);
    } catch (err: any) {
      setError(err.message || "Gagal menghasilkan gambar");
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleGenerateBulk = async () => {
    const prompts = bulkPrompts.split('\n').filter(p => p.trim() !== '');
    if (prompts.length === 0) return;
    
    // Lock settings for this bulk run
    const currentCount = imageCount;
    const currentRatio = aspectRatio;
    
    setIsGeneratingBulk(true);
    setIsStoppingBulk(false);
    shouldStopBulk.current = false;
    setError(null);
    try {
      for (let pIdx = 0; pIdx < prompts.length; pIdx++) {
        if (shouldStopBulk.current) break;
        const prompt = prompts[pIdx].trim();
        const promptNum = (pIdx + 1).toString().padStart(3, '0');
        
        for (let i = 0; i < currentCount; i++) {
          if (shouldStopBulk.current) break;
          const img = await generateImage(prompt, currentRatio);
          if (shouldStopBulk.current) break;
          
          const imgNum = i + 1;
          
          // Auto download
          const link = document.createElement('a');
          link.href = img;
          link.download = `${promptNum}(${imgNum}).png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          
          // Small delay to avoid browser blocking multiple downloads
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      }
    } catch (err: any) {
      setError(err.message || "Gagal menghasilkan gambar bulk");
    } finally {
      setIsGeneratingBulk(false);
      setIsStoppingBulk(false);
      shouldStopBulk.current = false;
    }
  };

  const handleGenerateAllFromScript = async () => {
    if (!result || result.segments.length === 0) return;
    
    // Lock settings for this bulk run
    const currentCount = imageCount;
    const currentRatio = aspectRatio;
    
    setIsGeneratingBulk(true);
    setIsStoppingBulk(false);
    shouldStopBulk.current = false;
    setError(null);
    try {
      for (let sIdx = 0; sIdx < result.segments.length; sIdx++) {
        if (shouldStopBulk.current) break;
        const segment = result.segments[sIdx];
        const promptNum = (sIdx + 1).toString().padStart(3, '0');
        
        for (let i = 0; i < currentCount; i++) {
          if (shouldStopBulk.current) break;
          const img = await generateImage(segment.imagePrompt, currentRatio);
          if (shouldStopBulk.current) break;

          const imgNum = i + 1;
          
          // Auto download
          const link = document.createElement('a');
          link.href = img;
          link.download = `${promptNum}(${imgNum}).png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      }
    } catch (err: any) {
      setError(err.message || "Gagal menghasilkan gambar dari script");
    } finally {
      setIsGeneratingBulk(false);
      setIsStoppingBulk(false);
      shouldStopBulk.current = false;
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const ResultCard = ({ 
    title, 
    contents, 
    icon: Icon, 
    id,
    isMarkdown = false 
  }: { 
    title: string; 
    contents: string[]; 
    icon: any; 
    id: string;
    isMarkdown?: boolean;
  }) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden flex flex-col h-full"
      id={`card-${id}`}
    >
      <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
        <div className="flex items-center gap-2">
          <Icon className="w-5 h-5 text-indigo-600" />
          <h3 className="font-semibold text-zinc-800">{title}</h3>
        </div>
      </div>
      <div className="p-6 flex-1 overflow-auto space-y-6">
        {contents.map((content, idx) => (
          <div key={idx} className="relative group">
            <div className="flex justify-between items-start mb-2">
              <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                Variasi {idx + 1}
              </span>
              <button
                onClick={() => copyToClipboard(content, `${id}-${idx}`)}
                className="p-1.5 hover:bg-zinc-100 rounded-md transition-colors text-zinc-400 hover:text-zinc-800"
                title="Salin ke clipboard"
              >
                {copied === `${id}-${idx}` ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            {isMarkdown ? (
              <div className="prose prose-zinc prose-sm max-w-none">
                <Markdown>{content}</Markdown>
              </div>
            ) : (
              <p className="text-zinc-600 leading-relaxed whitespace-pre-wrap text-sm italic">
                "{content}"
              </p>
            )}
            {idx < contents.length - 1 && <hr className="mt-6 border-zinc-100" />}
          </div>
        ))}
      </div>
    </motion.div>
  );

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-zinc-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
      {/* Header */}
      <header className="border-b border-zinc-200 bg-white/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-2 rounded-xl">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight">PromptCraft AI</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-xs font-medium text-zinc-400 uppercase tracking-widest hidden md:block">
              Asisten Kreatif Bahasa Indonesia
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Sidebar Controls */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm space-y-6">
              <div>
                <h3 className="text-sm font-bold text-zinc-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                  <Settings2 className="w-4 h-4" /> Pengaturan
                </h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-500 mb-2">Gaya Visual</label>
                    <select 
                      value={style}
                      onChange={(e) => setStyle(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm focus:ring-2 focus:ring-indigo-500/20 outline-none"
                    >
                      {STYLES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-500 mb-2">Durasi Narasi</label>
                    <div className="grid grid-cols-3 gap-2">
                      {DURATIONS.map(d => (
                        <button
                          key={d}
                          onClick={() => setDuration(d)}
                          className={`py-2 rounded-xl border text-xs font-bold transition-all ${duration === d ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-200' : 'bg-zinc-50 border-zinc-200 text-zinc-500 hover:border-indigo-200'}`}
                        >
                          {d}s
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-500 mb-2">Voice Over</label>
                    <div className="grid grid-cols-2 gap-2">
                      {['Male', 'Female'].map(v => (
                        <button
                          key={v}
                          onClick={() => setVoiceType(v)}
                          className={`py-2 rounded-xl border text-xs font-bold transition-all ${voiceType === v ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-200' : 'bg-zinc-50 border-zinc-200 text-zinc-500 hover:border-indigo-200'}`}
                        >
                          {v === 'Male' ? 'Laki-laki' : 'Perempuan'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-500 mb-2">Jumlah Prompt</label>
                    <div className="relative">
                      <input 
                        type="number" 
                        min="1" 
                        value={count}
                        onChange={(e) => setCount(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full p-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm focus:ring-2 focus:ring-indigo-500/20 outline-none pr-10"
                      />
                      <Settings2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-300" />
                    </div>
                  </div>
                </div>
              </div>

              <hr className="border-zinc-100" />

              <div className="flex flex-col gap-2">
                <button 
                  onClick={() => setActiveTab('analyze')}
                  className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'analyze' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-zinc-50 text-zinc-600'}`}
                >
                  <Lightbulb className="w-5 h-5" /> Analisa Ide Sendiri
                </button>
                <button 
                  onClick={() => setActiveTab('link')}
                  className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'link' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-zinc-50 text-zinc-600'}`}
                >
                  <LinkIcon className="w-5 h-5" /> Analisa Berdasarkan Link
                </button>
                <button 
                  onClick={() => setActiveTab('image-gen')}
                  className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'image-gen' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-zinc-50 text-zinc-600'}`}
                >
                  <ImageIcon className="w-5 h-5" /> Image Generator
                </button>
                <button 
                  onClick={() => setActiveTab('idea')}
                  className={`flex items-center gap-3 p-3 rounded-xl transition-all ${activeTab === 'idea' ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-zinc-50 text-zinc-600'}`}
                >
                  <Sparkles className="w-5 h-5" /> Generator Ide & Fakta
                </button>
              </div>
            </div>

            {activeTab === 'idea' && (
              <div className="bg-white p-6 rounded-2xl border border-zinc-200 shadow-sm">
                <h3 className="text-sm font-bold text-zinc-400 uppercase tracking-widest mb-4">Kategori Ide</h3>
                <div className="grid grid-cols-2 gap-3">
                  {CATEGORIES.map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => fetchIdeas(cat.id)}
                      className="flex flex-col items-center justify-center p-4 rounded-xl border border-zinc-100 hover:border-indigo-200 hover:bg-indigo-50/50 transition-all group"
                    >
                      <cat.icon className="w-6 h-6 mb-2 text-zinc-400 group-hover:text-indigo-600 transition-colors" />
                      <span className="text-xs font-medium text-zinc-600 group-hover:text-indigo-700">{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>

          {/* Main Content Area */}
          <div className="lg:col-span-8 space-y-8">
            <section className="bg-white p-8 rounded-3xl border border-zinc-200 shadow-sm">
              <AnimatePresence mode="wait">
                {activeTab === 'analyze' && (
                  <motion.div 
                    key="analyze"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-4"
                  >
                    <h2 className="text-2xl font-bold tracking-tight">Analisa Ide Sendiri</h2>
                    <p className="text-zinc-500 text-sm">Tuliskan ide Anda, dan biarkan AI kami merancang narasi serta prompt visualnya.</p>
                    <textarea
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="Contoh: Detektif masa depan di Jakarta tahun 2077..."
                      className="w-full min-h-[150px] p-5 rounded-2xl border border-zinc-200 bg-zinc-50 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none text-zinc-800 placeholder:text-zinc-400 resize-none"
                    />
                  </motion.div>
                )}

                {activeTab === 'link' && (
                  <motion.div 
                    key="link"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-4"
                  >
                    <h2 className="text-2xl font-bold tracking-tight">Analisa Berdasarkan Link</h2>
                    <p className="text-zinc-500 text-sm">Masukkan URL artikel atau berita untuk dianalisis menjadi materi kreatif.</p>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <LinkIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                        <input
                          type="url"
                          value={url}
                          onChange={(e) => {
                            setUrl(e.target.value);
                            setAnalysisPoints([]); // Reset points if URL changes
                          }}
                          placeholder="https://contoh-berita.com/artikel-menarik"
                          className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-zinc-200 bg-zinc-50 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none text-zinc-800"
                        />
                      </div>
                      <button
                        onClick={handleAnalyzeLink}
                        disabled={isAnalyzing || !url.trim()}
                        className="px-6 py-3.5 bg-zinc-800 hover:bg-zinc-900 disabled:bg-zinc-200 text-white rounded-2xl font-bold transition-all flex items-center gap-2"
                      >
                        {isAnalyzing ? <Loader2 className="w-5 h-5 animate-spin" /> : <RefreshCw className="w-5 h-5" />}
                        <span>{analysisPoints.length > 0 ? 'Re-Analisa' : 'Analisa Link'}</span>
                      </button>
                    </div>

                    {analysisPoints.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-6 bg-indigo-50/50 rounded-2xl border border-indigo-100"
                      >
                        <h4 className="text-sm font-bold text-indigo-900 mb-4 flex items-center gap-2">
                          <Check className="w-4 h-4" /> Hasil Analisa Poin Kunci:
                        </h4>
                        <ul className="space-y-2">
                          {analysisPoints.map((p, i) => (
                            <li key={i} className="text-sm text-indigo-700 flex gap-2">
                              <span className="font-bold">•</span> {p}
                            </li>
                          ))}
                        </ul>
                        <p className="mt-4 text-[10px] text-indigo-400 italic">
                          *Klik "Generate Sekarang" di bawah untuk membuat script berdasarkan poin-poin ini.
                        </p>
                      </motion.div>
                    )}
                    <textarea
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="Catatan tambahan (opsional)..."
                      className="w-full min-h-[100px] p-5 rounded-2xl border border-zinc-200 bg-zinc-50 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none text-zinc-800 placeholder:text-zinc-400 resize-none"
                    />
                  </motion.div>
                )}

                {activeTab === 'idea' && (
                  <motion.div 
                    key="idea"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-6"
                  >
                    <h2 className="text-2xl font-bold tracking-tight">Generator Ide & Fakta Unik</h2>
                    <p className="text-zinc-500 text-sm">Pilih kategori di samping untuk mendapatkan inspirasi fakta unik dari Indonesia.</p>
                    
                    {loadingIdeas ? (
                      <div className="flex flex-col items-center justify-center py-12 text-zinc-400">
                        <Loader2 className="w-8 h-8 animate-spin mb-2" />
                        <p className="text-sm">Mencari fakta menarik...</p>
                      </div>
                    ) : ideas.length > 0 ? (
                      <div className="grid gap-4">
                        {ideas.map((idea, idx) => (
                          <motion.div 
                            key={idx}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.1 }}
                            className="p-5 rounded-2xl border border-zinc-100 bg-zinc-50 hover:bg-white hover:shadow-md transition-all cursor-pointer group"
                            onClick={() => {
                              setTopic(idea.fact);
                              setActiveTab('analyze');
                            }}
                          >
                            <div className="flex justify-between items-start mb-2">
                              <h4 className="font-bold text-zinc-800 group-hover:text-indigo-600 transition-colors">{idea.title}</h4>
                              <ChevronRight className="w-4 h-4 text-zinc-300 group-hover:text-indigo-400 transition-all" />
                            </div>
                            <p className="text-sm text-zinc-500 leading-relaxed">{idea.fact}</p>
                            <div className="mt-3 text-[10px] font-bold text-indigo-400 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
                              Klik untuk gunakan ide ini
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-12 text-center border-2 border-dashed border-zinc-100 rounded-3xl">
                        <Lightbulb className="w-12 h-12 text-zinc-200 mx-auto mb-3" />
                        <p className="text-zinc-400 text-sm">Pilih kategori untuk memulai</p>
                      </div>
                    )}
                  </motion.div>
                )}
                {activeTab === 'image-gen' && (
                  <motion.div 
                    key="image-gen"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-6"
                  >
                    <h2 className="text-2xl font-bold tracking-tight">Image Generator</h2>
                    <p className="text-zinc-500 text-sm">Hasilkan gambar berkualitas tinggi menggunakan AI.</p>
                    
                    <div className="space-y-4">
                      {result && result.segments.length > 0 && (
                        <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl space-y-4">
                          <div className="flex items-center justify-between">
                            <label className="text-sm font-bold text-indigo-900 block">Gunakan Prompt dari Script Terakhir</label>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={handleGenerateAllFromScript}
                                disabled={isGeneratingBulk}
                                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 disabled:bg-zinc-300 transition-all flex items-center gap-2"
                              >
                                {isGeneratingBulk ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                                Generate & Download Semua Segmen
                              </button>
                              {isGeneratingBulk && (
                                <button
                                  onClick={() => {
                                    shouldStopBulk.current = true;
                                    setIsStoppingBulk(true);
                                  }}
                                  disabled={isStoppingBulk}
                                  className="px-4 py-2 bg-red-500 text-white rounded-xl text-xs font-bold hover:bg-red-600 transition-all flex items-center gap-2 disabled:bg-red-300"
                                >
                                  {isStoppingBulk ? <Loader2 className="w-3 h-3 animate-spin" /> : <Square className="w-3 h-3" />}
                                  {isStoppingBulk ? 'Stopping...' : 'Stop'}
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="relative flex-1">
                              <input
                                type="number"
                                min="1"
                                max={result.segments.length}
                                value={selectedSegmentIndex}
                                onChange={(e) => {
                                  const val = e.target.value === '' ? '' : parseInt(e.target.value);
                                  setSelectedSegmentIndex(val);
                                  if (typeof val === 'number' && val >= 1 && val <= result.segments.length) {
                                    setImagePrompt(result.segments[val - 1].imagePrompt);
                                  }
                                }}
                                placeholder={`Pilih segmen (1-${result.segments.length})`}
                                className="w-full p-3 bg-white border border-zinc-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none text-sm"
                              />
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-400 font-medium">
                                Segmen
                              </span>
                            </div>
                            <div className="text-xs text-zinc-500 italic">
                              *Otomatis mengisi prompt gambar dari segmen terpilih.
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-2xl space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="text-sm font-bold text-zinc-700 block">Bulk Upload Prompt</label>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={handleGenerateBulk}
                              disabled={isGeneratingBulk || !bulkPrompts.trim()}
                              className="px-4 py-2 bg-zinc-800 text-white rounded-xl text-xs font-bold hover:bg-zinc-900 disabled:bg-zinc-300 transition-all flex items-center gap-2"
                            >
                              {isGeneratingBulk ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                              Generate & Download Bulk
                            </button>
                            {isGeneratingBulk && (
                              <button
                                onClick={() => {
                                  shouldStopBulk.current = true;
                                  setIsStoppingBulk(true);
                                }}
                                disabled={isStoppingBulk}
                                className="px-4 py-2 bg-red-500 text-white rounded-xl text-xs font-bold hover:bg-red-600 transition-all flex items-center gap-2 disabled:bg-red-300"
                              >
                                {isStoppingBulk ? <Loader2 className="w-3 h-3 animate-spin" /> : <Square className="w-3 h-3" />}
                                {isStoppingBulk ? 'Stopping...' : 'Stop'}
                              </button>
                            )}
                          </div>
                        </div>
                        <textarea
                          value={bulkPrompts}
                          onChange={(e) => setBulkPrompts(e.target.value)}
                          placeholder="Masukkan banyak prompt di sini. Pisahkan setiap prompt dengan baris baru atau spasi..."
                          className="w-full min-h-[80px] p-3 bg-white border border-zinc-200 rounded-xl focus:ring-2 focus:ring-indigo-500/20 outline-none text-sm placeholder:text-zinc-400"
                        />
                        <p className="text-[10px] text-zinc-400 italic">
                          *Tips: Anda bisa copy-paste daftar prompt di sini. Sistem akan memproses satu per satu.
                        </p>
                      </div>

                      <div className="space-y-2">
                        <label className="text-sm font-bold text-zinc-700">Prompt Gambar</label>
                        <textarea
                          value={imagePrompt}
                          onChange={(e) => setImagePrompt(e.target.value)}
                          placeholder="Deskripsikan gambar yang ingin Anda buat..."
                          className="w-full min-h-[100px] p-4 rounded-2xl border border-zinc-200 bg-zinc-50 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none text-zinc-800 placeholder:text-zinc-400 resize-none"
                        />
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-sm font-bold text-zinc-700">Jumlah Gambar</label>
                          <input
                            type="number"
                            min="1"
                            max="4"
                            value={imageCount}
                            disabled={isGeneratingBulk}
                            onChange={(e) => setImageCount(parseInt(e.target.value) || 1)}
                            className="w-full p-3.5 rounded-2xl border border-zinc-200 bg-zinc-50 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none text-zinc-800 disabled:opacity-50"
                          />
                        </div>
                        
                        <div className="space-y-2">
                          <label className="text-sm font-bold text-zinc-700">Rasio Aspek</label>
                          <select
                            value={aspectRatio}
                            disabled={isGeneratingBulk}
                            onChange={(e) => setAspectRatio(e.target.value)}
                            className="w-full p-3.5 rounded-2xl border border-zinc-200 bg-zinc-50 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none text-zinc-800 disabled:opacity-50"
                          >
                            <option value="1:1">1:1 (Square)</option>
                            <option value="16:9">16:9 (Landscape)</option>
                            <option value="9:16">9:16 (Portrait)</option>
                            <option value="4:3">4:3 (Classic)</option>
                            <option value="3:4">3:4 (Tall)</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          onClick={handleGenerateImage}
                          disabled={isGeneratingImage || !imagePrompt.trim()}
                          className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-zinc-300 disabled:cursor-not-allowed text-white px-8 py-3.5 rounded-2xl font-bold flex items-center gap-2 transition-all shadow-xl shadow-indigo-500/20 active:scale-95"
                        >
                          {isGeneratingImage ? (
                            <>
                              <Loader2 className="w-5 h-5 animate-spin" />
                              <span>Menghasilkan...</span>
                            </>
                          ) : (
                            <>
                              <ImageIcon className="w-5 h-5" />
                              <span>Generate Gambar</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {generatedImages.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-6">
                        {generatedImages.map((img, idx) => (
                          <motion.div
                            key={idx}
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="relative group rounded-2xl overflow-hidden border border-zinc-200 shadow-sm"
                          >
                            <img src={img} alt={`Generated ${idx}`} className="w-full h-auto" referrerPolicy="no-referrer" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                              <button
                                onClick={() => {
                                  const link = document.createElement('a');
                                  link.href = img;
                                  link.download = `generated-image-${idx}.png`;
                                  link.click();
                                }}
                                className="p-2 bg-white rounded-full hover:bg-zinc-100 transition-colors"
                                title="Download"
                              >
                                <Download className="w-5 h-5 text-zinc-800" />
                              </button>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {activeTab !== 'idea' && activeTab !== 'image-gen' && (
                <div className="mt-6 flex justify-end">
                  <button
                    onClick={handleGenerate}
                    disabled={loading || (activeTab === 'analyze' && !topic.trim()) || (activeTab === 'link' && (analysisPoints.length === 0 || !url.trim()))}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-zinc-300 disabled:cursor-not-allowed text-white px-8 py-3.5 rounded-2xl font-bold flex items-center gap-2 transition-all shadow-xl shadow-indigo-500/20 active:scale-95"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>Memproses...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-5 h-5" />
                        <span>Generate Sekarang</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </section>

            {error && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl text-sm flex items-center gap-2 justify-center"
              >
                <RefreshCw className="w-4 h-4" />
                {error}
              </motion.div>
            )}

            {/* Results Display */}
            <AnimatePresence mode="wait">
              {result && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-12"
                >
                  {/* Summary Points Section (for Link Analysis) */}
                  {result.summaryPoints && result.summaryPoints.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="bg-indigo-50/50 rounded-3xl border border-indigo-100 p-8"
                    >
                      <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 bg-indigo-600 rounded-xl">
                          <LinkIcon className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <h2 className="text-xl font-bold text-zinc-800">Hasil Analisa Link</h2>
                          <p className="text-indigo-600/70 text-sm font-medium">Poin-poin kunci yang ditemukan dalam konten</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {result.summaryPoints.map((point, idx) => (
                          <div key={idx} className="flex gap-3 items-start bg-white p-4 rounded-2xl border border-indigo-50 shadow-sm">
                            <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0 text-indigo-600 text-xs font-bold">
                              {idx + 1}
                            </div>
                            <p className="text-zinc-700 text-sm leading-relaxed">{point}</p>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {result.segments.map((segment, idx) => (
                    <div key={idx} className="space-y-6">
                      <div className="flex items-center gap-4">
                        <div className="h-px flex-1 bg-zinc-200"></div>
                        <span className="text-xs font-bold text-zinc-400 uppercase tracking-[0.2em]">Segmen {idx + 1}</span>
                        <div className="h-px flex-1 bg-zinc-200"></div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                        {/* Narrative & Voice Over */}
                        <div className="lg:col-span-12">
                          <motion.div
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="bg-white rounded-3xl border border-zinc-200 shadow-sm overflow-hidden"
                          >
                            <div className="px-8 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
                              <div className="flex items-center gap-2">
                                <BookOpen className="w-5 h-5 text-indigo-600" />
                                <h3 className="font-bold text-zinc-800">Narasi & Voice Over</h3>
                              </div>
                              <div className="flex items-center gap-3">
                                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                                  <Mic2 className="w-3 h-3" /> {result.voiceType === 'Male' ? 'Laki-laki' : 'Perempuan'}
                                </div>
                                <button
                                  onClick={() => copyToClipboard(segment.narrative, `narrative-${idx}`)}
                                  className="p-2 hover:bg-zinc-200 rounded-lg transition-colors text-zinc-400 hover:text-zinc-800"
                                >
                                  {copied === `narrative-${idx}` ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                                </button>
                              </div>
                            </div>
                            <div className="p-8">
                              <div className="prose prose-zinc prose-lg max-w-none">
                                <Markdown>{segment.narrative}</Markdown>
                              </div>
                            </div>
                          </motion.div>
                        </div>

                        {/* Image Prompt */}
                        <div className="lg:col-span-6">
                          <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="bg-white rounded-3xl border border-zinc-200 shadow-sm overflow-hidden h-full flex flex-col"
                          >
                            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
                              <div className="flex items-center gap-2">
                                <ImageIcon className="w-5 h-5 text-emerald-600" />
                                <h3 className="font-bold text-zinc-800 text-sm">Image Prompt (English)</h3>
                              </div>
                              <button
                                onClick={() => copyToClipboard(segment.imagePrompt, `image-${idx}`)}
                                className="p-2 hover:bg-zinc-200 rounded-lg transition-colors text-zinc-400 hover:text-zinc-800"
                              >
                                {copied === `image-${idx}` ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                              </button>
                            </div>
                            <div className="p-6 flex-1">
                              <p className="text-zinc-600 text-sm leading-relaxed italic">"{segment.imagePrompt}"</p>
                              <div className="mt-4 flex flex-wrap gap-2">
                                <span className="px-2 py-1 rounded-md bg-emerald-50 text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Consistent BG</span>
                                <span className="px-2 py-1 rounded-md bg-emerald-50 text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Colorful</span>
                                <span className="px-2 py-1 rounded-md bg-zinc-100 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Long Shot</span>
                                <span className="px-2 py-1 rounded-md bg-zinc-100 text-[10px] font-bold text-zinc-500 uppercase tracking-wider">{style}</span>
                              </div>
                            </div>
                          </motion.div>
                        </div>

                        {/* Scene Prompt */}
                        <div className="lg:col-span-6">
                          <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="bg-white rounded-3xl border border-zinc-200 shadow-sm overflow-hidden h-full flex flex-col"
                          >
                            <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
                              <div className="flex items-center gap-2">
                                <Clapperboard className="w-5 h-5 text-orange-600" />
                                <h3 className="font-bold text-zinc-800 text-sm">Scene Prompt (English)</h3>
                              </div>
                              <button
                                onClick={() => copyToClipboard(segment.scenePrompt, `scene-${idx}`)}
                                className="p-2 hover:bg-zinc-200 rounded-lg transition-colors text-zinc-400 hover:text-zinc-800"
                              >
                                {copied === `scene-${idx}` ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                              </button>
                            </div>
                            <div className="p-6 flex-1">
                              <p className="text-zinc-600 text-sm leading-relaxed italic">"{segment.scenePrompt}"</p>
                              <div className="mt-4 flex flex-wrap gap-2">
                                <span className="px-2 py-1 rounded-md bg-orange-50 text-[10px] font-bold text-orange-600 uppercase tracking-wider">Movement Included</span>
                                <span className="px-2 py-1 rounded-md bg-orange-50 text-[10px] font-bold text-orange-600 uppercase tracking-wider">Strict No Lip-Sync</span>
                                <span className="px-2 py-1 rounded-md bg-orange-50 text-[10px] font-bold text-orange-600 uppercase tracking-wider">Third Person VO</span>
                              </div>
                            </div>
                          </motion.div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Bulk Display Section */}
                  <div className="pt-12 border-t border-zinc-200">
                    <div className="flex items-center gap-3 mb-8">
                      <div className="p-2 bg-indigo-50 rounded-lg">
                        <FileText className="w-5 h-5 text-indigo-600" />
                      </div>
                      <h2 className="text-xl font-bold text-zinc-800">Keseluruhan Konten</h2>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                      {/* Bulk Narrative */}
                      <BulkResultCard
                        title="Narasi Keseluruhan"
                        content={result.segments.map(s => s.narrative).join('\n\n')}
                        filename="Narasi_keseluruhan.txt"
                        copied={copied}
                        setCopied={setCopied}
                        copyId="bulk-narrative"
                      />
                      {/* Bulk Image Prompts */}
                      <BulkResultCard
                        title="Prompt Gambar Keseluruhan"
                        content={result.segments.map(s => s.imagePrompt).join('\n\n')}
                        filename="Prompt_gambar_keseluruhan.txt"
                        copied={copied}
                        setCopied={setCopied}
                        copyId="bulk-image"
                      />
                      {/* Bulk Scene Prompts */}
                      <BulkResultCard
                        title="Prompt Adegan Keseluruhan"
                        content={result.segments.map(s => s.scenePrompt).join('\n\n')}
                        filename="Prompt_adegan_keseluruhan.txt"
                        copied={copied}
                        setCopied={setCopied}
                        copyId="bulk-scene"
                      />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-auto py-12 border-t border-zinc-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span className="font-bold text-zinc-800">PromptCraft AI</span>
          </div>
          <p className="text-zinc-400 text-xs mb-2">Asisten Kreatif Profesional untuk Kreator Indonesia</p>
          <p className="text-zinc-300 text-[10px] uppercase tracking-widest">© {new Date().getFullYear()} • Ditenagai oleh Gemini AI</p>
        </div>
      </footer>
    </div>
  );
}

function BulkResultCard({ title, content, filename, copied, setCopied, copyId }: { 
  title: string; 
  content: string; 
  filename: string;
  copied: string | null;
  setCopied: (id: string | null) => void;
  copyId: string;
}) {
  const handleDownload = () => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    saveAs(blob, filename);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(copyId);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden flex flex-col h-[400px]"
    >
      <div className="px-5 py-3 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
        <h3 className="font-bold text-zinc-800 text-xs uppercase tracking-wider">{title}</h3>
        <div className="flex items-center gap-1">
          <button
            onClick={handleCopy}
            className="p-1.5 hover:bg-zinc-200 rounded-md transition-colors text-zinc-400 hover:text-zinc-800"
            title="Salin Semua"
          >
            {copied === copyId ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={handleDownload}
            className="p-1.5 hover:bg-zinc-200 rounded-md transition-colors text-zinc-400 hover:text-zinc-800"
            title="Download TXT"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="p-5 flex-1 overflow-y-auto bg-zinc-50/30">
        <pre className="text-[13px] text-zinc-600 whitespace-pre-wrap font-sans leading-relaxed">
          {content}
        </pre>
      </div>
    </motion.div>
  );
}
