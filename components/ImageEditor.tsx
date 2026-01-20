
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ImagePosition } from '../types';

interface ImageEditorProps {
  imageSrc: string;
  onConfirm: (processedBase64: string) => void;
  onCancel: () => void;
}

const ImageEditor: React.FC<ImageEditorProps> = ({ imageSrc, onConfirm, onCancel }) => {
  const [pos, setPos] = useState<ImagePosition>({ x: 0, y: 0, scale: 1 });
  const [isDragging, setIsDragging] = useState(false);
  const [startDrag, setStartDrag] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleMouseDown = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDragging(true);
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    setStartDrag({ x: clientX - pos.x, y: clientY - pos.y });
  };

  const handleMouseMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isDragging) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as MouseEvent).clientY;
    setPos(prev => ({
      ...prev,
      x: clientX - startDrag.x,
      y: clientY - startDrag.y
    }));
  }, [isDragging, startDrag]);

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleMouseMove);
      window.addEventListener('touchend', handleMouseUp);
    } else {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleMouseMove);
      window.removeEventListener('touchend', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleMouseMove);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, [isDragging, handleMouseMove]);

  const handleZoom = (delta: number) => {
    setPos(prev => ({
      ...prev,
      scale: Math.max(0.1, Math.min(5, prev.scale + delta))
    }));
  };

  const captureFrame = () => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.src = imageSrc;
    img.onload = () => {
      canvas.width = 1200;
      canvas.height = 1600; // High res 3:4

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const containerRect = container.getBoundingClientRect();
      const scaleX = canvas.width / containerRect.width;
      const scaleY = canvas.height / containerRect.height;

      ctx.save();
      ctx.translate(canvas.width / 2 + pos.x * scaleX, canvas.height / 2 + pos.y * scaleY);
      ctx.scale(pos.scale, pos.scale);
      
      const drawWidth = canvas.width;
      const drawHeight = (img.height / img.width) * canvas.width;
      
      ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
      ctx.restore();

      onConfirm(canvas.toDataURL('image/jpeg', 0.95));
    };
  };

  return (
    <div className="flex flex-col items-center w-full bg-white p-6 sm:p-8 rounded-[2.5rem] shadow-2xl animate-in slide-in-from-left-8 duration-500">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-black text-slate-800 tracking-tight">构图调整</h2>
        <p className="text-sm text-slate-500 mt-1">拖动人物，确保面部位于椭圆指引区</p>
      </div>
      
      <div 
        ref={containerRef}
        className="relative w-full aspect-[3/4] bg-slate-50 rounded-[2rem] overflow-hidden cursor-move touch-none border border-slate-100 shadow-inner"
        onMouseDown={handleMouseDown}
        onTouchStart={handleMouseDown}
      >
        <img 
          src={imageSrc} 
          className="absolute pointer-events-none origin-center"
          style={{
            transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px)) scale(${pos.scale})`,
            top: '50%',
            left: '50%',
            maxWidth: 'none',
            width: '100%'
          }}
          alt="Cropping"
        />
        
        {/* ID Photo Guide Overlay */}
        <div className="absolute inset-0 pointer-events-none border-[40px] border-black/20">
           <div className="w-full h-full flex items-center justify-center">
              {/* Head Silhouette Guide */}
              <div className="w-[60%] h-[55%] border-2 border-dashed border-white/60 rounded-[100px] mb-[10%] relative">
                 <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-[1px] bg-white/20"></div>
                 <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1px] h-full bg-white/20"></div>
              </div>
           </div>
        </div>
      </div>

      <div className="flex gap-3 mt-8 w-full">
        <button 
          onClick={() => handleZoom(-0.2)}
          className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 rounded-2xl font-bold transition-all"
        >
          缩小
        </button>
        <button 
          onClick={() => handleZoom(0.2)}
          className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 rounded-2xl font-bold transition-all"
        >
          放大
        </button>
      </div>

      <div className="flex gap-4 mt-6 w-full">
        <button 
          onClick={onCancel}
          className="flex-1 py-5 bg-white text-slate-500 border border-slate-100 rounded-2xl font-bold hover:bg-slate-50 transition-all"
        >
          取消
        </button>
        <button 
          onClick={captureFrame}
          className="flex-[2] py-5 bg-indigo-600 text-white rounded-2xl font-bold shadow-xl shadow-indigo-100 hover:bg-indigo-700 active:scale-[0.98] transition-all"
        >
          选好了，换装
        </button>
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};

export default ImageEditor;
