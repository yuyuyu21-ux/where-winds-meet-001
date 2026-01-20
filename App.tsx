
import React, { useState, useEffect } from 'react';
import { AppState, OutfitTheme, ThemeOption, SelfiePose, PoseOption } from './types';
import ImageEditor from './components/ImageEditor';
import PolaroidStrip from './components/PolaroidStrip';
import { generateAestheticIDPhoto } from './services/geminiService';

const THEME_OPTIONS: ThemeOption[] = [
  { id: 'KOREAN_UNIFORM', name: '韩系学生制服', icon: '👔', color: 'bg-blue-500', description: '清新、干练的韩式校园风' },
  { id: 'JAPANESE_MAGAZINE', name: '日式杂志风', icon: '📖', color: 'bg-stone-500', description: '清新、简约的时尚杂志封面' },
  { id: 'GRYFFINDOR', name: '格兰芬多', icon: '🦁', color: 'bg-red-700', description: '勇气与豪情，学院长袍' },
  { id: 'SLYTHERIN', name: '斯莱特林', icon: '🐍', color: 'bg-emerald-700', description: '野心与精明，学院长袍' },
  { id: 'RAVENCLAW', name: '拉文克劳', icon: '🦅', color: 'bg-blue-800', description: '智慧与学识，学院长袍' },
  { id: 'HUFFLEPUFF', name: '赫奇帕奇', icon: '🦡', color: 'bg-amber-500', description: '忠诚与勤劳，学院长袍' },
];

const POSE_OPTIONS: PoseOption[] = [
  { id: 'STANDARD', name: '标准姿态', icon: '👤' },
  { id: 'FINGER_HEART', name: '韩系比心', icon: '🫰' },
  { id: 'COLLAR_BUTTON_TWIST', name: '捻扣随性', icon: '🤏' },
  { id: 'JACKY_HEUNG_POSE', name: '向佐同款', icon: '☝️' },
  { id: 'GENTLE_CHIN_TOUCH', name: '轻托下巴', icon: '✨' },
  { id: 'PALM_CHEEK_SUPPORT', name: '单手托腮', icon: '😌' },
  { id: 'CHIN_SUPPORT', name: '托腮思考', icon: '🤔' },
  { id: 'INTERLACED_HANDS', name: '十指交叠', icon: '🙏' },
  { id: 'RAPPER_MOUTH_COVER', name: 'Rapper捂嘴', icon: '🎤' },
  { id: 'SHRUG_SHOULDER', name: '灵动耸肩', icon: '🤷' },
  { id: 'CHEEK_POKE', name: '指尖戳脸', icon: '👉' },
  { id: 'PEACE_SIGN', name: '双V手势', icon: '✌️' },
  { id: 'DOUBLE_PEACE', name: '两人比耶', icon: '✌️👯' },
  { id: 'DOUBLE_CHEEK_HEART', name: '脸颊比心', icon: '🫶💕' },
  { id: 'BACK_TO_BACK_LEAN', name: '背对背依靠', icon: '🔙👔' },
  { id: 'LOW_ANGLE_DUO', name: '俯视搞怪', icon: '📸🤪' },
];

