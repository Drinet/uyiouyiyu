import { useRef, useState, useEffect } from 'react';
import { Download, Trash2, Pencil, Eraser, Square, Circle, Minus, Plus, ChevronLeft, ChevronRight, X, Undo, Redo, ChevronDown, Upload, MousePointer, Eye, EyeOff, Lock, Unlock, Grid3x3, Type, Layers, PaintBucket } from 'lucide-react';

interface CanvasPage {
  pageNumber: number;
  imageData: string;
  pageName: string;
  layers: Layer[];
}

interface AdvancedSketchCanvasProps {
  packageType: 'basic' | 'standard';
  onPagesChange: (pages: CanvasPage[]) => void;
  initialPages?: CanvasPage[];
}

interface DrawingObject {
  id: string;
  type: 'path' | 'shape' | 'text' | 'image';
  layerId: string;
  data: any;
  selected: boolean;
  bounds?: { x: number; y: number; width: number; height: number };
  rotation?: number;
}

interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  objects: DrawingObject[];
}

interface ContextMenu {
  x: number;
  y: number;
  type: 'layer' | 'selection';
  layerId?: string;
}

export function AdvancedSketchCanvas({ packageType, onPagesChange, initialPages }: AdvancedSketchCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const textInputRef = useRef<HTMLTextAreaElement>(null);

  const [isDrawing, setIsDrawing] = useState(false);
  const [context, setContext] = useState<CanvasRenderingContext2D | null>(null);
  const [overlayContext, setOverlayContext] = useState<CanvasRenderingContext2D | null>(null);

  const [tool, setTool] = useState<'pen' | 'eraser' | 'fill' | 'select' | 'shapes' | 'text' | 'upload' | 'grid'>('pen');
  const [shapeType, setShapeType] = useState<'rectangle' | 'circle' | 'line'>('rectangle');

  const [color, setColor] = useState('#0FB9B1');
  const [customColor, setCustomColor] = useState('#0FB9B1');
  const [lineWidth, setLineWidth] = useState(4);
  const [eraserSize, setEraserSize] = useState(12);
  const [fillOpacity, setFillOpacity] = useState(80);
  const [fillTolerance, setFillTolerance] = useState(10);

  const [showGrid, setShowGrid] = useState(false);
  const [gridSnap, setGridSnap] = useState(true);
  const GRID_SIZE = 40;

  const [layers, setLayers] = useState<Layer[]>([
    { id: 'layer-1', name: 'Layer 1', visible: true, locked: false, objects: [] }
  ]);
  const [selectedLayerId, setSelectedLayerId] = useState<string>('layer-1');
  const [showLayersPanel, setShowLayersPanel] = useState(true);

  const [textSize, setTextSize] = useState(16);
  const [textBold, setTextBold] = useState(false);
  const [textItalic, setTextItalic] = useState(false);
  const [textFont, setTextFont] = useState('Arial');
  const [textLetterSpacing, setTextLetterSpacing] = useState(0);
  const [textShadow, setTextShadow] = useState(false);
  const [textShadowBlur, setTextShadowBlur] = useState(4);
  const [textShadowOffsetX, setTextShadowOffsetX] = useState(2);
  const [textShadowOffsetY, setTextShadowOffsetY] = useState(2);
  const [textShadowColor, setTextShadowColor] = useState('#000000');
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [textInput, setTextInput] = useState('');
  const [textPosition, setTextPosition] = useState<{ x: number; y: number } | null>(null);

  const [canvasHeight, setCanvasHeight] = useState(600);
  const [history, setHistory] = useState<Layer[][]>([]);
  const [historyStep, setHistoryStep] = useState(-1);

  const [startPos, setStartPos] = useState<{ x: number; y: number } | null>(null);
  const [currentPath, setCurrentPath] = useState<{ x: number; y: number }[]>([]);
  const [shiftPressed, setShiftPressed] = useState(false);

  const [showShapesDropdown, setShowShapesDropdown] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [pages, setPages] = useState<CanvasPage[]>(
    initialPages && initialPages.length > 0
      ? initialPages
      : [{
          pageNumber: 1,
          imageData: '',
          pageName: 'Front Page',
          layers: [{ id: 'layer-1', name: 'Layer 1', visible: true, locked: false, objects: [] }]
        }]
  );
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const MAX_STANDARD_PAGES = 7;

  const [selectedObjects, setSelectedObjects] = useState<string[]>([]);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionBox, setSelectionBox] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [resizeHandle, setResizeHandle] = useState<'tl' | 'tr' | 'bl' | 'br' | 'rotate' | null>(null);
  const [isResizing, setIsResizing] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [initialBounds, setInitialBounds] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [initialRotation, setInitialRotation] = useState(0);
  const [rotationCenter, setRotationCenter] = useState<{ x: number; y: number } | null>(null);

  const [contextMenu, setContextMenu] = useState<ContextMenu | null>(null);
  const redrawRequestRef = useRef<number | null>(null);

  const colors = [
    { name: 'Teal', value: '#0FB9B1' },
    { name: 'Navy', value: '#1e3a5f' },
    { name: 'Orange', value: '#fb923c' },
    { name: 'Black', value: '#000000' },
    { name: 'Gray', value: '#6b7280' },
    { name: 'Red', value: '#ef4444' },
    { name: 'Blue', value: '#3b82f6' },
    { name: 'Green', value: '#10b981' },
    { name: 'Yellow', value: '#fbbf24' },
    { name: 'Pink', value: '#ec4899' },
    { name: 'White', value: '#ffffff' },
  ];

  useEffect(() => {
    if (pages[currentPageIndex]) {
      const pageLayers = pages[currentPageIndex].layers;
      if (pageLayers && pageLayers.length > 0) {
        setLayers(pageLayers);
        setSelectedLayerId(pageLayers[0].id);
      } else {
        const defaultLayers = [{ id: 'layer-1', name: 'Layer 1', visible: true, locked: false, objects: [] }];
        setLayers(defaultLayers);
        setSelectedLayerId('layer-1');
        const updatedPages = [...pages];
        updatedPages[currentPageIndex].layers = defaultLayers;
        setPages(updatedPages);
        onPagesChange(updatedPages);
      }
    }
  }, [currentPageIndex]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftPressed(true);
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z') { e.preventDefault(); undo(); }
        if (e.key === 'y') { e.preventDefault(); redo(); }
      }
      if (e.key === 'Delete' && selectedObjects.length > 0) {
        deleteSelectedObjects();
      }
      if (e.key === 'e' || e.key === 'E') { if (!editingTextId) setTool('eraser'); }
      if (e.key === 'f' || e.key === 'F') { if (!editingTextId) setTool('fill'); }
      if (e.key === 's' || e.key === 'S') { if (!editingTextId) setTool('select'); }
      if (e.key === 'q' || e.key === 'Q') { if (!editingTextId) setTool('shapes'); }
      if (e.key === 't' || e.key === 'T') { if (!editingTextId) setTool('text'); }
      if (e.key === 'u' || e.key === 'U') { if (!editingTextId) setTool('upload'); }
      if (e.key === 'g' || e.key === 'G') { if (!editingTextId) { setShowGrid(prev => !prev); } }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setShiftPressed(false);
    };
    const handleClick = () => {
      setContextMenu(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('click', handleClick);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('click', handleClick);
    };
  }, [editingTextId, selectedObjects]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!canvas || !overlayCanvas) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const overlayCtx = overlayCanvas.getContext('2d');
    if (!ctx || !overlayCtx) return;

    canvas.width = canvas.offsetWidth;
    canvas.height = canvasHeight;
    overlayCanvas.width = canvas.offsetWidth;
    overlayCanvas.height = canvasHeight;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    overlayCtx.lineCap = 'round';
    overlayCtx.lineJoin = 'round';

    setContext(ctx);
    setOverlayContext(overlayCtx);

    if (pages[currentPageIndex]?.imageData) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0);
      };
      img.src = pages[currentPageIndex].imageData;
    }

    redrawCanvas();
  }, [canvasHeight, currentPageIndex]);

  useEffect(() => {
    redrawCanvas();
  }, [layers]);

  useEffect(() => {
    drawGrid();
  }, [showGrid, overlayContext, canvasHeight]);

  const saveToHistory = () => {
    const newHistory = history.slice(0, historyStep + 1);
    const layersCopy = JSON.parse(JSON.stringify(layers));
    newHistory.push(layersCopy);
    if (newHistory.length > 50) {
      newHistory.shift();
    } else {
      setHistoryStep(prev => prev + 1);
    }
    setHistory(newHistory);
  };

  const undo = () => {
    if (historyStep > 0) {
      const newStep = historyStep - 1;
      setHistoryStep(newStep);
      const restoredLayers = JSON.parse(JSON.stringify(history[newStep]));
      setLayers(restoredLayers);
      updatePageLayers(restoredLayers);
    }
  };

  const redo = () => {
    if (historyStep < history.length - 1) {
      const newStep = historyStep + 1;
      setHistoryStep(newStep);
      const restoredLayers = JSON.parse(JSON.stringify(history[newStep]));
      setLayers(restoredLayers);
      updatePageLayers(restoredLayers);
    }
  };

  const updatePageLayers = (newLayers: Layer[]) => {
    const updatedPages = [...pages];
    updatedPages[currentPageIndex].layers = newLayers;
    setPages(updatedPages);
    onPagesChange(updatedPages);
  };

  const snapToGrid = (x: number, y: number) => {
    if (!showGrid || !gridSnap) return { x, y };
    return {
      x: Math.round(x / GRID_SIZE) * GRID_SIZE,
      y: Math.round(y / GRID_SIZE) * GRID_SIZE,
    };
  };

  const addWiggle = (x: number, y: number) => {
    return {
      x: x + (Math.random() - 0.5) * 2,
      y: y + (Math.random() - 0.5) * 2,
    };
  };

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    return { x, y };
  };

  const redrawCanvas = () => {
    if (redrawRequestRef.current) {
      cancelAnimationFrame(redrawRequestRef.current);
    }

    redrawRequestRef.current = requestAnimationFrame(() => {
      const canvas = canvasRef.current;
      if (!canvas || !context) return;

      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);

      layers.forEach(layer => {
        if (!layer.visible) return;
        layer.objects.forEach(obj => {
          drawObject(obj, context);
        });
      });

      saveCurrentPage();
      redrawRequestRef.current = null;
    });
  };

  const drawObject = (obj: DrawingObject, ctx: CanvasRenderingContext2D) => {
    ctx.save();

    if (obj.type === 'path') {
      ctx.globalCompositeOperation = obj.data.isEraser ? 'destination-out' : 'source-over';

      // Handle fill objects differently
      if (obj.data.isFill) {
        ctx.globalAlpha = (obj.data.fillOpacity || 100) / 100;
        ctx.fillStyle = obj.data.color;
        obj.data.points.forEach((point: { x: number; y: number }) => {
          ctx.fillRect(point.x, point.y, 1, 1);
        });
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = obj.data.color;
        ctx.lineWidth = obj.data.lineWidth;
        ctx.beginPath();
        obj.data.points.forEach((point: { x: number; y: number }, index: number) => {
          if (index === 0) {
            ctx.moveTo(point.x, point.y);
          } else {
            ctx.lineTo(point.x, point.y);
          }
        });
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
    } else if (obj.type === 'shape') {
      ctx.strokeStyle = obj.data.color;
      ctx.lineWidth = obj.data.lineWidth;

      if (obj.rotation) {
        const bounds = obj.bounds || calculateBounds(obj);
        const centerX = bounds.x + bounds.width / 2;
        const centerY = bounds.y + bounds.height / 2;
        ctx.translate(centerX, centerY);
        ctx.rotate((obj.rotation * Math.PI) / 180);
        ctx.translate(-centerX, -centerY);
      }

      ctx.beginPath();
      if (obj.data.shapeType === 'rectangle') {
        ctx.strokeRect(obj.data.x, obj.data.y, obj.data.width, obj.data.height);
      } else if (obj.data.shapeType === 'circle') {
        ctx.arc(obj.data.x, obj.data.y, obj.data.radius, 0, 2 * Math.PI);
        ctx.stroke();
      } else if (obj.data.shapeType === 'line') {
        ctx.moveTo(obj.data.x1, obj.data.y1);
        ctx.lineTo(obj.data.x2, obj.data.y2);
        ctx.stroke();
      }
    } else if (obj.type === 'text') {
      ctx.font = `${obj.data.italic ? 'italic ' : ''}${obj.data.bold ? 'bold ' : ''}${obj.data.size}px ${obj.data.font || 'Arial'}`;
      ctx.fillStyle = obj.data.color;
      if (obj.data.letterSpacing) {
        ctx.letterSpacing = `${obj.data.letterSpacing}px`;
      }
      if (obj.data.shadow) {
        ctx.shadowColor = obj.data.shadowColor || '#000000';
        ctx.shadowBlur = obj.data.shadowBlur || 4;
        ctx.shadowOffsetX = obj.data.shadowOffsetX || 2;
        ctx.shadowOffsetY = obj.data.shadowOffsetY || 2;
      }

      if (obj.rotation) {
        ctx.translate(obj.data.x, obj.data.y);
        ctx.rotate((obj.rotation * Math.PI) / 180);
        ctx.fillText(obj.data.text, 0, 0);
      } else {
        ctx.fillText(obj.data.text, obj.data.x, obj.data.y);
      }

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.letterSpacing = '0px';
    } else if (obj.type === 'image' && obj.data.imageData && obj.data.loadedImage) {
      const img = obj.data.loadedImage;
      const centerX = obj.data.x + obj.data.width / 2;
      const centerY = obj.data.y + obj.data.height / 2;

      if (obj.rotation) {
        ctx.translate(centerX, centerY);
        ctx.rotate((obj.rotation * Math.PI) / 180);
        ctx.translate(-centerX, -centerY);
      }

      ctx.drawImage(img, obj.data.x, obj.data.y, obj.data.width, obj.data.height);
    }

    if (obj.selected && obj.bounds) {
      const bounds = obj.bounds;
      const centerX = bounds.x + bounds.width / 2;
      const centerY = bounds.y + bounds.height / 2;

      ctx.setLineDash([]);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
      ctx.setLineDash([]);

      const handleSize = 10;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2;

      ctx.fillRect(bounds.x - handleSize/2, bounds.y - handleSize/2, handleSize, handleSize);
      ctx.strokeRect(bounds.x - handleSize/2, bounds.y - handleSize/2, handleSize, handleSize);

      ctx.fillRect(bounds.x + bounds.width - handleSize/2, bounds.y - handleSize/2, handleSize, handleSize);
      ctx.strokeRect(bounds.x + bounds.width - handleSize/2, bounds.y - handleSize/2, handleSize, handleSize);

      ctx.fillRect(bounds.x - handleSize/2, bounds.y + bounds.height - handleSize/2, handleSize, handleSize);
      ctx.strokeRect(bounds.x - handleSize/2, bounds.y + bounds.height - handleSize/2, handleSize, handleSize);

      ctx.fillRect(bounds.x + bounds.width - handleSize/2, bounds.y + bounds.height - handleSize/2, handleSize, handleSize);
      ctx.strokeRect(bounds.x + bounds.width - handleSize/2, bounds.y + bounds.height - handleSize/2, handleSize, handleSize);

      const rotateCenterX = centerX;
      const rotateY = bounds.y - 25;
      ctx.beginPath();
      ctx.moveTo(rotateCenterX, bounds.y);
      ctx.lineTo(rotateCenterX, rotateY + 5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rotateCenterX, rotateY, 6, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  };

  const calculateBounds = (obj: DrawingObject) => {
    if (obj.type === 'path') {
      const points = obj.data.points;
      if (points.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
      const xs = points.map((p: { x: number; y: number }) => p.x);
      const ys = points.map((p: { x: number; y: number }) => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    } else if (obj.type === 'shape') {
      if (obj.data.shapeType === 'rectangle') {
        return {
          x: Math.min(obj.data.x, obj.data.x + obj.data.width),
          y: Math.min(obj.data.y, obj.data.y + obj.data.height),
          width: Math.abs(obj.data.width),
          height: Math.abs(obj.data.height)
        };
      } else if (obj.data.shapeType === 'circle') {
        return {
          x: obj.data.x - obj.data.radius,
          y: obj.data.y - obj.data.radius,
          width: obj.data.radius * 2,
          height: obj.data.radius * 2
        };
      } else if (obj.data.shapeType === 'line') {
        const minX = Math.min(obj.data.x1, obj.data.x2);
        const maxX = Math.max(obj.data.x1, obj.data.x2);
        const minY = Math.min(obj.data.y1, obj.data.y2);
        const maxY = Math.max(obj.data.y1, obj.data.y2);
        return { x: minX, y: minY, width: maxX - minX || 5, height: maxY - minY || 5 };
      }
    } else if (obj.type === 'text') {
      const width = obj.data.text.length * obj.data.size * 0.6;
      const height = obj.data.size;
      return { x: obj.data.x, y: obj.data.y - height, width, height };
    } else if (obj.type === 'image') {
      return { x: obj.data.x, y: obj.data.y, width: obj.data.width, height: obj.data.height };
    }
    return { x: 0, y: 0, width: 0, height: 0 };
  };

  const floodFill = (x: number, y: number, fillColor: string) => {
    const canvas = canvasRef.current;
    if (!canvas || !context) return;

    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    const startPos = (Math.floor(y) * canvas.width + Math.floor(x)) * 4;

    const startR = pixels[startPos];
    const startG = pixels[startPos + 1];
    const startB = pixels[startPos + 2];
    const startA = pixels[startPos + 3];

    const fillR = parseInt(fillColor.slice(1, 3), 16);
    const fillG = parseInt(fillColor.slice(3, 5), 16);
    const fillB = parseInt(fillColor.slice(5, 7), 16);
    const fillA = Math.round((fillOpacity / 100) * 255);

    if (startR === fillR && startG === fillG && startB === fillB && startA === fillA) return;

    const tolerance = fillTolerance / 100 * 255;
    const matches = (r: number, g: number, b: number, a: number) => {
      return Math.abs(r - startR) <= tolerance &&
             Math.abs(g - startG) <= tolerance &&
             Math.abs(b - startB) <= tolerance &&
             Math.abs(a - startA) <= tolerance;
    };

    const stack: [number, number][] = [[Math.floor(x), Math.floor(y)]];
    const visited = new Set<string>();
    const fillPoints: { x: number; y: number }[] = [];

    while (stack.length > 0) {
      const [currentX, currentY] = stack.pop()!;
      const key = `${currentX},${currentY}`;
      if (visited.has(key)) continue;
      if (currentX < 0 || currentX >= canvas.width || currentY < 0 || currentY >= canvas.height) continue;

      const pos = (currentY * canvas.width + currentX) * 4;
      const r = pixels[pos];
      const g = pixels[pos + 1];
      const b = pixels[pos + 2];
      const a = pixels[pos + 3];

      if (!matches(r, g, b, a)) continue;

      visited.add(key);
      pixels[pos] = fillR;
      pixels[pos + 1] = fillG;
      pixels[pos + 2] = fillB;
      pixels[pos + 3] = fillA;
      fillPoints.push({ x: currentX, y: currentY });

      stack.push([currentX + 1, currentY]);
      stack.push([currentX - 1, currentY]);
      stack.push([currentX, currentY + 1]);
      stack.push([currentX, currentY - 1]);
    }

    context.putImageData(imageData, 0, 0);

    // Create a fill object to preserve the fill in the layer system
    if (fillPoints.length > 0) {
      const newObject: DrawingObject = {
        id: `obj-${Date.now()}-${Math.random()}`,
        type: 'path',
        layerId: selectedLayerId,
        data: {
          points: fillPoints,
          color: fillColor,
          lineWidth: 1,
          isEraser: false,
          isFill: true,
          fillOpacity
        },
        selected: false
      };
      newObject.bounds = calculateBounds(newObject);
      addObjectToLayer(newObject);
    }
  };

  const drawGrid = () => {
    const overlayCanvas = overlayCanvasRef.current;
    if (!overlayCanvas || !overlayContext) return;

    overlayContext.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

    if (!showGrid) return;

    overlayContext.strokeStyle = '#E5E7EB';
    overlayContext.lineWidth = 1;
    for (let x = 0; x <= overlayCanvas.width; x += GRID_SIZE) {
      overlayContext.beginPath();
      overlayContext.moveTo(x, 0);
      overlayContext.lineTo(x, overlayCanvas.height);
      overlayContext.stroke();
    }
    for (let y = 0; y <= overlayCanvas.height; y += GRID_SIZE) {
      overlayContext.beginPath();
      overlayContext.moveTo(0, y);
      overlayContext.lineTo(overlayCanvas.width, y);
      overlayContext.stroke();
    }

    if (selectionBox) {
      overlayContext.strokeStyle = '#3b82f6';
      overlayContext.lineWidth = 2;
      overlayContext.setLineDash([5, 5]);
      overlayContext.strokeRect(selectionBox.x, selectionBox.y, selectionBox.width, selectionBox.height);
      overlayContext.setLineDash([]);
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!context || !canvasRef.current) return;
    e.preventDefault();
    const { x, y } = getCoordinates(e);

    const currentLayer = layers.find(l => l.id === selectedLayerId);
    if (currentLayer?.locked) return;

    if (tool === 'fill') {
      floodFill(x, y, color);
      saveToHistory();
      return;
    }

    if (tool === 'text') {
      setTextPosition({ x, y });
      setEditingTextId('new');
      setTextInput('');
      setTimeout(() => textInputRef.current?.focus(), 0);
      return;
    }

    if (tool === 'select') {
      for (const selectedId of selectedObjects) {
        const selectedObj = layers.flatMap(l => l.objects).find(obj => obj.id === selectedId);
        if (selectedObj) {
          const bounds = selectedObj.bounds || calculateBounds(selectedObj);
          const handle = getResizeHandle(x, y, bounds, selectedObj.rotation);
          if (handle) {
            if (handle === 'rotate') {
              setIsRotating(true);
              setResizeHandle('rotate');
              const centerX = bounds.x + bounds.width / 2;
              const centerY = bounds.y + bounds.height / 2;
              setRotationCenter({ x: centerX, y: centerY });
              setInitialRotation(selectedObj.rotation || 0);
              setDragStart({ x, y });
              return;
            } else {
              setIsResizing(true);
              setResizeHandle(handle);
              setInitialBounds(bounds);
              setDragStart({ x, y });
              return;
            }
          }
        }
      }

      const clickedObject = findObjectAtPoint(x, y);
      if (clickedObject) {
        if (!selectedObjects.includes(clickedObject.id)) {
          setSelectedObjects([clickedObject.id]);
          updateObjectSelection([clickedObject.id]);
        }
        setIsDragging(true);
        setDragStart({ x, y });
        return;
      } else {
        setSelectedObjects([]);
        updateObjectSelection([]);
        setIsSelecting(true);
        setSelectionBox({ x, y, width: 0, height: 0 });
        setDragStart({ x, y });
      }
      return;
    }

    setIsDrawing(true);

    if (tool === 'pen') {
      const wiggled = addWiggle(x, y);
      setCurrentPath([wiggled]);
    } else if (tool === 'eraser') {
      setCurrentPath([{ x, y }]);
    } else {
      const snapped = snapToGrid(x, y);
      setStartPos(snapped);
    }
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!context || !canvasRef.current) return;
    e.preventDefault();
    const { x, y } = getCoordinates(e);

    if (tool === 'select') {
      if (isRotating && rotationCenter && dragStart) {
        rotateSelectedObject(x, y);
        return;
      } else if (isResizing && resizeHandle && resizeHandle !== 'rotate' && dragStart) {
        resizeSelectedObject(resizeHandle, x, y);
        return;
      } else if (isDragging && dragStart) {
        const dx = x - dragStart.x;
        const dy = y - dragStart.y;
        moveSelectedObjects(dx, dy);
        setDragStart({ x, y });
        return;
      } else if (isSelecting && dragStart) {
        const width = x - dragStart.x;
        const height = y - dragStart.y;
        setSelectionBox({ x: dragStart.x, y: dragStart.y, width, height });
        drawGrid();
        return;
      }
    }

    if (!isDrawing) return;

    if (tool === 'pen') {
      const wiggled = addWiggle(x, y);
      setCurrentPath(prev => [...prev, wiggled]);
      context.globalCompositeOperation = 'source-over';
      context.strokeStyle = color;
      context.lineWidth = lineWidth;
      context.beginPath();
      if (currentPath.length > 0) {
        context.moveTo(currentPath[currentPath.length - 1].x, currentPath[currentPath.length - 1].y);
      }
      context.lineTo(wiggled.x, wiggled.y);
      context.stroke();
    } else if (tool === 'eraser') {
      setCurrentPath(prev => [...prev, { x, y }]);
      context.globalCompositeOperation = 'destination-out';
      context.lineWidth = eraserSize;
      context.beginPath();
      if (currentPath.length > 0) {
        context.moveTo(currentPath[currentPath.length - 1].x, currentPath[currentPath.length - 1].y);
      }
      context.lineTo(x, y);
      context.stroke();
    } else if (startPos) {
      redrawCanvas();
      let endPos = shiftPressed ? startPos : { x, y };
      context.strokeStyle = color;
      context.lineWidth = lineWidth;
      context.beginPath();
      if (shapeType === 'line') {
        context.moveTo(startPos.x, startPos.y);
        context.lineTo(endPos.x, endPos.y);
        context.stroke();
      } else if (shapeType === 'rectangle') {
        const width = endPos.x - startPos.x;
        const height = endPos.y - startPos.y;
        context.strokeRect(startPos.x, startPos.y, width, height);
      } else if (shapeType === 'circle') {
        const radius = Math.sqrt(Math.pow(endPos.x - startPos.x, 2) + Math.pow(endPos.y - startPos.y, 2));
        context.arc(startPos.x, startPos.y, radius, 0, 2 * Math.PI);
        context.stroke();
      }
    }
  };

  const stopDrawing = (e?: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!context || !canvasRef.current) return;

    if (isRotating) {
      setIsRotating(false);
      setResizeHandle(null);
      setRotationCenter(null);
      setInitialRotation(0);
      setDragStart(null);
      setSelectionBox(null);
      drawGrid();
      saveToHistory();
      return;
    }

    if (isResizing) {
      setIsResizing(false);
      setResizeHandle(null);
      setInitialBounds(null);
      setDragStart(null);
      setSelectionBox(null);
      drawGrid();
      saveToHistory();
      return;
    }

    if (isSelecting && selectionBox && dragStart) {
      const box = {
        x: Math.min(dragStart.x, dragStart.x + selectionBox.width),
        y: Math.min(dragStart.y, dragStart.y + selectionBox.height),
        width: Math.abs(selectionBox.width),
        height: Math.abs(selectionBox.height)
      };

      const objectsInBox: string[] = [];
      layers.forEach(layer => {
        if (!layer.visible || layer.locked) return;
        layer.objects.forEach(obj => {
          if (obj.type === 'path' && obj.data.isEraser) return;
          const bounds = obj.bounds || calculateBounds(obj);
          const objCenterX = bounds.x + bounds.width / 2;
          const objCenterY = bounds.y + bounds.height / 2;
          if (objCenterX >= box.x && objCenterX <= box.x + box.width &&
              objCenterY >= box.y && objCenterY <= box.y + box.height) {
            objectsInBox.push(obj.id);
          }
        });
      });

      setSelectedObjects(objectsInBox);
      updateObjectSelection(objectsInBox);
      setIsSelecting(false);
      setSelectionBox(null);
      drawGrid();
      return;
    }

    if (isDragging) {
      setIsDragging(false);
      setDragStart(null);
      setSelectionBox(null);
      drawGrid();
      saveToHistory();
      return;
    }

    if (!isDrawing) return;
    setIsDrawing(false);

    const currentLayer = layers.find(l => l.id === selectedLayerId);
    if (!currentLayer) return;

    if (tool === 'pen' && currentPath.length > 0) {
      const newObject: DrawingObject = {
        id: `obj-${Date.now()}-${Math.random()}`,
        type: 'path',
        layerId: selectedLayerId,
        data: {
          points: currentPath,
          color,
          lineWidth,
          isEraser: false
        },
        selected: false
      };
      newObject.bounds = calculateBounds(newObject);
      addObjectToLayer(newObject);
    } else if (tool === 'eraser' && currentPath.length > 0) {
      const eraserBounds = {
        minX: Math.min(...currentPath.map(p => p.x)) - eraserSize,
        maxX: Math.max(...currentPath.map(p => p.x)) + eraserSize,
        minY: Math.min(...currentPath.map(p => p.y)) - eraserSize,
        maxY: Math.max(...currentPath.map(p => p.y)) + eraserSize
      };

      const objectsToRemove: string[] = [];
      layers.forEach(layer => {
        if (layer.id !== selectedLayerId || layer.locked) return;
        layer.objects.forEach(obj => {
          if (obj.type === 'path' && obj.data.isEraser) return;
          const bounds = obj.bounds || calculateBounds(obj);
          const objectOverlaps = !(bounds.x + bounds.width < eraserBounds.minX ||
                                    bounds.x > eraserBounds.maxX ||
                                    bounds.y + bounds.height < eraserBounds.minY ||
                                    bounds.y > eraserBounds.maxY);
          if (objectOverlaps) {
            objectsToRemove.push(obj.id);
          }
        });
      });

      if (objectsToRemove.length > 0) {
        const newLayers = layers.map(layer => ({
          ...layer,
          objects: layer.objects.filter(obj => !objectsToRemove.includes(obj.id))
        }));
        setLayers(newLayers);
        updatePageLayers(newLayers);
        setSelectedObjects(prev => prev.filter(id => !objectsToRemove.includes(id)));
      }

      const newObject: DrawingObject = {
        id: `obj-${Date.now()}-${Math.random()}`,
        type: 'path',
        layerId: selectedLayerId,
        data: {
          points: currentPath,
          color: '#000000',
          lineWidth: eraserSize,
          isEraser: true
        },
        selected: false
      };
      newObject.bounds = calculateBounds(newObject);
      addObjectToLayer(newObject);
    } else if (startPos && e) {
      const { x, y } = getCoordinates(e);
      let endPos = shiftPressed ? startPos : { x, y };

      if (shapeType === 'line') {
        const newObject: DrawingObject = {
          id: `obj-${Date.now()}-${Math.random()}`,
          type: 'shape',
          layerId: selectedLayerId,
          data: {
            shapeType: 'line',
            x1: startPos.x,
            y1: startPos.y,
            x2: endPos.x,
            y2: endPos.y,
            color,
            lineWidth
          },
          selected: true
        };
        newObject.bounds = calculateBounds(newObject);
        addObjectToLayer(newObject);
        setSelectedObjects([newObject.id]);
        setTool('select');
      } else if (shapeType === 'rectangle') {
        const newObject: DrawingObject = {
          id: `obj-${Date.now()}-${Math.random()}`,
          type: 'shape',
          layerId: selectedLayerId,
          data: {
            shapeType: 'rectangle',
            x: startPos.x,
            y: startPos.y,
            width: endPos.x - startPos.x,
            height: endPos.y - startPos.y,
            color,
            lineWidth
          },
          selected: true
        };
        newObject.bounds = calculateBounds(newObject);
        addObjectToLayer(newObject);
        setSelectedObjects([newObject.id]);
        setTool('select');
      } else if (shapeType === 'circle') {
        const radius = Math.sqrt(Math.pow(endPos.x - startPos.x, 2) + Math.pow(endPos.y - startPos.y, 2));
        const newObject: DrawingObject = {
          id: `obj-${Date.now()}-${Math.random()}`,
          type: 'shape',
          layerId: selectedLayerId,
          data: {
            shapeType: 'circle',
            x: startPos.x,
            y: startPos.y,
            radius,
            color,
            lineWidth
          },
          selected: true
        };
        newObject.bounds = calculateBounds(newObject);
        addObjectToLayer(newObject);
        setSelectedObjects([newObject.id]);
        setTool('select');
      }
    }

    setStartPos(null);
    setCurrentPath([]);
    context.globalCompositeOperation = 'source-over';
  };

  const addObjectToLayer = (obj: DrawingObject) => {
    const newLayers = layers.map(layer =>
      layer.id === selectedLayerId
        ? { ...layer, objects: [...layer.objects, obj] }
        : layer
    );
    setLayers(newLayers);
    updatePageLayers(newLayers);
    saveToHistory();
  };

  const findObjectAtPoint = (x: number, y: number): DrawingObject | null => {
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i];
      if (!layer.visible || layer.locked) continue;
      for (let j = layer.objects.length - 1; j >= 0; j--) {
        const obj = layer.objects[j];
        if (obj.type === 'path' && obj.data.isEraser) continue;
        const bounds = obj.bounds || calculateBounds(obj);

        let checkX = x;
        let checkY = y;

        if (obj.rotation) {
          const centerX = bounds.x + bounds.width / 2;
          const centerY = bounds.y + bounds.height / 2;
          const rad = -(obj.rotation * Math.PI) / 180;
          const dx = x - centerX;
          const dy = y - centerY;
          checkX = centerX + (dx * Math.cos(rad) - dy * Math.sin(rad));
          checkY = centerY + (dx * Math.sin(rad) + dy * Math.cos(rad));
        }

        if (checkX >= bounds.x && checkX <= bounds.x + bounds.width &&
            checkY >= bounds.y && checkY <= bounds.y + bounds.height) {
          return obj;
        }
      }
    }
    return null;
  };

  const getResizeHandle = (x: number, y: number, bounds: { x: number; y: number; width: number; height: number }, rotation?: number): 'tl' | 'tr' | 'bl' | 'br' | 'rotate' | null => {
    const handleSize = 20;
    const centerX = bounds.x + bounds.width / 2;
    const centerY = bounds.y + bounds.height / 2;

    let checkX = x;
    let checkY = y;

    if (rotation) {
      const rad = -(rotation * Math.PI) / 180;
      const dx = x - centerX;
      const dy = y - centerY;
      checkX = centerX + (dx * Math.cos(rad) - dy * Math.sin(rad));
      checkY = centerY + (dx * Math.sin(rad) + dy * Math.cos(rad));
    }

    const rotateY = bounds.y - 25;

    if (Math.abs(checkX - centerX) < handleSize && Math.abs(checkY - rotateY) < handleSize) {
      return 'rotate';
    }

    const handles = {
      tl: { x: bounds.x, y: bounds.y },
      tr: { x: bounds.x + bounds.width, y: bounds.y },
      bl: { x: bounds.x, y: bounds.y + bounds.height },
      br: { x: bounds.x + bounds.width, y: bounds.y + bounds.height }
    };

    for (const [key, handle] of Object.entries(handles)) {
      if (Math.abs(checkX - handle.x) < handleSize && Math.abs(checkY - handle.y) < handleSize) {
        return key as 'tl' | 'tr' | 'bl' | 'br';
      }
    }
    return null;
  };

  const rotateSelectedObject = (mouseX: number, mouseY: number) => {
    if (selectedObjects.length !== 1 || !rotationCenter || !dragStart) return;

    const angle1 = Math.atan2(dragStart.y - rotationCenter.y, dragStart.x - rotationCenter.x);
    const angle2 = Math.atan2(mouseY - rotationCenter.y, mouseX - rotationCenter.x);
    let deltaAngle = (angle2 - angle1) * (180 / Math.PI);

    if (shiftPressed) {
      deltaAngle = Math.round(deltaAngle / 15) * 15;
    }

    const newRotation = initialRotation + deltaAngle;

    const newLayers = layers.map(layer => ({
      ...layer,
      objects: layer.objects.map(obj => {
        if (!obj.selected) return obj;
        return {
          ...obj,
          rotation: newRotation
        };
      })
    }));
    setLayers(newLayers);
    const updatedPages = [...pages];
    updatedPages[currentPageIndex].layers = newLayers;
    setPages(updatedPages);
    redrawCanvas();
  };

  const resizeSelectedObject = (handle: 'tl' | 'tr' | 'bl' | 'br', newX: number, newY: number) => {
    if (!initialBounds || selectedObjects.length !== 1) return;

    const newLayers = layers.map(layer => ({
      ...layer,
      objects: layer.objects.map(obj => {
        if (!obj.selected) return obj;

        const newObj = { ...obj };
        const dx = newX - (dragStart?.x || 0);
        const dy = newY - (dragStart?.y || 0);

        if (obj.type === 'image') {
          let newWidth = initialBounds.width;
          let newHeight = initialBounds.height;
          let newObjX = initialBounds.x;
          let newObjY = initialBounds.y;

          if (handle === 'br') {
            newWidth = initialBounds.width + dx;
            newHeight = initialBounds.height + dy;
          } else if (handle === 'bl') {
            newWidth = initialBounds.width - dx;
            newHeight = initialBounds.height + dy;
            newObjX = initialBounds.x + dx;
          } else if (handle === 'tr') {
            newWidth = initialBounds.width + dx;
            newHeight = initialBounds.height - dy;
            newObjY = initialBounds.y + dy;
          } else if (handle === 'tl') {
            newWidth = initialBounds.width - dx;
            newHeight = initialBounds.height - dy;
            newObjX = initialBounds.x + dx;
            newObjY = initialBounds.y + dy;
          }

          if (newWidth > 20 && newHeight > 20) {
            newObj.data = {
              ...obj.data,
              x: newObjX,
              y: newObjY,
              width: newWidth,
              height: newHeight
            };
          }
        } else if (obj.type === 'shape') {
          if (obj.data.shapeType === 'rectangle') {
            let newWidth = initialBounds.width;
            let newHeight = initialBounds.height;
            let newObjX = initialBounds.x;
            let newObjY = initialBounds.y;

            if (handle === 'br') {
              newWidth = initialBounds.width + dx;
              newHeight = initialBounds.height + dy;
            } else if (handle === 'bl') {
              newWidth = initialBounds.width - dx;
              newHeight = initialBounds.height + dy;
              newObjX = initialBounds.x + dx;
            } else if (handle === 'tr') {
              newWidth = initialBounds.width + dx;
              newHeight = initialBounds.height - dy;
              newObjY = initialBounds.y + dy;
            } else if (handle === 'tl') {
              newWidth = initialBounds.width - dx;
              newHeight = initialBounds.height - dy;
              newObjX = initialBounds.x + dx;
              newObjY = initialBounds.y + dy;
            }

            if (Math.abs(newWidth) > 10 && Math.abs(newHeight) > 10) {
              newObj.data = {
                ...obj.data,
                x: newObjX,
                y: newObjY,
                width: newWidth,
                height: newHeight
              };
            }
          } else if (obj.data.shapeType === 'circle') {
            const centerX = obj.data.x;
            const centerY = obj.data.y;
            const newRadius = Math.sqrt(Math.pow(newX - centerX, 2) + Math.pow(newY - centerY, 2));
            if (newRadius > 10) {
              newObj.data = {
                ...obj.data,
                radius: newRadius
              };
            }
          } else if (obj.data.shapeType === 'line') {
            if (handle === 'tl') {
              newObj.data = {
                ...obj.data,
                x1: newX,
                y1: newY
              };
            } else if (handle === 'br') {
              newObj.data = {
                ...obj.data,
                x2: newX,
                y2: newY
              };
            }
          }
        } else if (obj.type === 'text') {
          if (handle === 'tl') {
            newObj.data = {
              ...obj.data,
              x: newX,
              y: newY
            };
          }
        }

        newObj.bounds = calculateBounds(newObj);
        return newObj;
      })
    }));
    setLayers(newLayers);
    const updatedPages = [...pages];
    updatedPages[currentPageIndex].layers = newLayers;
    setPages(updatedPages);
    redrawCanvas();
  };

  const updateObjectSelection = (selectedIds: string[]) => {
    const newLayers = layers.map(layer => ({
      ...layer,
      objects: layer.objects.map(obj => ({
        ...obj,
        selected: selectedIds.includes(obj.id)
      }))
    }));
    setLayers(newLayers);
    updatePageLayers(newLayers);
    redrawCanvas();
  };

  const moveSelectedObjects = (dx: number, dy: number) => {
    const newLayers = layers.map(layer => ({
      ...layer,
      objects: layer.objects.map(obj => {
        if (!obj.selected) return obj;

        const newObj = { ...obj };
        if (obj.type === 'path') {
          newObj.data = {
            ...obj.data,
            points: obj.data.points.map((p: { x: number; y: number }) => ({
              x: p.x + dx,
              y: p.y + dy
            }))
          };
        } else if (obj.type === 'shape') {
          if (obj.data.shapeType === 'rectangle' || obj.data.shapeType === 'circle') {
            newObj.data = { ...obj.data, x: obj.data.x + dx, y: obj.data.y + dy };
          } else if (obj.data.shapeType === 'line') {
            newObj.data = {
              ...obj.data,
              x1: obj.data.x1 + dx,
              y1: obj.data.y1 + dy,
              x2: obj.data.x2 + dx,
              y2: obj.data.y2 + dy
            };
          }
        } else if (obj.type === 'text') {
          newObj.data = { ...obj.data, x: obj.data.x + dx, y: obj.data.y + dy };
        } else if (obj.type === 'image') {
          newObj.data = { ...obj.data, x: obj.data.x + dx, y: obj.data.y + dy };
        }
        newObj.bounds = calculateBounds(newObj);
        return newObj;
      })
    }));
    setLayers(newLayers);
    const updatedPages = [...pages];
    updatedPages[currentPageIndex].layers = newLayers;
    setPages(updatedPages);
    redrawCanvas();
  };

  const deleteSelectedObjects = () => {
    const newLayers = layers.map(layer => ({
      ...layer,
      objects: layer.objects.filter(obj => !selectedObjects.includes(obj.id))
    }));
    setLayers(newLayers);
    updatePageLayers(newLayers);
    setSelectedObjects([]);
    saveToHistory();
  };

  const saveCurrentPage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const imageData = canvas.toDataURL('image/png');
    const updatedPages = [...pages];
    updatedPages[currentPageIndex] = {
      ...updatedPages[currentPageIndex],
      imageData,
      layers: layers
    };
    setPages(updatedPages);
    onPagesChange(updatedPages);
  };

  const clearCanvas = () => {
    const newLayers = [{ id: 'layer-1', name: 'Layer 1', visible: true, locked: false, objects: [] }];
    setLayers(newLayers);
    setSelectedLayerId('layer-1');
    updatePageLayers(newLayers);
    setHistory([]);
    setHistoryStep(-1);
    saveToHistory();
    setShowClearConfirm(false);
  };

  const handleTextSubmit = () => {
    if (!textInput.trim() || !textPosition) return;

    // Check if editing existing text
    if (editingTextId && editingTextId !== 'new') {
      const newLayers = layers.map(layer => ({
        ...layer,
        objects: layer.objects.map(obj => {
          if (obj.id === editingTextId && obj.type === 'text') {
            const updatedObj = {
              ...obj,
              data: {
                ...obj.data,
                text: textInput,
                x: textPosition.x,
                y: textPosition.y,
                size: textSize,
                bold: textBold,
                italic: textItalic,
                font: textFont,
                letterSpacing: textLetterSpacing,
                shadow: textShadow,
                shadowBlur: textShadowBlur,
                shadowOffsetX: textShadowOffsetX,
                shadowOffsetY: textShadowOffsetY,
                shadowColor: textShadowColor,
                color
              }
            };
            updatedObj.bounds = calculateBounds(updatedObj);
            return updatedObj;
          }
          return obj;
        })
      }));
      setLayers(newLayers);
      updatePageLayers(newLayers);
      setEditingTextId(null);
      setTextInput('');
      setTextPosition(null);
      saveToHistory();
      return;
    }

    // Create new text object
    const newObject: DrawingObject = {
      id: `obj-${Date.now()}-${Math.random()}`,
      type: 'text',
      layerId: selectedLayerId,
      data: {
        text: textInput,
        x: textPosition.x,
        y: textPosition.y,
        size: textSize,
        bold: textBold,
        italic: textItalic,
        font: textFont,
        letterSpacing: textLetterSpacing,
        shadow: textShadow,
        shadowBlur: textShadowBlur,
        shadowOffsetX: textShadowOffsetX,
        shadowOffsetY: textShadowOffsetY,
        shadowColor: textShadowColor,
        color
      },
      selected: true
    };
    newObject.bounds = calculateBounds(newObject);
    addObjectToLayer(newObject);
    setSelectedObjects([newObject.id]);
    setTool('select');
    setEditingTextId(null);
    setTextInput('');
    setTextPosition(null);
  };

  const addPage = () => {
    if (packageType === 'basic' || pages.length >= MAX_STANDARD_PAGES) return;
    saveCurrentPage();
    const newPage: CanvasPage = {
      pageNumber: pages.length + 1,
      imageData: '',
      pageName: `Page ${pages.length + 1}`,
      layers: [{ id: `layer-${Date.now()}`, name: 'Layer 1', visible: true, locked: false, objects: [] }]
    };
    setPages([...pages, newPage]);
    setCurrentPageIndex(pages.length);
  };

  const removePage = (index: number) => {
    if (pages.length === 1 || packageType === 'basic') return;
    const updatedPages = pages.filter((_, i) => i !== index).map((page, i) => ({
      ...page,
      pageNumber: i + 1,
    }));
    setPages(updatedPages);
    setCurrentPageIndex(Math.max(0, index - 1));
    onPagesChange(updatedPages);
  };

  const goToPage = (index: number) => {
    saveCurrentPage();
    setCurrentPageIndex(index);
    setHistory([]);
    setHistoryStep(-1);
  };

  const downloadAllPages = () => {
    saveCurrentPage();
    pages.forEach((page) => {
      if (page.imageData) {
        const link = document.createElement('a');
        link.download = `${page.pageName.replace(/\s+/g, '-')}-${Date.now()}.png`;
        link.href = page.imageData;
        link.click();
      }
    });
  };

  const increaseHeight = () => {
    saveCurrentPage();
    const newHeight = canvasHeight + 200;
    setCanvasHeight(newHeight);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || files.length > 5) return;
    setUploading(true);

    try {
      const newObjects: DrawingObject[] = [];

      for (let i = 0; i < Math.min(files.length, 5); i++) {
        const file = files[i];
        if (file.size > 3 * 1024 * 1024) continue;

        const imageData = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (event) => {
            if (event.target?.result) {
              resolve(event.target.result as string);
            } else {
              reject(new Error('Failed to read file'));
            }
          };
          reader.onerror = () => reject(new Error('FileReader error'));
          reader.readAsDataURL(file);
        });

        const result = await new Promise<{ width: number; height: number; img: HTMLImageElement }>((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            const maxWidth = (canvasRef.current?.width || 800) * 0.5;
            let width = img.width;
            let height = img.height;
            if (width > maxWidth) {
              const ratio = maxWidth / width;
              width *= ratio;
              height *= ratio;
            }
            resolve({ width, height, img });
          };
          img.onerror = () => reject(new Error('Image load error'));
          img.src = imageData;
        });

        const newObject: DrawingObject = {
          id: `obj-${Date.now()}-${Math.random()}`,
          type: 'image',
          layerId: selectedLayerId,
          data: {
            imageData,
            loadedImage: result.img,
            x: 50 + (i * 20),
            y: 50 + (i * 20),
            width: result.width,
            height: result.height,
            originalWidth: result.width,
            originalHeight: result.height
          },
          selected: false,
          rotation: 0
        };
        newObject.bounds = calculateBounds(newObject);
        newObjects.push(newObject);
      }

      if (newObjects.length > 0) {
        const lastObjectId = newObjects[newObjects.length - 1].id;
        const newObjectsWithSelection = newObjects.map((obj, idx) => ({
          ...obj,
          selected: idx === newObjects.length - 1
        }));

        const newLayers = layers.map(layer =>
          layer.id === selectedLayerId
            ? { ...layer, objects: [...layer.objects, ...newObjectsWithSelection] }
            : layer
        );
        setLayers(newLayers);
        updatePageLayers(newLayers);
        setSelectedObjects([lastObjectId]);
        setTool('select');

        redrawCanvas();
        saveToHistory();
      }
    } catch (error) {
      console.error('Error uploading files:', error);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const addLayer = () => {
    const newLayer: Layer = {
      id: `layer-${Date.now()}`,
      name: `Layer ${layers.length + 1}`,
      visible: true,
      locked: false,
      objects: []
    };
    const newLayers = [...layers, newLayer];
    setLayers(newLayers);
    updatePageLayers(newLayers);
    setSelectedLayerId(newLayer.id);
  };

  const deleteLayer = (layerId: string) => {
    if (layers.length === 1) return;
    const newLayers = layers.filter(l => l.id !== layerId);
    setLayers(newLayers);
    updatePageLayers(newLayers);
    if (selectedLayerId === layerId) {
      setSelectedLayerId(newLayers[0].id);
    }
    saveToHistory();
  };

  const toggleLayerVisibility = (layerId: string) => {
    const newLayers = layers.map(l =>
      l.id === layerId ? { ...l, visible: !l.visible } : l
    );
    setLayers(newLayers);
    updatePageLayers(newLayers);
  };

  const toggleLayerLock = (layerId: string) => {
    const newLayers = layers.map(l =>
      l.id === layerId ? { ...l, locked: !l.locked } : l
    );
    setLayers(newLayers);
    updatePageLayers(newLayers);
  };

  const handleLayerContextMenu = (e: React.MouseEvent, layerId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ x: e.pageX, y: e.pageY, type: 'layer', layerId });
  };

  const handleCanvasContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (selectedObjects.length > 0) {
      setContextMenu({ x: e.pageX, y: e.pageY, type: 'selection' });
    }
  };

  return (
    <div className="bg-white rounded-xl border-2 border-gray-200 p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-heading font-semibold text-lg text-navy flex items-center gap-2">
          <Pencil className="w-5 h-5 text-teal" />
          Sketch Your Design
        </h3>
        <button
          type="button"
          onClick={downloadAllPages}
          className="flex items-center gap-2 text-sm text-teal hover:text-teal/80 font-semibold transition-colors"
        >
          <Download className="w-4 h-4" />
          Download All
        </button>
      </div>

      {packageType === 'standard' && (
        <div className="mb-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => goToPage(Math.max(0, currentPageIndex - 1))} disabled={currentPageIndex === 0} className="p-2 rounded-lg bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold text-navy">Page {currentPageIndex + 1} of {pages.length}</span>
              <button type="button" onClick={() => goToPage(Math.min(pages.length - 1, currentPageIndex + 1))} disabled={currentPageIndex === pages.length - 1} className="p-2 rounded-lg bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                <ChevronRight className="w-4 h-4" />
              </button>
              <input type="text" value={pages[currentPageIndex]?.pageName || ''} onChange={(e) => {
                const updatedPages = [...pages];
                updatedPages[currentPageIndex].pageName = e.target.value;
                setPages(updatedPages);
              }} className="ml-2 px-3 py-1 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal" placeholder="Page name" />
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={addPage} disabled={pages.length >= MAX_STANDARD_PAGES} className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium bg-teal text-white hover:bg-teal/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
                <Plus className="w-4 h-4" />
                Add Page {pages.length >= MAX_STANDARD_PAGES ? '(Max 7)' : ''}
              </button>
              {pages.length > 1 && (
                <button type="button" onClick={() => removePage(currentPageIndex)} className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium bg-red-50 text-red-600 hover:bg-red-100 transition-colors">
                  <X className="w-4 h-4" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-4">
        <div className="flex-1 space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" onClick={() => setTool('pen')} className={`flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${tool === 'pen' ? 'bg-teal text-white' : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'}`}>
              <Pencil className="w-4 h-4" />
              Pen
            </button>
            <button type="button" onClick={() => setTool('eraser')} className={`flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${tool === 'eraser' ? 'bg-orange text-white' : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'}`} title="Eraser (E)">
              <Eraser className="w-4 h-4" />
              Eraser
            </button>
            <button type="button" onClick={() => setTool('fill')} className={`flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${tool === 'fill' ? 'bg-teal text-white' : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'}`} title="Fill (F)">
              <PaintBucket className="w-4 h-4" />
              Fill
            </button>
            <button type="button" onClick={() => setTool('select')} className={`flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${tool === 'select' ? 'bg-teal text-white' : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'}`} title="Select (S)">
              <MousePointer className="w-4 h-4" />
              Select
            </button>
            <div className="relative">
              <button type="button" onClick={() => setShowShapesDropdown(!showShapesDropdown)} className={`flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${tool === 'shapes' ? 'bg-teal text-white' : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'}`} title="Shapes (Q)">
                <Square className="w-4 h-4" />
                Shapes
                <ChevronDown className="w-3 h-3" />
              </button>
              {showShapesDropdown && (
                <div className="absolute top-full left-0 mt-1 bg-white border-2 border-gray-200 rounded-lg shadow-lg z-50 min-w-[120px]">
                  <button type="button" onClick={() => { setTool('shapes'); setShapeType('rectangle'); setShowShapesDropdown(false); }} className="flex items-center gap-2 px-3 py-2 w-full text-xs font-medium text-gray-700 hover:bg-teal hover:text-white transition-colors rounded-t-lg">
                    <Square className="w-3 h-3" />Rect
                  </button>
                  <button type="button" onClick={() => { setTool('shapes'); setShapeType('circle'); setShowShapesDropdown(false); }} className="flex items-center gap-2 px-3 py-2 w-full text-xs font-medium text-gray-700 hover:bg-teal hover:text-white transition-colors">
                    <Circle className="w-3 h-3" />Circle
                  </button>
                  <button type="button" onClick={() => { setTool('shapes'); setShapeType('line'); setShowShapesDropdown(false); }} className="flex items-center gap-2 px-3 py-2 w-full text-xs font-medium text-gray-700 hover:bg-teal hover:text-white transition-colors rounded-b-lg">
                    <Minus className="w-3 h-3" />Line
                  </button>
                </div>
              )}
            </div>
            <button type="button" onClick={() => setTool('text')} className={`flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${tool === 'text' ? 'bg-teal text-white' : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'}`} title="Text (T)">
              <Type className="w-4 h-4" />
              Text
            </button>
            <label className="flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-white text-gray-700 hover:bg-gray-50 border border-gray-200 cursor-pointer transition-all" title="Upload (U)">
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Upload'}
              <input type="file" accept="image/*" multiple onChange={handleFileUpload} className="hidden" disabled={uploading} />
            </label>
            <button type="button" onClick={() => setShowGrid(!showGrid)} className={`flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold transition-all ${showGrid ? 'bg-teal text-white' : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'}`} title="Grid (G)">
              <Grid3x3 className="w-4 h-4" />
              Grid
            </button>
            <button type="button" onClick={undo} disabled={historyStep <= 0} className="flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed border border-gray-200" title="Undo (Ctrl+Z)">
              <Undo className="w-4 h-4" />
            </button>
            <button type="button" onClick={redo} disabled={historyStep >= history.length - 1} className="flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-white text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed border border-gray-200" title="Redo (Ctrl+Y)">
              <Redo className="w-4 h-4" />
            </button>
            <button type="button" onClick={() => setShowClearConfirm(true)} className="flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold bg-red-50 text-red-600 hover:bg-red-100 border border-red-200">
              <Trash2 className="w-4 h-4" />
              Clear
            </button>
          </div>

          {tool === 'pen' && (
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-gray-700">Width:</label>
              <input type="range" min="2" max="10" value={lineWidth} onChange={(e) => setLineWidth(Number(e.target.value))} className="w-24" />
              <span className="text-sm text-gray-600 w-10">{lineWidth}px</span>
            </div>
          )}

          {tool === 'eraser' && (
            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-gray-700">Size:</label>
              <input type="range" min="4" max="40" value={eraserSize} onChange={(e) => setEraserSize(Number(e.target.value))} className="w-24" />
              <span className="text-sm text-gray-600 w-10">{eraserSize}px</span>
            </div>
          )}

          {tool === 'fill' && (
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">Opacity:</label>
                <input type="range" min="50" max="100" value={fillOpacity} onChange={(e) => setFillOpacity(Number(e.target.value))} className="w-24" />
                <span className="text-sm text-gray-600 w-10">{fillOpacity}%</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">Tolerance:</label>
                <input type="range" min="0" max="20" value={fillTolerance} onChange={(e) => setFillTolerance(Number(e.target.value))} className="w-24" />
                <span className="text-sm text-gray-600 w-10">{fillTolerance}%</span>
              </div>
            </div>
          )}

          {tool === 'text' && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-gray-700">Font:</label>
                  <select value={textFont} onChange={(e) => setTextFont(e.target.value)} className="px-3 py-1 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal">
                    <option value="Arial">Arial</option>
                    <option value="Helvetica">Helvetica</option>
                    <option value="Times New Roman">Times New Roman</option>
                    <option value="Georgia">Georgia</option>
                    <option value="Courier New">Courier New</option>
                    <option value="Verdana">Verdana</option>
                    <option value="Impact">Impact</option>
                    <option value="Comic Sans MS">Comic Sans MS</option>
                    <option value="Trebuchet MS">Trebuchet MS</option>
                    <option value="Palatino">Palatino</option>
                    <option value="Garamond">Garamond</option>
                    <option value="Brush Script MT">Brush Script</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-gray-700">Size:</label>
                  <input type="range" min="12" max="72" value={textSize} onChange={(e) => setTextSize(Number(e.target.value))} className="w-24" />
                  <span className="text-sm text-gray-600 w-10">{textSize}px</span>
                </div>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <button type="button" onClick={() => setTextBold(!textBold)} className={`px-3 py-1.5 rounded text-sm font-bold ${textBold ? 'bg-teal text-white' : 'bg-white text-gray-700 border border-gray-300'}`}>B</button>
                <button type="button" onClick={() => setTextItalic(!textItalic)} className={`px-3 py-1.5 rounded text-sm italic ${textItalic ? 'bg-teal text-white' : 'bg-white text-gray-700 border border-gray-300'}`}>I</button>
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-gray-700">Letter Spacing:</label>
                  <input type="range" min="-2" max="10" step="0.5" value={textLetterSpacing} onChange={(e) => setTextLetterSpacing(Number(e.target.value))} className="w-24" />
                  <span className="text-sm text-gray-600 w-10">{textLetterSpacing}px</span>
                </div>
              </div>
              <div className="space-y-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={textShadow} onChange={(e) => setTextShadow(e.target.checked)} className="rounded" />
                  <span className="text-sm font-medium text-gray-700">Text Shadow</span>
                </label>
                {textShadow && (
                  <div className="ml-6 space-y-2 bg-white border border-gray-200 rounded p-3">
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-gray-600 w-16">Blur:</label>
                      <input type="range" min="0" max="20" value={textShadowBlur} onChange={(e) => setTextShadowBlur(Number(e.target.value))} className="w-24" />
                      <span className="text-xs text-gray-600 w-10">{textShadowBlur}px</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-gray-600 w-16">Offset X:</label>
                      <input type="range" min="-10" max="10" value={textShadowOffsetX} onChange={(e) => setTextShadowOffsetX(Number(e.target.value))} className="w-24" />
                      <span className="text-xs text-gray-600 w-10">{textShadowOffsetX}px</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-gray-600 w-16">Offset Y:</label>
                      <input type="range" min="-10" max="10" value={textShadowOffsetY} onChange={(e) => setTextShadowOffsetY(Number(e.target.value))} className="w-24" />
                      <span className="text-xs text-gray-600 w-10">{textShadowOffsetY}px</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-gray-600 w-16">Color:</label>
                      <input type="color" value={textShadowColor} onChange={(e) => setTextShadowColor(e.target.value)} className="w-10 h-6 rounded border border-gray-300 cursor-pointer" />
                      <span className="text-xs text-gray-600">{textShadowColor}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {tool !== 'eraser' && tool !== 'select' && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-sm font-semibold text-gray-700">Color:</span>
                <div className="flex items-center gap-2 flex-wrap">
                  {colors.map((c) => (
                    <button key={c.value} type="button" onClick={() => { setColor(c.value); setCustomColor(c.value); }} className={`w-6 h-6 rounded-full border-2 transition-all ${color === c.value ? 'border-navy scale-110 ring-2 ring-navy ring-offset-2' : 'border-gray-300 hover:scale-105'}`} style={{ backgroundColor: c.value }} title={c.name} />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <label className="text-sm font-medium text-gray-700">Custom:</label>
                <input type="color" value={customColor} onChange={(e) => { setCustomColor(e.target.value); setColor(e.target.value); }} className="w-10 h-8 rounded border border-gray-300 cursor-pointer" />
                <input type="text" value={customColor} onChange={(e) => { const value = e.target.value; if (/^#[0-9A-Fa-f]{0,6}$/.test(value)) { setCustomColor(value); if (/^#[0-9A-Fa-f]{6}$/.test(value)) { setColor(value); } } }} placeholder="#0FB9B1" className="w-24 px-2 py-1 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal font-mono" />
              </div>
            </div>
          )}

          <div className="relative bg-white rounded-lg border-2 border-dashed border-gray-300 overflow-hidden shadow-inner">
            <canvas
              ref={canvasRef}
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={stopDrawing}
              onContextMenu={handleCanvasContextMenu}
              className="w-full cursor-crosshair touch-none"
              style={{ touchAction: 'none', height: `${canvasHeight}px` }}
            />
            <canvas ref={overlayCanvasRef} className="absolute inset-0 pointer-events-none" style={{ height: `${canvasHeight}px` }} />

            {editingTextId && textPosition && (
              <div className="absolute" style={{ left: textPosition.x, top: textPosition.y, transform: 'translate(0, -100%)' }}>
                <div className="bg-white rounded-lg shadow-xl p-3 border-2 border-teal">
                  <textarea ref={textInputRef} value={textInput} onChange={(e) => setTextInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleTextSubmit(); } if (e.key === 'Escape') { setEditingTextId(null); setTextInput(''); setTextPosition(null); } }} placeholder="Type here" className="w-64 h-20 px-2 py-1 text-sm border border-gray-300 rounded resize-none focus:outline-none focus:ring-2 focus:ring-teal" style={{ fontSize: `${textSize}px`, fontWeight: textBold ? 'bold' : 'normal', fontStyle: textItalic ? 'italic' : 'normal', fontFamily: textFont, letterSpacing: `${textLetterSpacing}px`, textShadow: textShadow ? `${textShadowOffsetX}px ${textShadowOffsetY}px ${textShadowBlur}px ${textShadowColor}` : 'none' }} />
                  <div className="flex gap-2 mt-2">
                    <button type="button" onClick={handleTextSubmit} className="flex-1 px-3 py-1 bg-teal text-white rounded text-xs font-semibold hover:bg-teal/90">Add Text</button>
                    <button type="button" onClick={() => { setEditingTextId(null); setTextInput(''); setTextPosition(null); }} className="px-3 py-1 bg-gray-100 text-gray-700 rounded text-xs font-semibold hover:bg-gray-200">Cancel</button>
                  </div>
                </div>
              </div>
            )}

            {showClearConfirm && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm">
                <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm mx-4">
                  <h3 className="font-semibold text-lg text-navy mb-2">Clear Canvas?</h3>
                  <p className="text-sm text-gray-600 mb-4">This will erase all your work. You can undo after.</p>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => setShowClearConfirm(false)} className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200">Cancel</button>
                    <button type="button" onClick={clearCanvas} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700">Clear</button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button type="button" onClick={increaseHeight} className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium text-sm">
            <Plus className="w-4 h-4" />
            Add More Vertical Space
          </button>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-xs text-gray-700">
              <span className="font-semibold text-navy">Tips:</span> Use Pen for wiggly wireframe lines. Select tool to click objects or drag selection box. Drag corner handles to resize. Drag top circle to rotate (hold Shift for 15° increments). Hold Shift for straight lines. Fill bounded areas. Delete key removes selected. Right-click for options. Keyboard: E=Eraser, F=Fill, S=Select, T=Text, G=Grid, Ctrl+Z=Undo, Ctrl+Y=Redo
            </p>
          </div>
        </div>

        {showLayersPanel && (
          <div className="w-56 bg-gray-900 rounded-lg p-3 text-white">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Layers className="w-4 h-4" />
                Layers
              </h4>
              <button onClick={addLayer} className="p-1 hover:bg-gray-700 rounded" title="Add Layer">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1 max-h-[600px] overflow-y-auto">
              {[...layers].reverse().map((layer) => (
                <div
                  key={layer.id}
                  className={`group rounded p-2 cursor-pointer transition-colors ${selectedLayerId === layer.id ? 'bg-blue-500' : 'bg-gray-800 hover:bg-gray-700'}`}
                  onClick={() => setSelectedLayerId(layer.id)}
                  onContextMenu={(e) => handleLayerContextMenu(e, layer.id)}
                >
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{layer.name}</p>
                      <p className="text-xs text-gray-400">{layer.objects.length} objects</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={(e) => { e.stopPropagation(); toggleLayerVisibility(layer.id); }} className="p-1 hover:bg-gray-600 rounded" title={layer.visible ? 'Hide' : 'Show'}>
                        {layer.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); toggleLayerLock(layer.id); }} className="p-1 hover:bg-gray-600 rounded" title={layer.locked ? 'Unlock' : 'Lock'}>
                        {layer.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      </button>
                      {layers.length > 1 && (
                        <button onClick={(e) => { e.stopPropagation(); deleteLayer(layer.id); }} className="p-1 hover:bg-red-600 rounded" title="Delete Layer">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {contextMenu && (
        <div
          className="fixed bg-white border-2 border-gray-200 rounded-lg shadow-xl z-[9999] py-1 min-w-[160px]"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.type === 'layer' && contextMenu.layerId && (
            <>
              <button
                onClick={() => {
                  const layer = layers.find(l => l.id === contextMenu.layerId);
                  if (layer) toggleLayerVisibility(layer.id);
                  setContextMenu(null);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
              >
                <Eye className="w-4 h-4" />
                {layers.find(l => l.id === contextMenu.layerId)?.visible ? 'Hide' : 'Show'} Layer
              </button>
              <button
                onClick={() => {
                  const layer = layers.find(l => l.id === contextMenu.layerId);
                  if (layer) toggleLayerLock(layer.id);
                  setContextMenu(null);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
              >
                <Lock className="w-4 h-4" />
                {layers.find(l => l.id === contextMenu.layerId)?.locked ? 'Unlock' : 'Lock'} Layer
              </button>
              {layers.length > 1 && (
                <button
                  onClick={() => {
                    if (contextMenu.layerId) deleteLayer(contextMenu.layerId);
                    setContextMenu(null);
                  }}
                  className="w-full px-4 py-2 text-left text-sm hover:bg-red-50 text-red-600 flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Layer
                </button>
              )}
            </>
          )}
          {contextMenu.type === 'selection' && (
            <button
              onClick={() => {
                deleteSelectedObjects();
                setContextMenu(null);
              }}
              className="w-full px-4 py-2 text-left text-sm hover:bg-red-50 text-red-600 flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Delete Selected
            </button>
          )}
        </div>
      )}
    </div>
  );
}
