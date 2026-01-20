
import React, { useRef, useEffect, useState } from 'react';
import { StripLayout } from '../types';

interface PolaroidStripProps {
  images: string[];
  themeColor?: string;
  onDownload: (blob: Blob) => void;
}

const STRIP_THEMES = [
  { id: 'white', color: '#FFFFFF', textColor: '#1e293b', stickerColors: ['#fca5a5', '#fbbf24', '#60a5fa'] },
  { id: 'charcoal', color: '#1e293b', textColor: '#f8fafc', stickerColors: ['#fb7185', '#38bdf8', '#fbbf24'] },
  { id: 'soft-pink', color: '#fee2e2', textColor: '#991b1b', stickerColors: ['#f43f5e', '#ffffff', '#fbbf24'] },
  { id: 'lavender', color: '#ede9fe', textColor: '#5b21b6', stickerColors: ['#8b5cf6', '#ffffff', '#f472b6'] },
  { id: 'mint', color: '#ecfdf5', textColor: '#065f46', stickerColors: ['#10b981', '#ffffff', '#3b82f6'] },
];

const LAYOUTS: { id: StripLayout; label: string; icon: string; cols: number; rows: number }[] = [
  { id: '1X4', label: '1x4 竖版', icon: '🎞️', cols: 1, rows: 4 },
  { id: '2X2', label: '2x2 方格', icon: '🔲', cols: 2, rows: 2 },
  { id: '3X3', label: '3x3 九宫格', icon: '🕘', cols: 3, rows: 3 },
  { id: 'HEART', label: '心动合辑', icon: '❤️', cols: 5, rows: 5 },
];

const HEART_MAP = [
  [0, 1, 0, 1, 0],
  [1, 1, 1, 1, 1],
  [1, 1, 1, 1, 1],
  [0, 1, 1, 1, 0],
  [0, 0, 1, 0, 0],
];

// 动态计算心形布局中的有效槽位总数 (1s in HEART_MAP)
const HEART_TOTAL_SLOTS = HEART_MAP.flat().filter(v => v === 1).length;