const App: React.FC = () => {
  const [state, setState] = useState<AppState>(AppState.IDLE);
  const [hasKey, setHasKey] = useState<boolean>(true);
  const [isCheckingKey, setIsCheckingKey] = useState(true);
  
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  
  const [selectedTheme, setSelectedTheme] = useState<OutfitTheme>('KOREAN_UNIFORM');
  const [selectedPose, setSelectedPose] = useState<SelfiePose>('STANDARD');
  
  // 双人模式槽位：[角色A, 角色B]
  const [duoSlots, setDuoSlots] = useState<[string | null, string | null]>([null, null]);
  const [activeSlotIdx, setActiveSlotIdx] = useState<0 | 1>(0);
  
  const [gallery, setGallery] = useState<string[]>([]);
  const [resultImage, setResultImage] = useState<string | null>(null);
  
  const [showPolaroid, setShowPolaroid] = useState(false);
  const [polaroidBlob, setPolaroidBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<{ message: string; isQuota: boolean } | null>(null);

  useEffect(() => { checkKeyStatus(); }, []);

  const checkKeyStatus = async () => {
    try {
      const selected = await window.aistudio.hasSelectedApiKey();
      setHasKey(!!selected);
    } catch (e) { setHasKey(false); }
    finally { setIsCheckingKey(false); }
  };

  const handleOpenSelectKey = async () => {
    await window.aistudio.openSelectKey();
    setHasKey(true);
    setError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setOriginalImage(event.target?.result as string);
        setState(AppState.EDITING);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleImportImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const loaders: Promise<string>[] = Array.from(files).map((file: File) => {
      return new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (event) => {
          const result = event.target?.result;
          resolve(typeof result === 'string' ? result : '');
        };
        reader.readAsDataURL(file);
      });
    });
    Promise.all(loaders).then(base64s => {
      setGallery(prev => [...prev, ...base64s.filter(s => s !== '')]);
      setState(AppState.SUCCESS);
      setShowPolaroid(true);
    });
  };

  const handleConfirmEdit = (base64: string) => {
    setProcessedImage(base64);
    // 进入选择界面时，默认将当前图放入 Slot A， Slot B 留空
    setDuoSlots([base64, duoSlots[1]]);
    setState(AppState.SELECT_THEME);
  };

  const isDoublePose = (pose: SelfiePose) => 
    ['DOUBLE_PEACE', 'DOUBLE_CHEEK_HEART', 'BACK_TO_BACK_LEAN', 'LOW_ANGLE_DUO'].includes(pose);

  const selectForSlot = (img: string) => {
    // FIX: Using spread on a tuple often results in an array type 'any[]' or '(string|null)[]' which cannot be assigned to a 2-element tuple.
    const newSlots: [string | null, string | null] = [duoSlots[0], duoSlots[1]];
    newSlots[activeSlotIdx] = img;
    setDuoSlots(newSlots);
    // 选完 A 自动切到 B
    if (activeSlotIdx === 0 && !newSlots[1]) {
      setActiveSlotIdx(1);
    }
  };

  const handleUploadToActiveSlot = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        selectForSlot(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleStartGeneration = async () => {
    if (!processedImage) return;
    
    let imagesToProcess: string[] = [];
    if (isDoublePose(selectedPose)) {
      if (!duoSlots[0] || !duoSlots[1]) {
        setError({ message: '双人拍摄需要选择两名角色，请点选角色 A 与 角色 B。', isQuota: false });
        return;
      }
      // FIX: Use non-null assertion as we've validated the presence of both slots.
      imagesToProcess = [duoSlots[0]!, duoSlots[1]!];
    } else {
      imagesToProcess = [processedImage];
    }

    setState(AppState.GENERATING);
    setError(null);
    try {
      const result = await generateAestheticIDPhoto(imagesToProcess, selectedTheme, selectedPose);
      setResultImage(result);
      setGallery(prev => [...prev, result]);
      setState(AppState.SUCCESS);
    } catch (err: any) {
      console.error(err);
      const isQuota = err.message?.includes('429') || err.message?.includes('quota') || err.message?.includes('EXHAUSTED');
      if (err.message?.includes('404')) {
        setHasKey(false);
        setError({ message: 'API密钥失效或项目未找到。', isQuota: false });
      } else if (isQuota) {
        setError({ message: '配额已耗尽，请更换API密钥。', isQuota: true });
      } else {
        setError({ message: '生成失败，请稍后再试。', isQuota: false });
      }
      setState(AppState.SELECT_THEME);
    }
  };

  const reset = () => {
    setState(AppState.IDLE);
    setOriginalImage(null);
    setProcessedImage(null);
    setResultImage(null);
    setGallery([]);
    setShowPolaroid(false);
    setDuoSlots([null, null]);
    setActiveSlotIdx(0);
    setError(null);
  };

  const startNewCharacter = () => {
    setOriginalImage(null);
    setProcessedImage(null);
    setResultImage(null);
    setDuoSlots([null, null]);
    setActiveSlotIdx(0);
    setState(AppState.IDLE);
  };

  const downloadImage = () => {
    const link = document.createElement('a');
    if (showPolaroid && polaroidBlob) {
      link.href = URL.createObjectURL(polaroidBlob);
      link.download = `燕云合辑_${Date.now()}.png`;
    } else if (resultImage) {
      link.href = resultImage;
      link.download = `燕云证件照_${Date.now()}.png`;
    } else return;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (isCheckingKey) return <div className="min-h-screen bg-slate-50 flex items-center justify-center animate-pulse text-indigo-600 font-bold">初始化环境...</div>;

  if (!hasKey) return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center">
      <div className="w-20 h-20 bg-indigo-50 rounded-3xl flex items-center justify-center text-indigo-600 mb-8 shadow-xl">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" /></svg>
      </div>
      <h2 className="text-3xl font-black text-slate-900 mb-4">配置生成权限</h2>
      <p className="text-slate-500 max-w-sm mb-8">需使用您的 Google Cloud 专属 API 密钥。</p>
      <button onClick={handleOpenSelectKey} className="w-full max-w-xs py-4 px-8 bg-indigo-600 text-white rounded-2xl font-bold shadow-xl hover:bg-indigo-700 transition-all">立即选择 API 密钥</button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8f9fc] text-slate-900 flex flex-col font-sans overflow-x-hidden">
      <header className="bg-white/80 backdrop-blur-xl sticky top-0 z-50 py-4 px-6 flex justify-between items-center border-b border-slate-100 shadow-sm">
        <div className="flex items-center gap-2 cursor-pointer" onClick={reset}>
          <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center shadow-indigo-100 shadow-xl"><span className="text-white font-black">燕</span></div>
          <h1 className="text-xl font-bold tracking-tight text-slate-800">燕云幻影</h1>
        </div>
        <div className="flex items-center gap-3">
          {gallery.length > 0 && (
             <div className="flex -space-x-2">
                {gallery.slice(-4).map((img, i) => (
                  <div key={i} className="h-8 w-8 rounded-full ring-2 ring-white overflow-hidden shadow-sm border border-slate-100">
                    <img src={img} className="h-full w-full object-cover" />
                  </div>
                ))}
             </div>
           )}
           <button onClick={handleOpenSelectKey} className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center hover:bg-slate-100 transition-colors">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-400" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" /></svg>
           </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 pb-24 max-w-2xl mx-auto w-full">
        {state === AppState.IDLE && (
          <div className="w-full space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="text-center space-y-4">
              <h2 className="text-4xl font-extrabold tracking-tight text-slate-900 leading-tight">武侠幻影<br/><span className="text-indigo-600">合辑创作室</span></h2>
              <p className="text-slate-500 text-lg">上传《燕云十六声》截图，AI 将为您定制极致风格。</p>
            </div>
            <div className="space-y-4">
              <div className="relative group cursor-pointer">
                <input type="file" accept="image/*" onChange={handleFileChange} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                <div className="border-3 border-dashed border-slate-200 group-hover:border-indigo-500 bg-white rounded-[2.5rem] p-12 sm:p-16 transition-all duration-300 flex flex-col items-center justify-center gap-6 group-hover:shadow-2xl">
                  <div className="w-20 h-20 bg-indigo-50 text-indigo-600 rounded-3xl flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform"><svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg></div>
                  <div className="text-center"><p className="text-xl font-bold text-slate-800">上传游戏截图</p><p className="text-slate-400 mt-2">AI 自动进行动作重塑</p></div>
                </div>
              </div>
            </div>
            {gallery.length > 0 && <button onClick={() => { setState(AppState.SUCCESS); setShowPolaroid(true); }} className="w-full py-4 text-indigo-600 font-bold bg-indigo-50 rounded-2xl hover:bg-indigo-100 transition-all border border-indigo-100">查看拼图合辑 ({gallery.length})</button>}
          </div>
        )}

        {state === AppState.EDITING && originalImage && (
          <ImageEditor imageSrc={originalImage} onConfirm={handleConfirmEdit} onCancel={gallery.length > 0 ? () => setState(AppState.SUCCESS) : reset} />
        )}

        {state === AppState.SELECT_THEME && processedImage && (
          <div className="w-full space-y-8 animate-in fade-in slide-in-from-right-8 duration-500">
            <div className="text-center space-y-2"><h2 className="text-2xl font-black text-slate-800 tracking-tight">定制幻影风格</h2></div>

            <section className="space-y-4">
              <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">1. 服装主题</h3>
              <div className="grid grid-cols-2 gap-3">
                {THEME_OPTIONS.map((theme) => (
                  <button key={theme.id} onClick={() => setSelectedTheme(theme.id)} className={`p-4 rounded-[2rem] border-2 transition-all flex items-center gap-4 ${selectedTheme === theme.id ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-100 bg-white'}`}>
                    <div className={`w-10 h-10 rounded-xl ${theme.color} flex items-center justify-center text-white text-xl`}>{theme.icon}</div>
                    <h4 className="font-bold text-slate-900 text-sm">{theme.name}</h4>
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-4">
              <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">2. 动作姿势</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {POSE_OPTIONS.map((pose) => (
                  <button key={pose.id} onClick={() => { setSelectedPose(pose.id); if(!isDoublePose(pose.id)) setDuoSlots([processedImage, null]); }} className={`py-3 px-2 rounded-2xl border-2 transition-all flex flex-col items-center gap-1 ${selectedPose === pose.id ? 'border-indigo-600 bg-indigo-50/50' : 'border-slate-100 bg-white'}`}>
                    <span className="text-xl">{pose.icon}</span>
                    <span className={`text-[11px] font-bold ${selectedPose === pose.id ? 'text-indigo-600' : 'text-slate-500'}`}>{pose.name}</span>
                  </button>
                ))}
              </div>
            </section>

            {isDoublePose(selectedPose) && (
              <section className="space-y-4 animate-in slide-in-from-top-4 duration-300">
                <div className="flex justify-between items-center px-1">
                  <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">3. 合影槽位设定</h3>
                  <p className="text-[10px] text-slate-400">点击槽位后点选合辑库图像</p>
                </div>
                
                <div className="flex justify-center items-center gap-8 py-4">
                   <div className="flex flex-col items-center gap-2">
                     <button onClick={() => setActiveSlotIdx(0)} className={`w-24 h-24 rounded-full border-4 overflow-hidden transition-all relative ${activeSlotIdx === 0 ? 'border-indigo-600 shadow-xl shadow-indigo-100 scale-110' : 'border-slate-100 opacity-60'}`}>
                        {duoSlots[0] ? <img src={duoSlots[0]} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-slate-100 flex items-center justify-center text-slate-300 font-bold text-xs">角色 A</div>}
                        {activeSlotIdx === 0 && <div className="absolute inset-0 bg-indigo-600/10 flex items-center justify-center"><span className="bg-indigo-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">编辑中</span></div>}
                     </button>
                     <span className="text-[10px] font-black text-slate-400 uppercase">角色 A</span>
                   </div>
                   <div className="text-2xl text-slate-300">X</div>
                   <div className="flex flex-col items-center gap-2">
                     <button onClick={() => setActiveSlotIdx(1)} className={`w-24 h-24 rounded-full border-4 overflow-hidden transition-all relative ${activeSlotIdx === 1 ? 'border-indigo-600 shadow-xl shadow-indigo-100 scale-110' : 'border-slate-100 opacity-60'}`}>
                        {duoSlots[1] ? <img src={duoSlots[1]} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-slate-100 flex items-center justify-center text-slate-300 font-bold text-xs">角色 B</div>}
                        {activeSlotIdx === 1 && <div className="absolute inset-0 bg-indigo-600/10 flex items-center justify-center"><span className="bg-indigo-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold">编辑中</span></div>}
                     </button>
                     <span className="text-[10px] font-black text-slate-400 uppercase">角色 B</span>
                   </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-[10px] font-black text-slate-400 uppercase px-1">合辑库素材</h4>
                  <div className="flex gap-3 overflow-x-auto pb-4 no-scrollbar">
                    <div className="relative shrink-0 group">
                      <input type="file" accept="image/*" onChange={handleUploadToActiveSlot} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                      <div className="w-14 h-14 rounded-2xl border-2 border-dashed border-slate-200 flex items-center justify-center text-slate-400 hover:border-indigo-400 hover:text-indigo-400 transition-all bg-white">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                      </div>
                    </div>
                    {gallery.map((img, idx) => (
                      <button key={idx} onClick={() => selectForSlot(img)} className={`w-14 h-14 rounded-2xl border-2 shrink-0 overflow-hidden transition-all bg-white ${duoSlots.includes(img) ? 'border-indigo-600 ring-2 ring-indigo-50' : 'border-slate-100 hover:border-slate-300'}`}>
                        <img src={img} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
                {(!duoSlots[0] || !duoSlots[1]) && <p className="text-[11px] text-amber-600 bg-amber-50 p-2 rounded-xl text-center font-bold">⚠️ 请在上方合辑库中点选图像填满 A、B 两个槽位</p>}
              </section>
            )}

            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <button onClick={() => setState(AppState.EDITING)} className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold">返回修改构图</button>
              <button onClick={handleStartGeneration} disabled={isDoublePose(selectedPose) && (!duoSlots[0] || !duoSlots[1])} className="flex-[2] py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-xl disabled:bg-slate-300 disabled:shadow-none transition-all">确认并生成</button>
            </div>
          </div>
        )}

        {state === AppState.GENERATING && (
          <div className="flex flex-col items-center space-y-10 py-16 text-center animate-in fade-in duration-500">
             <div className="relative w-40 h-40">
              <div className="absolute inset-0 border-8 border-indigo-50 rounded-full"></div>
              <div className="absolute inset-0 border-8 border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center"><div className="text-4xl animate-bounce">📽️</div></div>
            </div>
            <div className="space-y-4">
              <h3 className="text-2xl font-black text-slate-800">正在刻画幻影...</h3>
              <p className="text-slate-500 text-sm italic">AI 正在精准还原角色细节与互动...</p>
            </div>
          </div>
        )}

        {state === AppState.SUCCESS && (resultImage || gallery.length > 0) && (
          <div className="w-full space-y-8 animate-in zoom-in-95 duration-700">
            <div className="flex justify-center mb-2">
              <div className="inline-flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200 shadow-inner">
                {resultImage && <button onClick={() => setShowPolaroid(false)} className={`px-6 py-2 rounded-xl text-xs font-bold transition-all ${!showPolaroid ? 'bg-white shadow-md text-indigo-600' : 'text-slate-500'}`}>单图预览</button>}
                <button onClick={() => setShowPolaroid(true)} className={`px-6 py-2 rounded-xl text-xs font-bold transition-all ${showPolaroid || !resultImage ? 'bg-white shadow-md text-indigo-600' : 'text-slate-500'}`}>拼图合辑</button>
              </div>
            </div>

            {!showPolaroid && resultImage ? (
              <div className="space-y-6">
                <div className="bg-white p-3 rounded-[2.5rem] shadow-2xl ring-1 ring-slate-100 mx-auto max-w-[320px]">
                  <img src={resultImage} alt="Result" className="w-full aspect-[3/4] object-cover rounded-[2rem]" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                   <button onClick={downloadImage} className="py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-lg">下载此图</button>
                   <button onClick={() => setState(AppState.SELECT_THEME)} className="py-4 bg-white text-indigo-600 border-2 border-indigo-100 rounded-2xl font-bold">更换动作</button>
                </div>
              </div>
            ) : (
              <PolaroidStrip images={gallery} onDownload={setPolaroidBlob} />
            )}
            
            <div className="flex flex-col gap-4">
              {showPolaroid && <button onClick={downloadImage} className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold shadow-xl">保存完整合辑拼图</button>}
              <div className="grid grid-cols-2 gap-4">
                <button onClick={startNewCharacter} className="py-4 bg-white text-indigo-600 border-2 border-indigo-100 rounded-2xl font-bold hover:bg-indigo-50 transition-all flex items-center justify-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" /></svg>
                  创作新角色
                </button>
                <div className="relative">
                  <input type="file" accept="image/*" multiple onChange={handleImportImages} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                  <button className="w-full h-full py-4 bg-white text-slate-500 border-2 border-slate-100 rounded-2xl font-bold flex items-center justify-center gap-2"><svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>导入合辑素材</button>
                </div>
              </div>
            </div>
            <button onClick={reset} className="w-full py-3 text-slate-400 text-[10px] font-bold tracking-widest uppercase hover:text-slate-600">清除所有数据并退出</button>
          </div>
        )}

        {error && (
          <div className="fixed bottom-10 left-1/2 -translate-x-1/2 w-full max-w-xs p-4 bg-white border border-rose-100 rounded-2xl shadow-2xl z-50 animate-in slide-in-from-bottom-4 flex flex-col gap-3">
             <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-rose-50 flex items-center justify-center text-rose-500 shrink-0"><svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-10a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg></div>
                <div className="text-left"><p className="text-xs font-bold text-slate-800">提示</p><p className="text-[10px] text-slate-500 leading-tight mt-0.5">{error.message}</p></div>
             </div>
             {error.isQuota && <button onClick={handleOpenSelectKey} className="w-full py-2 bg-slate-900 text-white text-[10px] font-bold rounded-lg transition-colors">更换 API 密钥</button>}
             <button onClick={() => setError(null)} className="absolute top-2 right-2 text-slate-300 hover:text-slate-500"><svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg></button>
          </div>
        )}
      </main>

      <footer className="py-8 text-center border-t border-slate-100"><p className="text-slate-400 text-[10px] tracking-widest font-bold uppercase">燕云幻影 · Cinematic Duo Creator • Gemini Advanced</p></footer>
    </div>
  );
};

export default App;
