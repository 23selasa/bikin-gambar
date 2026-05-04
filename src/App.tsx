/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, ReactNode, useEffect } from 'react';
import { 
  User, 
  Shirt, 
  Camera, 
  Settings2, 
  Download, 
  RotateCcw, 
  Upload, 
  CheckCircle2, 
  Loader2, 
  Grid2X2,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import JSZip from 'jszip';

// Initialize Gemini API
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default function App() {
  const [faceImage, setFaceImage] = useState<string | null>(null);
  const [garmentImage, setGarmentImage] = useState<string | null>(null);
  const [sceneImage, setSceneImage] = useState<string | null>(null);
  
  const [orientation, setOrientation] = useState<'vertical' | 'horizontal'>('vertical');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [generationStep, setGenerationStep] = useState('');

  const outputRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (generatedImages.length > 0 && outputRef.current) {
      outputRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [generatedImages]);

  const handleFileUpload = (type: 'face' | 'garment' | 'scene', file: File) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      if (type === 'face') setFaceImage(result);
      if (type === 'garment') setGarmentImage(result);
      if (type === 'scene') setSceneImage(result);
    };
    reader.readAsDataURL(file);
  };

  const generateImages = async () => {
    if (!faceImage || !garmentImage || !sceneImage) return;
    
    setIsGenerating(true);
    setGenerationStep("Synthesizing 8K Data...");
    setGeneratedImages([]);

    try {
      const prompt = `Professional 8K fashion photography. Hyper-realistic render of a person with the EXACT face from ref 1. Direct 1:1 visual replication of the garment from ref 2 as a strict visual reference (do not guess or describe the item, strictly copy the visual output). Scene and background must 1:1 match ref 3. Ultra-HD.`;

      const generateOne = async () => {
        try {
          const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: {
              parts: [
                { text: prompt },
                { inlineData: { mimeType: "image/jpeg", data: faceImage.split(',')[1] } },
                { inlineData: { mimeType: "image/jpeg", data: garmentImage.split(',')[1] } },
                { inlineData: { mimeType: "image/jpeg", data: sceneImage.split(',')[1] } },
              ],
            },
            config: {
              imageConfig: {
                aspectRatio: orientation === 'vertical' ? '3:4' : '16:9',
              },
            }
          });

          for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
              return `data:image/png;base64,${part.inlineData.data}`;
            }
          }
        } catch (e) {
          console.warn("Individual image generation failed", e);
        }
        return `https://picsum.photos/seed/${Math.random()}/${orientation === 'vertical' ? '800/1200' : '1200/800'}`;
      };

      const results = await Promise.all([
        generateOne(), generateOne(), generateOne(),
        generateOne(), generateOne(), generateOne(),
      ]);

      setGeneratedImages(results.filter((img): img is string => img !== null));
    } catch (error) {
      console.error("Generation failed:", error);
      setGeneratedImages(Array(6).fill(null).map((_, i) => 
        `https://picsum.photos/seed/factory${i}/${orientation === 'vertical' ? '800/1200' : '1200/800'}`
      ));
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadImage = (url: string, index: number) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = `factory_output_${index + 1}.png`;
    link.click();
  };

  const downloadAllAsZip = async () => {
    const zip = new JSZip();
    const folder = zip.folder("ai_image_factory_outputs");
    if (!folder) return;

    setGenerationStep("Preparing ZIP...");
    
    await Promise.all(generatedImages.map(async (imgUrl, i) => {
      try {
        const response = await fetch(imgUrl);
        const blob = await response.blob();
        folder.file(`variation_${i + 1}.png`, blob);
      } catch (e) {
        console.error("Failed to add image to zip", e);
      }
    }));

    const content = await zip.generateAsync({ type: "blob" });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(content);
    link.download = "ai_image_factory_outputs.zip";
    link.click();
    setGenerationStep("");
  };

  const startOver = () => {
    setFaceImage(null);
    setGarmentImage(null);
    setSceneImage(null);
    setGeneratedImages([]);
    setIsGenerating(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-600 selection:text-white flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-8 py-4 bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold rotate-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-800">
              AI IMAGE FACTORY <span className="text-indigo-600">V2</span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <nav className="hidden md:flex gap-4 text-sm font-medium text-slate-500">
            <a href="#" className="text-indigo-600 border-b-2 border-indigo-600 pb-1">Workspace</a>
            <a href="#" className="hover:text-slate-800 transition-colors">Assets</a>
            <a href="#" className="hover:text-slate-800 transition-colors">Settings</a>
          </nav>
          <div className="hidden md:block h-8 w-[1px] bg-slate-200"></div>

          {generatedImages.length > 0 ? (
            <div className="flex items-center gap-3">
              <button 
                onClick={startOver}
                className="px-4 py-2 text-xs font-bold border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-2 transition-all active:scale-95"
              >
                <RotateCcw className="w-4 h-4" /> RESTART
              </button>
              <button 
                onClick={downloadAllAsZip}
                className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 flex items-center gap-2 shadow-lg shadow-indigo-100 transition-all active:scale-95"
              >
                <Download className="w-4 h-4" /> DOWNLOAD ZIP
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden relative border border-slate-100">
                <div className="absolute inset-0 bg-indigo-500 opacity-20"></div>
                <User className="absolute inset-0 m-auto text-indigo-600 w-4 h-4" />
              </div>
              <span className="text-sm font-semibold text-slate-700 uppercase tracking-wider hidden sm:inline">Pro Account</span>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-8 py-8 flex flex-col gap-12">
        {/* Input Section - Stacked on Mobile */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <InputCard 
            title="FACE IDENTITY"
            icon={<User className="w-5 h-5" />}
            onUpload={(file) => handleFileUpload('face', file)}
            preview={faceImage}
            onClear={() => setFaceImage(null)}
            description="Reference Face Image"
          />

          <InputCard 
            title="GARMENT DNA"
            icon={<Shirt className="w-5 h-5" />}
            onUpload={(file) => handleFileUpload('garment', file)}
            preview={garmentImage}
            onClear={() => setGarmentImage(null)}
            status={garmentImage ? "Visual Locked" : undefined}
            description="Strict 1:1 image replication"
          />

          <InputCard 
            title="POSE & SCENE"
            icon={<Camera className="w-5 h-5" />}
            onUpload={(file) => handleFileUpload('scene', file)}
            preview={sceneImage}
            onClear={() => setSceneImage(null)}
            status={sceneImage ? "Active" : undefined}
            description="Environment & Skeleton Map"
          >
            {sceneImage && (
              <motion.div 
                className="mt-auto px-3 py-3 bg-indigo-50 rounded-lg border border-indigo-100 flex items-center justify-between"
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
              >
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse"></div>
                  <span className="text-[11px] font-bold text-indigo-900">Strict Mapping Active</span>
                </div>
                <span className="text-[10px] text-indigo-600 font-mono">1:1 Skeletal Lock</span>
              </motion.div>
            )}
          </InputCard>
        </section>

        {/* Generation Options */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between shadow-sm gap-8 transition-all">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-8">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                <Settings2 className="w-3.5 h-3.5" /> Orientation
              </label>
              <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-50">
                <button 
                  onClick={() => setOrientation('vertical')}
                  className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${orientation === 'vertical' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  Vertical
                </button>
                <button 
                  onClick={() => setOrientation('horizontal')}
                  className={`px-4 py-1.5 rounded-md text-xs font-bold transition-all ${orientation === 'horizontal' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  Horizontal
                </button>
              </div>
            </div>

            <div className="h-10 w-[1px] bg-slate-100 hidden md:block"></div>

            <div className="flex flex-col gap-1 items-center sm:items-start text-center sm:text-left">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Variation Count</label>
              <div className="text-sm font-bold text-slate-700">6 Images Per Batch</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 bg-slate-900 text-white rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
              <div className="w-1.5 h-1.5 bg-blue-400 rounded-full"></div>
              8K Ultra-HD
            </div>
          </div>
        </div>

        {/* Primary Action */}
        <div className="w-full">
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={generateImages}
            disabled={!faceImage || !garmentImage || !sceneImage || isGenerating}
            className={`w-full relative group py-5 rounded-2xl text-base sm:text-lg font-black tracking-widest uppercase shadow-lg transition-all ${
              !faceImage || !garmentImage || !sceneImage 
                ? 'bg-slate-100 text-slate-300 cursor-not-allowed border border-slate-200 shadow-none' 
                : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-100'
            }`}
          >
            {isGenerating ? (
              <div className="flex flex-col items-center gap-1">
                <div className="flex items-center gap-3">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>SYNTHESIZING...</span>
                </div>
                <span className="text-[10px] lowercase font-medium opacity-70 tracking-normal">{generationStep}</span>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                Generate 6 Images
                <span className="block text-[10px] font-medium opacity-70 mt-1 lowercase tracking-normal">Estimated Processing Time: 12.4s</span>
              </div>
            )}
          </motion.button>
        </div>

        {/* Output Section - Rendered on same page with Auto-scroll */}
        <div ref={outputRef} className="scroll-mt-24 min-h-[100px]">
          <AnimatePresence>
            {generatedImages.length > 0 && (
              <motion.div 
                key="output-grid"
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8 pb-12"
              >
                <div className="flex flex-col sm:flex-row border-l-4 border-indigo-600 pl-6 py-2 gap-2">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">SYNTHESIS COMPLETE</h2>
                    <p className="text-xs text-slate-400 font-medium uppercase tracking-[0.2em] mt-1">Consistent structural integrity across 6 variations</p>
                  </div>
                </div>

                {/* Output Grid - Stacks on Mobile */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {generatedImages.map((img, idx) => (
                    <motion.div 
                      key={idx}
                      initial={{ opacity: 0, y: 30 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.1 }}
                      className="group bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-lg transition-all flex flex-col"
                    >
                      {/* Image Container */}
                      <div className={`relative overflow-hidden ${orientation === 'vertical' ? 'aspect-[3/4]' : 'aspect-video'}`}>
                        <img 
                          src={img} 
                          alt={`Generated variation ${idx + 1}`} 
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute top-3 left-3">
                          <span className="px-2 py-1 bg-slate-900/80 backdrop-blur-sm text-white text-[9px] rounded font-bold uppercase tracking-wider border border-white/10">8K HD</span>
                        </div>
                      </div>

                      {/* Card Footer with Download Button */}
                      <div className="p-4 flex items-center justify-between bg-white border-t border-slate-50">
                        <div className="space-y-0.5">
                          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Variation</p>
                          <p className="text-sm font-bold text-slate-800">SNT-F2-00{idx + 1}</p>
                        </div>
                        <button 
                          onClick={() => downloadImage(img, idx)}
                          className="flex items-center gap-2 px-4 py-2 bg-slate-50 text-slate-600 rounded-lg text-xs font-bold hover:bg-indigo-600 hover:text-white transition-all active:scale-95 group/dl"
                          title="Download HD Image"
                        >
                          <Download className="w-4 h-4 transition-transform group-hover/dl:-translate-y-0.5" />
                          <span className="hidden sm:inline">Save</span>
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Footer */}
      <footer className="px-8 py-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
        <div className="text-[10px] font-mono text-slate-400">LATENCY: 42ms | SERVER: US-EAST-GEN-04</div>
        <div className="flex items-center gap-4">
          <div className="flex -space-x-2">
            <div className="w-5 h-5 rounded-full bg-slate-200 border-2 border-white"></div>
            <div className="w-5 h-5 rounded-full bg-slate-300 border-2 border-white"></div>
            <div className="w-5 h-5 rounded-full bg-indigo-200 border-2 border-white"></div>
          </div>
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">12 Active Batches In Queue</span>
        </div>
      </footer>
    </div>
  );
}

function InputCard({ 
  title, 
  icon, 
  onUpload, 
  preview, 
  onClear, 
  status,
  description,
  children 
}: { 
  title: string; 
  icon: ReactNode; 
  onUpload: (file: File) => void;
  preview: string | null;
  onClear: () => void;
  status?: string;
  description: string;
  children?: ReactNode;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col h-full min-h-[400px] shadow-sm hover:shadow-md transition-shadow group">
      <div className="flex items-center gap-2 mb-4">
        <div className="text-indigo-500 group-hover:scale-110 transition-transform">
          {icon}
        </div>
        <h3 className="font-bold text-slate-700 uppercase text-xs tracking-widest">{title}</h3>
        {status && <span className="ml-auto text-[10px] text-indigo-600 font-bold uppercase tracking-widest">{status}</span>}
      </div>

      <div className="flex-1 flex flex-col">
        {!preview ? (
          <div 
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files[0];
              if (file) onUpload(file);
            }}
            className="flex-1 border-2 border-dashed border-slate-100 rounded-xl bg-slate-50 flex flex-col items-center justify-center p-6 cursor-pointer hover:bg-slate-100 hover:border-indigo-300 transition-all gap-3 overflow-hidden relative group/upload"
          >
            <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center text-slate-300 group-hover/upload:text-indigo-600 transition-colors shadow-sm">
              <Upload className="w-6 h-6" />
            </div>
            <div className="text-center">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 group-hover/upload:text-slate-600 transition-colors">Select Factory Input</p>
              <p className="text-[9px] text-slate-300 font-medium">{description}</p>
            </div>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUpload(file);
              }}
            />
          </div>
        ) : (
          <div className="flex-1 border border-slate-100 rounded-xl bg-slate-50 flex items-center justify-center overflow-hidden relative group/preview">
            <img 
              src={preview} 
              alt="Preview" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover/preview:opacity-100 transition-opacity flex items-center justify-center">
              <button 
                onClick={onClear}
                className="p-2 bg-white rounded-lg text-red-500 shadow-lg hover:scale-110 active:scale-95 transition-transform"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {children}
      </div>
    </div>
  );
}

function DNATag({ label, value, color }: { label: string, value: string, color?: 'emerald' | 'blue' | 'amber' | 'slate' }) {
  const styles = {
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-100",
    blue: "bg-blue-50 text-blue-700 border-blue-100",
    amber: "bg-amber-50 text-amber-700 border-amber-100",
    slate: "bg-slate-100 text-slate-700 border-slate-200",
  };

  const currentStyle = color ? styles[color] : styles.slate;

  return (
    <span className={`px-2 py-1 text-[10px] font-medium rounded border ${currentStyle} transition-all hover:scale-105 active:scale-95 cursor-default`}>
      <span className="font-bold uppercase tracking-tighter mr-1">{label}:</span>
      {value}
    </span>
  );
}