const PolaroidStrip: React.FC<PolaroidStripProps> = ({ images, themeColor = '#FFFFFF', onDownload }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [renderedUrl, setRenderedUrl] = useState<string | null>(null);
  const [currentTheme, setCurrentTheme] = useState(STRIP_THEMES[0]);
  const [layoutId, setLayoutId] = useState<StripLayout>('1X4');
  const [slotMapping, setSlotMapping] = useState<number[]>([]);

  const activeLayout = LAYOUTS.find(l => l.id === layoutId)!;
  const totalSlots = layoutId === 'HEART' ? HEART_TOTAL_SLOTS : activeLayout.cols * activeLayout.rows;

  useEffect(() => {
    if (images.length === 0) return;
    const mapping = Array.from({ length: totalSlots }, (_, i) => i % images.length);
    setSlotMapping(mapping);
  }, [layoutId, images.length, totalSlots]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || images.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const loadImages = async () => {
      try {
        const loadedImages = await Promise.all(
          images.map(src => new Promise<HTMLImageElement | null>((resolve) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.src = src;
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
          }))
        );

        const validImages = loadedImages.filter((img): img is HTMLImageElement => img !== null);
        if (validImages.length === 0) return;

        const padding = 80;
        const spacing = 16;
        const photoWidth = layoutId === 'HEART' ? 250 : 500;
        const photoHeight = layoutId === 'HEART' ? 250 : 666;
        const bottomArea = 220;

        canvas.width = (photoWidth * activeLayout.cols) + (spacing * (activeLayout.cols - 1)) + (padding * 2);
        canvas.height = (photoHeight * activeLayout.rows) + (spacing * (activeLayout.rows - 1)) + (padding * 2) + bottomArea;

        // Background
        ctx.fillStyle = currentTheme.color;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        let slotCounter = 0;
        for (let r = 0; r < activeLayout.rows; r++) {
          for (let c = 0; c < activeLayout.cols; c++) {
            const isHeartActive = layoutId === 'HEART' ? HEART_MAP[r][c] === 1 : true;
            
            if (isHeartActive) {
              const mappingIdx = slotMapping[slotCounter];
              // Safety fallback: if slotMapping is too short, use module index
              const img = (mappingIdx !== undefined ? validImages[mappingIdx % validImages.length] : validImages[slotCounter % validImages.length]);

              if (!img) {
                slotCounter++;
                continue;
              }

              const xPos = padding + (c * (photoWidth + spacing));
              const yPos = padding + (r * (photoHeight + spacing));

              ctx.save();
              ctx.shadowBlur = 10;
              ctx.shadowColor = 'rgba(0,0,0,0.08)';
              
              if (layoutId === 'HEART') {
                 ctx.beginPath();
                 if (ctx.roundRect) {
                   ctx.roundRect(xPos, yPos, photoWidth, photoHeight, 8);
                 } else {
                   ctx.rect(xPos, yPos, photoWidth, photoHeight);
                 }
                 ctx.clip();

                 const imgAspect = img.width / img.height;
                 const targetAspect = photoWidth / photoHeight;

                 if (imgAspect > targetAspect) {
                   const drawWidth = photoHeight * imgAspect;
                   ctx.drawImage(img, xPos - (drawWidth - photoWidth) / 2, yPos, drawWidth, photoHeight);
                 } else {
                   const drawHeight = photoWidth / imgAspect;
                   ctx.drawImage(img, xPos, yPos - (drawHeight - photoHeight) / 2, photoWidth, drawHeight);
                 }
              } else {
                ctx.drawImage(img, xPos, yPos, photoWidth, photoHeight);
              }
              ctx.restore();
              
              ctx.strokeStyle = 'rgba(255,255,255,0.6)';
              ctx.lineWidth = 3;
              ctx.strokeRect(xPos, yPos, photoWidth, photoHeight);
              
              slotCounter++;
            }
          }
        }

        const drawHeart = (x: number, y: number, size: number, color: string, rotation: number) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rotation);
          ctx.beginPath();
          ctx.moveTo(0, size / 4);
          ctx.quadraticCurveTo(0, 0, size / 2, 0);
          ctx.quadraticCurveTo(size, 0, size, size / 2);
          ctx.quadraticCurveTo(size, size, 0, size * 1.5);
          ctx.quadraticCurveTo(-size, size, -size, size / 2);
          ctx.quadraticCurveTo(-size, 0, -size / 2, 0);
          ctx.quadraticCurveTo(0, 0, 0, size / 4);
          ctx.fillStyle = color;
          ctx.fill();
          ctx.restore();
        };

        const drawStar = (x: number, y: number, size: number, color: string, rotation: number) => {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rotation);
          ctx.beginPath();
          for (let i = 0; i < 5; i++) {
            ctx.lineTo(Math.cos((18 + i * 72) / 180 * Math.PI) * size, -Math.sin((18 + i * 72) / 180 * Math.PI) * size);
            ctx.lineTo(Math.cos((54 + i * 72) / 180 * Math.PI) * size / 2, -Math.sin((54 + i * 72) / 180 * Math.PI) * size / 2);
          }
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.fill();
          ctx.restore();
        };

        const stickerColors = currentTheme.stickerColors || ['#ff0000', '#00ff00', '#0000ff'];
        drawHeart(padding, canvas.height - bottomArea + 40, 25, stickerColors[0], -0.2);
        drawStar(canvas.width - padding, canvas.height - bottomArea + 40, 20, stickerColors[1], 0.3);

        ctx.fillStyle = currentTheme.textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        ctx.font = '900 72px "Noto Sans SC"';
        ctx.letterSpacing = '10px';
        ctx.fillText('WHERE WINDS MEET', canvas.width / 2, canvas.height - 120);
        
        ctx.font = 'bold 28px "Noto Sans SC"';
        ctx.globalAlpha = 0.4;
        ctx.letterSpacing = '4px';
        ctx.fillText(`PREMIUM FILM SERIES • ${activeLayout.label.toUpperCase()}`, canvas.width / 2, canvas.height - 65);
        ctx.globalAlpha = 1.0;

        const dataUrl = canvas.toDataURL('image/png');
        setRenderedUrl(dataUrl);

        // Explicitly handle the blob result from toBlob.
        canvas.toBlob((blob) => {
          if (blob) {
            onDownload(blob as Blob);
          }
        }, 'image/png');
      } catch (err) {
        console.error("Layout rendering error:", err);
      }
    };

    loadImages();
  }, [images, currentTheme, layoutId, slotMapping, totalSlots, activeLayout, onDownload]);

  const rotateImageInSlot = (slotIdx: number) => {
    setSlotMapping(prev => {
      // Create a copy and ensure it's at least as long as totalSlots
      // This prevents the bug where indices beyond the previous layout's size are unchangeable
      const next = Array.from({ length: Math.max(prev.length, totalSlots) }, (_, i) => 
        prev[i] !== undefined ? prev[i] : (i % images.length)
      );
      
      if (next[slotIdx] !== undefined) {
        next[slotIdx] = (next[slotIdx] + 1) % images.length;
      }
      return next;
    });
  };

  return (
    <div className="w-full flex flex-col items-center gap-6 animate-in fade-in duration-500">
      <div className="w-full space-y-4">
        <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200 shadow-inner overflow-x-auto no-scrollbar">
          {LAYOUTS.map(l => (
            <button
              key={l.id}
              onClick={() => setLayoutId(l.id)}
              className={`flex-1 min-w-[80px] py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${layoutId === l.id ? 'bg-white shadow-md text-indigo-600 scale-[1.02]' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <span>{l.icon}</span>
              <span className="whitespace-nowrap">{l.label}</span>
            </button>
          ))}
        </div>

        <div className="flex justify-center gap-3">
          {STRIP_THEMES.map(t => (
            <button
              key={t.id}
              onClick={() => setCurrentTheme(t)}
              className={`w-9 h-9 rounded-full border-2 transition-all ${currentTheme.id === t.id ? 'border-indigo-600 scale-110 shadow-lg' : 'border-transparent opacity-60 hover:opacity-100'}`}
              style={{ backgroundColor: t.color }}
            />
          ))}
        </div>
      </div>

      <div className="relative group max-w-[320px] w-full">
        {renderedUrl ? (
          <img src={renderedUrl} alt="Polaroid Strip" className="w-full h-auto rounded-lg shadow-2xl border border-slate-200" />
        ) : (
          <div className="aspect-[3/5] bg-slate-50 animate-pulse rounded-lg flex items-center justify-center">
            <span className="text-slate-300 font-bold uppercase tracking-widest text-xs">Generating Collage...</span>
          </div>
        )}
        
        <div className="mt-4 p-4 bg-white/60 backdrop-blur rounded-2xl border border-slate-100 text-center shadow-sm">
           <p className="text-[10px] text-indigo-600 font-black tracking-widest uppercase mb-1">Layout Interaction</p>
           <p className="text-[11px] text-slate-500">
             点击下方对应的色块可切换该位置显示的图片
           </p>
        </div>
      </div>

      <div 
        className="grid gap-1.5 bg-slate-100/50 p-2 rounded-2xl shadow-inner"
        style={{ 
          gridTemplateColumns: `repeat(${activeLayout.cols}, 1fr)`,
          width: '200px'
        }}
      >
        {layoutId === 'HEART' ? (
           HEART_MAP.flat().map((active, i) => {
             if (!active) return <div key={i} className="aspect-square opacity-0 pointer-events-none" />;
             const currentSlotIdx = HEART_MAP.flat().slice(0, i).filter(v => v === 1).length;
             const imgIdx = slotMapping[currentSlotIdx] ?? (currentSlotIdx % images.length);
             const imgSrc = images[imgIdx];
             return (
              <div 
                key={i} 
                onClick={() => rotateImageInSlot(currentSlotIdx)}
                className="aspect-square bg-white cursor-pointer hover:ring-2 ring-indigo-500 overflow-hidden rounded-md transition-all relative group shadow-sm"
              >
                {imgSrc && <img src={imgSrc} className="w-full h-full object-cover" />}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 flex items-center justify-center">
                  <span className="text-white opacity-0 group-hover:opacity-100 text-[10px]">🔄</span>
                </div>
              </div>
             );
           })
        ) : (
          Array.from({ length: totalSlots }).map((_, i) => {
            const imgIdx = slotMapping[i] ?? (i % images.length);
            const imgSrc = images[imgIdx];
            return (
              <div 
                key={i} 
                onClick={() => rotateImageInSlot(i)}
                className="aspect-[3/4] bg-white cursor-pointer hover:ring-2 ring-indigo-500 overflow-hidden rounded-md transition-all relative group shadow-sm"
              >
                {imgSrc && <img src={imgSrc} className="w-full h-full object-cover" />}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 flex items-center justify-center">
                  <span className="text-white opacity-0 group-hover:opacity-100 text-[10px]">🔄</span>
                </div>
              </div>
            );
          })
        )}
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};

export default PolaroidStrip;
