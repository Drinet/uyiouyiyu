import { useRef, useState, useEffect } from 'react';
import { Download, Trash2, Pencil, Eraser, Square, Circle, Minus, Plus, ChevronLeft, ChevronRight, X, Undo, ChevronDown, Paintbrush, Upload, Move, RotateCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { AnyCanvasObject, PathObject, RectangleObject, CircleObject, LineObject, ImageObject } from '../types/canvas';

interface CanvasPage {
  pageNumber: number;
  imageData: string;
  pageName: string;
}

interface InteractiveCanvasProps {
  packageType: 'basic' | 'standard';
  onPagesChange: (pages: CanvasPage[]) => void;
  initialPages?: CanvasPage[];
}

type HandlePosition = 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w' | 'rotate';

export function InteractiveCanvas({ packageType, onPagesChange, initialPages }: InteractiveCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [context, setContext] = useState<CanvasRenderingContext2D | null>(null);
  const [tool, setTool] = useState<'pen' | 'eraser' | 'rectangle' | 'circle' | 'line' | 'fill' | 'select'>('pen');
  const [color, setColor] = useState('#1e3a5f');
  const [customColor, setCustomColor] = useState('#1e3a5f');
  const [lineWidth, setLineWidth] = useState(3);
  const [canvasHeight, setCanvasHeight] = useState(600);
  const [showShapesDropdown, setShowShapesDropdown] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showColorLabels, setShowColorLabels] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [objects, setObjects] = useState<AnyCanvasObject[]>([]);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [currentPath, setCurrentPath] = useState<{ x: number; y: number }[]>([]);
  const [tempShape, setTempShape] = useState<{ start: { x: number; y: number }; current: { x: number; y: number } } | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragHandle, setDragHandle] = useState<HandlePosition | null>(null);
  const [rotation, setRotation] = useState(0);
  const [history, setHistory] = useState<AnyCanvasObject[][]>([]);
  const [historyStep, setHistoryStep] = useState(-1);

  const [pages, setPages] = useState<CanvasPage[]>(initialPages && initialPages.length > 0 ? initialPages : [{ pageNumber: 1, imageData: '', pageName: 'Front Page' }]);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);

  const MAX_STANDARD_PAGES = 7;
  const maxPageCount = packageType === 'basic' ? 1 : MAX_STANDARD_PAGES;

  const colors = [
    { name: 'Navy', value: '#1e3a5f' },
    { name: 'Teal', value: '#14b8a6' },
    { name: 'Orange', value: '#fb923c' },
    { name: 'Black', value: '#000000' },
    { name: 'Gray', value: '#6b7280' },
    { name: 'Red', value: '#ef4444' },
    { name: 'Blue', value: '#3b82f6' },
    { name: 'Green', value: '#10b981' },
    { name: 'Yellow', value: '#fbbf24' },
    { name: 'Pink', value: '#ec4899' },
    { name: 'Purple', value: '#a855f7' },
    { name: 'White', value: '#ffffff' },
  ];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = canvas.offsetWidth;
    canvas.height = canvasHeight;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    setContext(ctx);
    saveToHistory();
  }, [canvasHeight, currentPageIndex]);

  const saveToHistory = () => {
    const newHistory = history.slice(0, historyStep + 1);
    newHistory.push(JSON.parse(JSON.stringify(objects)));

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
      setObjects(JSON.parse(JSON.stringify(history[newStep])));
    }
  };

  const renderCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas || !context) return;

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    objects.forEach(obj => {
      context.save();

      if (obj.type === 'path') {
        const pathObj = obj as PathObject;
        if (pathObj.points.length < 2) return;

        context.globalCompositeOperation = pathObj.isEraser ? 'destination-out' : 'source-over';
        context.strokeStyle = pathObj.color;
        context.lineWidth = pathObj.lineWidth;
        context.beginPath();
        context.moveTo(pathObj.points[0].x, pathObj.points[0].y);
        pathObj.points.forEach(point => {
          context.lineTo(point.x, point.y);
        });
        context.stroke();
      } else if (obj.type === 'rectangle') {
        const rectObj = obj as RectangleObject;
        context.strokeStyle = rectObj.color;
        context.lineWidth = rectObj.lineWidth;
        context.strokeRect(rectObj.x, rectObj.y, rectObj.width, rectObj.height);
      } else if (obj.type === 'circle') {
        const circleObj = obj as CircleObject;
        context.strokeStyle = circleObj.color;
        context.lineWidth = circleObj.lineWidth;
        context.beginPath();
        context.arc(circleObj.x, circleObj.y, circleObj.radius, 0, 2 * Math.PI);
        context.stroke();
      } else if (obj.type === 'line') {
        const lineObj = obj as LineObject;
        context.strokeStyle = lineObj.color;
        context.lineWidth = lineObj.lineWidth;
        context.beginPath();
        context.moveTo(lineObj.x1, lineObj.y1);
        context.lineTo(lineObj.x2, lineObj.y2);
        context.stroke();
      } else if (obj.type === 'image') {
        const imgObj = obj as ImageObject;
        if (imgObj.imageElement && imgObj.imageElement.complete) {
          context.drawImage(imgObj.imageElement, imgObj.x, imgObj.y, imgObj.width, imgObj.height);
        }
      }

      context.restore();
    });

    if (tempShape && tool !== 'pen' && tool !== 'eraser') {
      context.save();
      context.strokeStyle = color;
      context.lineWidth = lineWidth;

      if (tool === 'rectangle') {
        const width = tempShape.current.x - tempShape.start.x;
        const height = tempShape.current.y - tempShape.start.y;
        context.strokeRect(tempShape.start.x, tempShape.start.y, width, height);
      } else if (tool === 'circle') {
        const radius = Math.sqrt(
          Math.pow(tempShape.current.x - tempShape.start.x, 2) +
          Math.pow(tempShape.current.y - tempShape.start.y, 2)
        );
        context.beginPath();
        context.arc(tempShape.start.x, tempShape.start.y, radius, 0, 2 * Math.PI);
        context.stroke();
      } else if (tool === 'line') {
        context.beginPath();
        context.moveTo(tempShape.start.x, tempShape.start.y);
        context.lineTo(tempShape.current.x, tempShape.current.y);
        context.stroke();
      }

      context.restore();
    }

    if (selectedObjectId && tool === 'select') {
      const selectedObj = objects.find(o => o.id === selectedObjectId);
      if (selectedObj) {
        drawSelectionHandles(selectedObj);
      }
    }
  };

  const drawSelectionHandles = (obj: AnyCanvasObject) => {
    if (!context) return;

    let bounds = getObjectBounds(obj);
    if (!bounds) return;

    context.save();
    context.strokeStyle = '#0ea5e9';
    context.lineWidth = 2;
    context.setLineDash([5, 5]);
    context.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
    context.setLineDash([]);

    const handleSize = 8;
    const handles = [
      { x: bounds.x, y: bounds.y, pos: 'nw' as HandlePosition },
      { x: bounds.x + bounds.width, y: bounds.y, pos: 'ne' as HandlePosition },
      { x: bounds.x, y: bounds.y + bounds.height, pos: 'sw' as HandlePosition },
      { x: bounds.x + bounds.width, y: bounds.y + bounds.height, pos: 'se' as HandlePosition },
      { x: bounds.x + bounds.width / 2, y: bounds.y, pos: 'n' as HandlePosition },
      { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height, pos: 's' as HandlePosition },
      { x: bounds.x, y: bounds.y + bounds.height / 2, pos: 'w' as HandlePosition },
      { x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2, pos: 'e' as HandlePosition },
    ];

    handles.forEach(handle => {
      context.fillStyle = '#0ea5e9';
      context.fillRect(
        handle.x - handleSize / 2,
        handle.y - handleSize / 2,
        handleSize,
        handleSize
      );
    });

    const rotateHandleY = bounds.y - 30;
    context.beginPath();
    context.moveTo(bounds.x + bounds.width / 2, bounds.y);
    context.lineTo(bounds.x + bounds.width / 2, rotateHandleY);
    context.stroke();
    context.fillStyle = '#0ea5e9';
    context.beginPath();
    context.arc(bounds.x + bounds.width / 2, rotateHandleY, handleSize / 2, 0, 2 * Math.PI);
    context.fill();

    context.restore();
  };

  const getObjectBounds = (obj: AnyCanvasObject) => {
    if (obj.type === 'rectangle') {
      const rectObj = obj as RectangleObject;
      return {
        x: Math.min(rectObj.x, rectObj.x + rectObj.width),
        y: Math.min(rectObj.y, rectObj.y + rectObj.height),
        width: Math.abs(rectObj.width),
        height: Math.abs(rectObj.height),
      };
    } else if (obj.type === 'circle') {
      const circleObj = obj as CircleObject;
      return {
        x: circleObj.x - circleObj.radius,
        y: circleObj.y - circleObj.radius,
        width: circleObj.radius * 2,
        height: circleObj.radius * 2,
      };
    } else if (obj.type === 'line') {
      const lineObj = obj as LineObject;
      return {
        x: Math.min(lineObj.x1, lineObj.x2),
        y: Math.min(lineObj.y1, lineObj.y2),
        width: Math.abs(lineObj.x2 - lineObj.x1),
        height: Math.abs(lineObj.y2 - lineObj.y1),
      };
    } else if (obj.type === 'image') {
      const imgObj = obj as ImageObject;
      return {
        x: imgObj.x,
        y: imgObj.y,
        width: imgObj.width,
        height: imgObj.height,
      };
    } else if (obj.type === 'path') {
      const pathObj = obj as PathObject;
      if (pathObj.points.length === 0) return null;

      let minX = pathObj.points[0].x;
      let minY = pathObj.points[0].y;
      let maxX = pathObj.points[0].x;
      let maxY = pathObj.points[0].y;

      pathObj.points.forEach(point => {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
      });

      return {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
      };
    }
    return null;
  };

  const getClickedHandle = (x: number, y: number, obj: AnyCanvasObject): HandlePosition | null => {
    const bounds = getObjectBounds(obj);
    if (!bounds) return null;

    const handleSize = 8;
    const tolerance = handleSize;

    const handles: { x: number; y: number; pos: HandlePosition }[] = [
      { x: bounds.x, y: bounds.y, pos: 'nw' },
      { x: bounds.x + bounds.width, y: bounds.y, pos: 'ne' },
      { x: bounds.x, y: bounds.y + bounds.height, pos: 'sw' },
      { x: bounds.x + bounds.width, y: bounds.y + bounds.height, pos: 'se' },
      { x: bounds.x + bounds.width / 2, y: bounds.y, pos: 'n' },
      { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height, pos: 's' },
      { x: bounds.x, y: bounds.y + bounds.height / 2, pos: 'w' },
      { x: bounds.x + bounds.width, y: bounds.y + bounds.height / 2, pos: 'e' },
      { x: bounds.x + bounds.width / 2, y: bounds.y - 30, pos: 'rotate' },
    ];

    for (const handle of handles) {
      const distance = Math.sqrt(Math.pow(x - handle.x, 2) + Math.pow(y - handle.y, 2));
      if (distance <= tolerance) {
        return handle.pos;
      }
    }

    return null;
  };

  const isPointInObject = (x: number, y: number, obj: AnyCanvasObject): boolean => {
    const bounds = getObjectBounds(obj);
    if (!bounds) return false;

    return x >= bounds.x && x <= bounds.x + bounds.width &&
           y >= bounds.y && y <= bounds.y + bounds.height;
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

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const { x, y } = getCoordinates(e);

    if (tool === 'select') {
      let foundObject = false;
      let clickedHandle: HandlePosition | null = null;

      if (selectedObjectId) {
        const selectedObj = objects.find(o => o.id === selectedObjectId);
        if (selectedObj) {
          clickedHandle = getClickedHandle(x, y, selectedObj);
          if (clickedHandle) {
            setDragHandle(clickedHandle);
            setDragStart({ x, y });
            setIsDrawing(true);
            return;
          }
        }
      }

      for (let i = objects.length - 1; i >= 0; i--) {
        if (isPointInObject(x, y, objects[i])) {
          setSelectedObjectId(objects[i].id);
          setDragStart({ x, y });
          foundObject = true;
          break;
        }
      }

      if (!foundObject) {
        setSelectedObjectId(null);
      }

      setIsDrawing(foundObject);
      return;
    }

    setIsDrawing(true);

    if (tool === 'pen' || tool === 'eraser') {
      setCurrentPath([{ x, y }]);
    } else {
      setTempShape({ start: { x, y }, current: { x, y } });
    }
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;

    e.preventDefault();
    const { x, y } = getCoordinates(e);

    if (tool === 'select' && selectedObjectId && dragStart) {
      if (dragHandle) {
        resizeObject(selectedObjectId, dragHandle, x, y, dragStart);
      } else {
        moveObject(selectedObjectId, x - dragStart.x, y - dragStart.y);
        setDragStart({ x, y });
      }
    } else if (tool === 'pen' || tool === 'eraser') {
      setCurrentPath(prev => [...prev, { x, y }]);
    } else {
      setTempShape(prev => prev ? { ...prev, current: { x, y } } : null);
    }
  };

  const moveObject = (objectId: string, dx: number, dy: number) => {
    setObjects(prev => prev.map(obj => {
      if (obj.id !== objectId) return obj;

      if (obj.type === 'rectangle') {
        const rectObj = obj as RectangleObject;
        return { ...rectObj, x: rectObj.x + dx, y: rectObj.y + dy };
      } else if (obj.type === 'circle') {
        const circleObj = obj as CircleObject;
        return { ...circleObj, x: circleObj.x + dx, y: circleObj.y + dy };
      } else if (obj.type === 'line') {
        const lineObj = obj as LineObject;
        return { ...lineObj, x1: lineObj.x1 + dx, y1: lineObj.y1 + dy, x2: lineObj.x2 + dx, y2: lineObj.y2 + dy };
      } else if (obj.type === 'image') {
        const imgObj = obj as ImageObject;
        return { ...imgObj, x: imgObj.x + dx, y: imgObj.y + dy };
      } else if (obj.type === 'path') {
        const pathObj = obj as PathObject;
        return { ...pathObj, points: pathObj.points.map(p => ({ x: p.x + dx, y: p.y + dy })) };
      }

      return obj;
    }));
  };

  const resizeObject = (objectId: string, handle: HandlePosition, x: number, y: number, startPos: { x: number; y: number }) => {
    setObjects(prev => prev.map(obj => {
      if (obj.id !== objectId) return obj;

      if (obj.type === 'rectangle') {
        const rectObj = obj as RectangleObject;
        let newRect = { ...rectObj };

        if (handle.includes('e')) {
          newRect.width = x - rectObj.x;
        } else if (handle.includes('w')) {
          const oldRight = rectObj.x + rectObj.width;
          newRect.x = x;
          newRect.width = oldRight - x;
        }

        if (handle.includes('s')) {
          newRect.height = y - rectObj.y;
        } else if (handle.includes('n')) {
          const oldBottom = rectObj.y + rectObj.height;
          newRect.y = y;
          newRect.height = oldBottom - y;
        }

        return newRect;
      } else if (obj.type === 'circle') {
        const circleObj = obj as CircleObject;
        const dx = x - circleObj.x;
        const dy = y - circleObj.y;
        const newRadius = Math.sqrt(dx * dx + dy * dy);
        return { ...circleObj, radius: newRadius };
      } else if (obj.type === 'image') {
        const imgObj = obj as ImageObject;
        let newImg = { ...imgObj };

        if (handle.includes('e')) {
          newImg.width = x - imgObj.x;
        } else if (handle.includes('w')) {
          const oldRight = imgObj.x + imgObj.width;
          newImg.x = x;
          newImg.width = oldRight - x;
        }

        if (handle.includes('s')) {
          newImg.height = y - imgObj.y;
        } else if (handle.includes('n')) {
          const oldBottom = imgObj.y + imgObj.height;
          newImg.y = y;
          newImg.height = oldBottom - y;
        }

        return newImg;
      }

      return obj;
    }));
  };

  const stopDrawing = () => {
    if (!isDrawing) return;

    if (tool === 'pen' || tool === 'eraser') {
      if (currentPath.length > 1) {
        const newPath: PathObject = {
          id: Math.random().toString(36).substring(2),
          type: 'path',
          color: color,
          lineWidth: tool === 'eraser' ? lineWidth * 3 : lineWidth,
          points: currentPath,
          isEraser: tool === 'eraser',
        };
        setObjects(prev => [...prev, newPath]);
        saveToHistory();
      }
      setCurrentPath([]);
    } else if (tempShape && tool !== 'select') {
      const { start, current } = tempShape;

      if (tool === 'rectangle') {
        const newRect: RectangleObject = {
          id: Math.random().toString(36).substring(2),
          type: 'rectangle',
          color: color,
          lineWidth: lineWidth,
          x: start.x,
          y: start.y,
          width: current.x - start.x,
          height: current.y - start.y,
        };
        setObjects(prev => [...prev, newRect]);
      } else if (tool === 'circle') {
        const radius = Math.sqrt(
          Math.pow(current.x - start.x, 2) + Math.pow(current.y - start.y, 2)
        );
        const newCircle: CircleObject = {
          id: Math.random().toString(36).substring(2),
          type: 'circle',
          color: color,
          lineWidth: lineWidth,
          x: start.x,
          y: start.y,
          radius: radius,
        };
        setObjects(prev => [...prev, newCircle]);
      } else if (tool === 'line') {
        const newLine: LineObject = {
          id: Math.random().toString(36).substring(2),
          type: 'line',
          color: color,
          lineWidth: lineWidth,
          x1: start.x,
          y1: start.y,
          x2: current.x,
          y2: current.y,
        };
        setObjects(prev => [...prev, newLine]);
      }

      setTempShape(null);
      saveToHistory();
    }

    setIsDrawing(false);
    setDragStart(null);
    setDragHandle(null);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExt = file.name.split('.').pop();
        const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('canvas-images')
          .upload(fileName, file);

        if (uploadError) {
          console.error('Upload error:', uploadError);
          continue;
        }

        const { data: { publicUrl } } = supabase.storage
          .from('canvas-images')
          .getPublicUrl(fileName);

        const img = new Image();
        img.onload = () => {
          const maxWidth = 300;
          const maxHeight = 300;
          let width = img.width;
          let height = img.height;

          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width *= ratio;
            height *= ratio;
          }

          const newImage: ImageObject = {
            id: Math.random().toString(36).substring(2),
            type: 'image',
            color: '#000000',
            lineWidth: 0,
            x: 50,
            y: 50,
            width,
            height,
            src: publicUrl,
            imageElement: img,
          };

          setObjects(prev => [...prev, newImage]);
          saveToHistory();
        };
        img.src = publicUrl;
      }
    } catch (error) {
      console.error('Error uploading files:', error);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const deleteSelectedObject = () => {
    if (!selectedObjectId) return;
    setObjects(prev => prev.filter(obj => obj.id !== selectedObjectId));
    setSelectedObjectId(null);
    saveToHistory();
  };

  const clearCanvas = () => {
    setObjects([]);
    setSelectedObjectId(null);
    setHistory([]);
    setHistoryStep(-1);
    saveToHistory();
    setShowClearConfirm(false);
  };

  const saveCurrentPage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    renderCanvas();
    const imageData = canvas.toDataURL('image/png');

    const updatedPages = [...pages];
    updatedPages[currentPageIndex] = {
      ...updatedPages[currentPageIndex],
      imageData,
    };
    setPages(updatedPages);
    onPagesChange(updatedPages);
  };

  const addPage = () => {
    if (packageType === 'basic' || pages.length >= MAX_STANDARD_PAGES) return;

    saveCurrentPage();

    const newPage: CanvasPage = {
      pageNumber: pages.length + 1,
      imageData: '',
      pageName: `Page ${pages.length + 1}`,
    };

    setPages([...pages, newPage]);
    setCurrentPageIndex(pages.length);
    setObjects([]);
    setSelectedObjectId(null);
    setHistory([]);
    setHistoryStep(-1);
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
    setObjects([]);
    setSelectedObjectId(null);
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
    setCanvasHeight(prev => prev + 200);
  };

  useEffect(() => {
    renderCanvas();
  }, [objects, selectedObjectId, tempShape, currentPath, context]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedObjectId && tool === 'select') {
        e.preventDefault();
        deleteSelectedObject();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedObjectId, tool]);

  useEffect(() => {
    if (packageType === 'basic' && pages.length > 1) {
      const firstPage = pages[0];
      setPages([firstPage]);
      setCurrentPageIndex(0);
      onPagesChange([firstPage]);
    }
  }, [packageType]);

  return (
    <div className="bg-white rounded-xl border-2 border-gray-200 p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-heading font-semibold text-lg text-navy flex items-center gap-2">
          <Pencil className="w-5 h-5 text-teal" />
          Sketch Your Design
        </h3>
        {objects.length > 0 && (
          <button
            type="button"
            onClick={downloadAllPages}
            className="flex items-center gap-2 text-sm text-teal hover:text-teal/80 font-semibold transition-colors"
          >
            <Download className="w-4 h-4" />
            Download All
          </button>
        )}
      </div>

      {packageType === 'standard' && (
        <div className="mb-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => goToPage(Math.max(0, currentPageIndex - 1))}
                disabled={currentPageIndex === 0}
                className="p-2 rounded-lg bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <span className="text-sm font-semibold text-navy">
                Page {currentPageIndex + 1} of {pages.length}
              </span>

              <button
                type="button"
                onClick={() => goToPage(Math.min(pages.length - 1, currentPageIndex + 1))}
                disabled={currentPageIndex === pages.length - 1}
                className="p-2 rounded-lg bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <input
                type="text"
                value={pages[currentPageIndex]?.pageName || ''}
                onChange={(e) => {
                  const updatedPages = [...pages];
                  updatedPages[currentPageIndex].pageName = e.target.value;
                  setPages(updatedPages);
                }}
                className="ml-2 px-3 py-1 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal"
                placeholder="Page name"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={addPage}
                disabled={pages.length >= MAX_STANDARD_PAGES}
                className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium bg-teal text-white hover:bg-teal/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Page {pages.length >= MAX_STANDARD_PAGES ? '(Max 7)' : ''}
              </button>

              {pages.length > 1 && (
                <button
                  type="button"
                  onClick={() => removePage(currentPageIndex)}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                >
                  <X className="w-4 h-4" />
                  Remove Page
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <p className="text-sm text-gray-600 mb-4">
        Draw your website layout. Use shapes, lines, and colors to visualize your design. Click Select to move and resize any element.
      </p>

      <div className="space-y-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTool('select')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all shadow-sm ${
                tool === 'select'
                  ? 'bg-teal text-white ring-2 ring-teal/30 shadow-md'
                  : 'bg-white text-gray-700 hover:bg-gray-50 hover:shadow border border-gray-200'
              }`}
            >
              <Move className="w-4 h-4" />
              Select
            </button>

            <button
              type="button"
              onClick={() => setTool('pen')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all shadow-sm ${
                tool === 'pen'
                  ? 'bg-teal text-white ring-2 ring-teal/30 shadow-md'
                  : 'bg-white text-gray-700 hover:bg-gray-50 hover:shadow border border-gray-200'
              }`}
            >
              <Pencil className="w-4 h-4" />
              Pen
            </button>

            <button
              type="button"
              onClick={() => setTool('eraser')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all shadow-sm ${
                tool === 'eraser'
                  ? 'bg-orange text-white ring-2 ring-orange/30 shadow-md'
                  : 'bg-white text-gray-700 hover:bg-gray-50 hover:shadow border border-gray-200'
              }`}
            >
              <Eraser className="w-4 h-4" />
              Eraser
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowShapesDropdown(!showShapesDropdown)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all shadow-sm ${
                  ['line', 'rectangle', 'circle'].includes(tool)
                    ? 'bg-teal text-white ring-2 ring-teal/30 shadow-md'
                    : 'bg-white text-gray-700 hover:bg-gray-50 hover:shadow border border-gray-200'
                }`}
              >
                {tool === 'line' && <Minus className="w-4 h-4" />}
                {tool === 'rectangle' && <Square className="w-4 h-4" />}
                {tool === 'circle' && <Circle className="w-4 h-4" />}
                {!['line', 'rectangle', 'circle'].includes(tool) && <Square className="w-4 h-4" />}
                Shapes
                <ChevronDown className="w-4 h-4" />
              </button>

              {showShapesDropdown && (
                <div className="absolute top-full left-0 mt-1 bg-white border-2 border-gray-200 rounded-lg shadow-lg z-50 min-w-[140px]">
                  <button
                    type="button"
                    onClick={() => {
                      setTool('line');
                      setShowShapesDropdown(false);
                    }}
                    className="flex items-center gap-2 px-4 py-2 w-full text-sm font-medium text-gray-700 hover:bg-teal hover:text-white transition-colors rounded-t-lg"
                  >
                    <Minus className="w-4 h-4" />
                    Line
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTool('rectangle');
                      setShowShapesDropdown(false);
                    }}
                    className="flex items-center gap-2 px-4 py-2 w-full text-sm font-medium text-gray-700 hover:bg-teal hover:text-white transition-colors"
                  >
                    <Square className="w-4 h-4" />
                    Rectangle
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTool('circle');
                      setShowShapesDropdown(false);
                    }}
                    className="flex items-center gap-2 px-4 py-2 w-full text-sm font-medium text-gray-700 hover:bg-teal hover:text-white transition-colors rounded-b-lg"
                  >
                    <Circle className="w-4 h-4" />
                    Circle
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700">Size:</label>
            <input
              type="range"
              min="1"
              max="10"
              value={lineWidth}
              onChange={(e) => setLineWidth(Number(e.target.value))}
              className="w-24"
            />
            <span className="text-sm text-gray-600 w-8">{lineWidth}px</span>
          </div>

          <label className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold bg-white text-gray-700 hover:bg-gray-50 hover:shadow transition-all shadow-sm border border-gray-200 cursor-pointer">
            <Upload className="w-4 h-4" />
            {uploading ? 'Uploading...' : 'Upload Image'}
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>

          <button
            type="button"
            onClick={undo}
            disabled={historyStep <= 0}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold bg-white text-gray-700 hover:bg-gray-50 hover:shadow disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm border border-gray-200"
          >
            <Undo className="w-4 h-4" />
            Undo
          </button>

          {selectedObjectId && tool === 'select' && (
            <button
              type="button"
              onClick={deleteSelectedObject}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold bg-red-50 text-red-600 hover:bg-red-100 hover:shadow transition-all shadow-sm border border-red-200"
            >
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowClearConfirm(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold bg-red-50 text-red-600 hover:bg-red-100 hover:shadow transition-all shadow-sm border border-red-200"
          >
            <Trash2 className="w-4 h-4" />
            Clear All
          </button>
        </div>

        {tool !== 'eraser' && tool !== 'select' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-sm font-semibold text-gray-700">Color:</span>
              <div className="flex items-center gap-2 flex-wrap">
                {colors.map((c) => (
                  <div key={c.value} className="flex flex-col items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setColor(c.value);
                        setCustomColor(c.value);
                      }}
                      className={`w-7 h-7 rounded-full border-2 transition-all shadow-sm ${
                        color === c.value
                          ? 'border-navy scale-110 ring-2 ring-navy ring-offset-2 shadow-md'
                          : 'border-gray-300 hover:scale-105 hover:border-gray-400 hover:shadow'
                      }`}
                      style={{ backgroundColor: c.value }}
                      title={c.name}
                    />
                    {showColorLabels && (
                      <span className="text-xs text-gray-600 font-medium">{c.name}</span>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowColorLabels(!showColorLabels)}
                className="ml-2 px-2 py-1 text-xs font-semibold bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-800 border border-gray-200 rounded transition-all shadow-sm hover:shadow"
              >
                {showColorLabels ? 'Hide Labels' : 'Show Labels'}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <label className="text-sm font-medium text-gray-700">Custom Color:</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={customColor}
                  onChange={(e) => {
                    setCustomColor(e.target.value);
                    setColor(e.target.value);
                  }}
                  className="w-12 h-10 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={customColor}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (/^#[0-9A-Fa-f]{0,6}$/.test(value)) {
                      setCustomColor(value);
                      if (/^#[0-9A-Fa-f]{6}$/.test(value)) {
                        setColor(value);
                      }
                    }
                  }}
                  placeholder="#1e3a5f"
                  className="w-28 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal font-mono"
                />
              </div>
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
            className="w-full cursor-crosshair touch-none"
            style={{ touchAction: 'none', height: `${canvasHeight}px` }}
          />
          {objects.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <p className="text-gray-400 text-sm">Start drawing your website layout here</p>
            </div>
          )}

          {showClearConfirm && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm">
              <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm mx-4">
                <h3 className="font-semibold text-lg text-navy mb-2">Clear Canvas?</h3>
                <p className="text-sm text-gray-600 mb-4">This will erase all your work on this page. This action cannot be undone.</p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(false)}
                    className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={increaseHeight}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium text-sm"
        >
          <Plus className="w-4 h-4" />
          Add More Vertical Space
        </button>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-sm text-gray-700">
            <span className="font-semibold text-navy">Tips:</span> Use Select tool to click and move any shape or drawing. Drag corner handles to resize. Press Delete to remove selected items. Draw boxes for sections, add labels for headers, and use shapes to show different elements.
          </p>
        </div>
      </div>
    </div>
  );
}
