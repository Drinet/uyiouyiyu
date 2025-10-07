import { useRef, useState, useEffect } from 'react';
import { Download, Trash2, Pencil, Eraser, Square, Circle, Minus, Plus, ChevronLeft, ChevronRight, X, Undo, Redo, ChevronDown, Paintbrush, Upload, Move, MousePointer, Eye, EyeOff, Lock, Unlock, MoreVertical, Grid3x3, Type, Image as ImageIcon, Copy, ChevronUp, Layers } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface CanvasPage {
  pageNumber: number;
  imageData: string;
  pageName: string;
}

interface SketchCanvasProps {
  packageType: 'basic' | 'standard';
  onPagesChange: (pages: CanvasPage[]) => void;
  initialPages?: CanvasPage[];
}

interface CanvasImage {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  src: string;
  visible: boolean;
  locked: boolean;
  name: string;
  imageElement?: HTMLImageElement;
}

interface SelectionBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function SketchCanvas({ packageType, onPagesChange, initialPages }: SketchCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [context, setContext] = useState<CanvasRenderingContext2D | null>(null);
  const [tool, setTool] = useState<'pen' | 'eraser' | 'rectangle' | 'circle' | 'line' | 'fill' | 'move' | 'select' | 'text' | 'icons' | 'grid'>('pen');
  const [images, setImages] = useState<CanvasImage[]>([]);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number } | null>(null);
  const [isResizing, setIsResizing] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [rotationStart, setRotationStart] = useState<{ angle: number; startAngle: number } | null>(null);
  const [shiftPressed, setShiftPressed] = useState(false);
  const [resizeHandle, setResizeHandle] = useState<'se' | 'sw' | 'ne' | 'nw' | null>(null);
  const [resizeStart, setResizeStart] = useState<{ x: number; y: number; imgX: number; imgY: number; imgWidth: number; imgHeight: number } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [selection, setSelection] = useState<SelectionBox | null>(null);
  const [selectionStart, setSelectionStart] = useState<{ x: number; y: number } | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<{ x: number; y: number } | null>(null);
  const [selectedContent, setSelectedContent] = useState<ImageData | null>(null);
  const [isDraggingSelection, setIsDraggingSelection] = useState(false);
  const [color, setColor] = useState('#1e3a5f');
  const [customColor, setCustomColor] = useState('#1e3a5f');
  const [lineWidth, setLineWidth] = useState(4);
  const [eraserSize, setEraserSize] = useState(12);
  const [fillOpacity, setFillOpacity] = useState(0.8);
  const [fillTolerance, setFillTolerance] = useState(10);
  const [showGrid, setShowGrid] = useState(false);
  const [gridSnap, setGridSnap] = useState(true);
  const GRID_SIZE = 40;
  const [textSize, setTextSize] = useState(16);
  const [textBold, setTextBold] = useState(false);
  const [textItalic, setTextItalic] = useState(false);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [textInput, setTextInput] = useState('');
  const [showLayersPanel, setShowLayersPanel] = useState(true);
  const [selectedLayers, setSelectedLayers] = useState<string[]>([]);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [startPos, setStartPos] = useState<{ x: number; y: number } | null>(null);
  const [canvasHeight, setCanvasHeight] = useState(600);
  const [savedCanvas, setSavedCanvas] = useState<string | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [historyStep, setHistoryStep] = useState(-1);
  const [showShapesDropdown, setShowShapesDropdown] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showColorLabels, setShowColorLabels] = useState(false);
  const [layerMenuId, setLayerMenuId] = useState<string | null>(null);

  const [pages, setPages] = useState<CanvasPage[]>(initialPages && initialPages.length > 0 ? initialPages : [{ pageNumber: 1, imageData: '', pageName: 'Front Page' }]);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);

  const MAX_STANDARD_PAGES = 7;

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

  const maxPageCount = packageType === 'basic' ? 1 : MAX_STANDARD_PAGES;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setShiftPressed(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setShiftPressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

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

    if (savedCanvas) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0);
      };
      img.src = savedCanvas;
    } else if (pages[currentPageIndex]?.imageData) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0);
      };
      img.src = pages[currentPageIndex].imageData;
    }

    saveToHistory();
  }, [canvasHeight, currentPageIndex]);

  const saveToHistory = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const imageData = canvas.toDataURL('image/png');
    const newHistory = history.slice(0, historyStep + 1);
    newHistory.push(imageData);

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

      const canvas = canvasRef.current;
      const ctx = context;
      if (!canvas || !ctx) return;

      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        saveCurrentPage();
      };
      img.src = history[newStep];
    }
  };

  const saveCurrentPage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const imageData = canvas.toDataURL('image/png');
    setSavedCanvas(imageData);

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
    setHasDrawn(false);
    setSavedCanvas(null);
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
    setHasDrawn(pages[index]?.imageData ? true : false);
    setSavedCanvas(pages[index]?.imageData || null);
    setHistory([]);
    setHistoryStep(-1);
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

    if (startR === fillR && startG === fillG && startB === fillB) return;

    const stack: [number, number][] = [[Math.floor(x), Math.floor(y)]];
    const visited = new Set<string>();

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

      if (r !== startR || g !== startG || b !== startB || a !== startA) continue;

      visited.add(key);
      pixels[pos] = fillR;
      pixels[pos + 1] = fillG;
      pixels[pos + 2] = fillB;
      pixels[pos + 3] = 255;

      stack.push([currentX + 1, currentY]);
      stack.push([currentX - 1, currentY]);
      stack.push([currentX, currentY + 1]);
      stack.push([currentX, currentY - 1]);
    }

    context.putImageData(imageData, 0, 0);
  };

  const getImageCenter = (img: CanvasImage) => {
    return {
      x: img.x + img.width / 2,
      y: img.y + img.height / 2
    };
  };

  const getRotationHandlePosition = (img: CanvasImage) => {
    const center = getImageCenter(img);
    const handleDistance = 30;
    const angle = img.rotation - Math.PI / 2;
    return {
      x: center.x + Math.cos(angle) * (img.height / 2 + handleDistance),
      y: center.y + Math.sin(angle) * (img.height / 2 + handleDistance)
    };
  };

  const isPointInRotationHandle = (x: number, y: number, img: CanvasImage): boolean => {
    const handlePos = getRotationHandlePosition(img);
    const distance = Math.sqrt(Math.pow(x - handlePos.x, 2) + Math.pow(y - handlePos.y, 2));
    return distance <= 12;
  };

  const getResizeHandle = (x: number, y: number, img: CanvasImage): 'se' | 'sw' | 'ne' | 'nw' | null => {
    const center = getImageCenter(img);
    const cos = Math.cos(img.rotation);
    const sin = Math.sin(img.rotation);

    const corners = {
      nw: { x: img.x, y: img.y },
      ne: { x: img.x + img.width, y: img.y },
      sw: { x: img.x, y: img.y + img.height },
      se: { x: img.x + img.width, y: img.y + img.height }
    };

    const rotatedCorners: { [key: string]: { x: number; y: number } } = {};
    Object.entries(corners).forEach(([key, corner]) => {
      const dx = corner.x - center.x;
      const dy = corner.y - center.y;
      rotatedCorners[key] = {
        x: center.x + dx * cos - dy * sin,
        y: center.y + dx * sin + dy * cos
      };
    });

    const handleSize = 12;
    for (const [key, corner] of Object.entries(rotatedCorners)) {
      const distance = Math.sqrt(Math.pow(x - corner.x, 2) + Math.pow(y - corner.y, 2));
      if (distance <= handleSize) {
        return key as 'se' | 'sw' | 'ne' | 'nw';
      }
    }

    return null;
  };

  const isPointInImage = (x: number, y: number, img: CanvasImage): boolean => {
    const center = getImageCenter(img);
    const cos = Math.cos(-img.rotation);
    const sin = Math.sin(-img.rotation);

    const dx = x - center.x;
    const dy = y - center.y;
    const rotatedX = dx * cos - dy * sin + center.x;
    const rotatedY = dx * sin + dy * cos + center.y;

    return (
      rotatedX >= img.x &&
      rotatedX <= img.x + img.width &&
      rotatedY >= img.y &&
      rotatedY <= img.y + img.height
    );
  };

  const handleImageClick = (x: number, y: number) => {
    for (let i = images.length - 1; i >= 0; i--) {
      const img = images[i];
      if (!img.visible || img.locked) continue;

      if (isPointInRotationHandle(x, y, img)) {
        setIsRotating(true);
        const center = getImageCenter(img);
        const angle = Math.atan2(y - center.y, x - center.x);
        setRotationStart({ angle: img.rotation, startAngle: angle });
        setSelectedImageId(img.id);
        return true;
      }

      const handle = getResizeHandle(x, y, img);
      if (handle) {
        setIsResizing(true);
        setResizeHandle(handle);
        setResizeStart({ x, y, imgX: img.x, imgY: img.y, imgWidth: img.width, imgHeight: img.height });
        setSelectedImageId(img.id);
        return true;
      }

      if (isPointInImage(x, y, img)) {
        setSelectedImageId(img.id);
        setDragOffset({ x: x - img.x, y: y - img.y });
        return true;
      }
    }
    return false;
  };

  const redrawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas || !context) return;

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    const drawImagesOnCanvas = () => {
      const loadedImages: { [key: string]: HTMLImageElement } = {};
      let loadedCount = 0;

      const visibleImages = images.filter(img => img.visible);
      if (visibleImages.length === 0) return;

      visibleImages.forEach(imgData => {
        if (!loadedImages[imgData.src]) {
          const image = new Image();
          image.onload = () => {
            loadedImages[imgData.src] = image;
            loadedCount++;

            if (loadedCount === visibleImages.length) {
              visibleImages.forEach(img => {
                const loadedImg = loadedImages[img.src];
                if (loadedImg) {
                  context.save();
                  const center = getImageCenter(img);
                  context.translate(center.x, center.y);
                  context.rotate(img.rotation);
                  context.translate(-center.x, -center.y);
                  context.drawImage(loadedImg, img.x, img.y, img.width, img.height);
                  context.restore();

                  if (img.id === selectedImageId) {
                    context.save();
                    context.translate(center.x, center.y);
                    context.rotate(img.rotation);
                    context.translate(-center.x, -center.y);

                    context.strokeStyle = '#0ea5e9';
                    context.lineWidth = 2;
                    context.strokeRect(img.x, img.y, img.width, img.height);

                    const handleSize = 8;
                    context.fillStyle = '#0ea5e9';
                    const corners = [
                      { x: img.x, y: img.y },
                      { x: img.x + img.width, y: img.y },
                      { x: img.x, y: img.y + img.height },
                      { x: img.x + img.width, y: img.y + img.height }
                    ];
                    corners.forEach(corner => {
                      context.fillRect(corner.x - handleSize, corner.y - handleSize, handleSize * 2, handleSize * 2);
                    });

                    context.restore();

                    const rotateHandlePos = getRotationHandlePosition(img);
                    context.beginPath();
                    context.arc(rotateHandlePos.x, rotateHandlePos.y, 8, 0, 2 * Math.PI);
                    context.fillStyle = '#0ea5e9';
                    context.fill();
                    context.strokeStyle = '#ffffff';
                    context.lineWidth = 2;
                    context.stroke();

                    context.beginPath();
                    context.moveTo(center.x, center.y - img.height / 2);
                    context.lineTo(rotateHandlePos.x, rotateHandlePos.y);
                    context.strokeStyle = '#0ea5e9';
                    context.lineWidth = 2;
                    context.stroke();
                  }
                }
              });
            }
          };
          image.src = imgData.src;
        }
      });
    };

    if (pages[currentPageIndex]?.imageData) {
      const img = new Image();
      img.onload = () => {
        context.drawImage(img, 0, 0);
        drawImagesOnCanvas();
      };
      img.src = pages[currentPageIndex].imageData;
    } else {
      drawImagesOnCanvas();
    }
  };

  const isPointInSelection = (x: number, y: number): boolean => {
    if (!selection) return false;
    return (
      x >= selection.x &&
      x <= selection.x + selection.width &&
      y >= selection.y &&
      y <= selection.y + selection.height
    );
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!context || !canvasRef.current) return;

    e.preventDefault();
    const { x, y } = getCoordinates(e);

    if (tool === 'fill') {
      floodFill(x, y, color);
      saveToHistory();
      saveCurrentPage();
      return;
    }

    if (tool === 'move') {
      if (handleImageClick(x, y)) {
        setIsDrawing(true);
        return;
      }
      setSelectedImageId(null);
      return;
    }

    if (tool === 'select') {
      if (selection && isPointInSelection(x, y)) {
        setIsDraggingSelection(true);
        setDragOffset({ x: x - selection.x, y: y - selection.y });
      } else {
        setSelection(null);
        setSelectedContent(null);
        setSelectionStart({ x, y });
      }
      setIsDrawing(true);
      return;
    }

    setIsDrawing(true);
    setHasDrawn(true);

    if (tool === 'pen' || tool === 'eraser') {
      context.beginPath();
      context.moveTo(x, y);
    } else {
      setStartPos({ x, y });
    }
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !context || !canvasRef.current) return;

    e.preventDefault();

    const { x, y } = getCoordinates(e);

    if (tool === 'move' && selectedImageId) {
      if (isRotating && rotationStart) {
        const img = images.find(i => i.id === selectedImageId);
        if (img) {
          const center = getImageCenter(img);
          const currentAngle = Math.atan2(y - center.y, x - center.x);
          let deltaAngle = currentAngle - rotationStart.startAngle;

          if (shiftPressed) {
            const snapAngle = 11.25 * Math.PI / 180;
            deltaAngle = Math.round(deltaAngle / snapAngle) * snapAngle;
          }

          const newRotation = rotationStart.angle + deltaAngle;

          const updatedImages = images.map(img =>
            img.id === selectedImageId
              ? { ...img, rotation: newRotation }
              : img
          );
          setImages(updatedImages);
        }
        return;
      } else if (isResizing && resizeStart && resizeHandle) {
        const updatedImages = images.map(img => {
          if (img.id === selectedImageId) {
            const dx = x - resizeStart.x;
            const dy = y - resizeStart.y;
            let newX = resizeStart.imgX;
            let newY = resizeStart.imgY;
            let newWidth = resizeStart.imgWidth;
            let newHeight = resizeStart.imgHeight;

            if (resizeHandle === 'se') {
              newWidth = resizeStart.imgWidth + dx;
              newHeight = resizeStart.imgHeight + dy;
            } else if (resizeHandle === 'sw') {
              newX = resizeStart.imgX + dx;
              newWidth = resizeStart.imgWidth - dx;
              newHeight = resizeStart.imgHeight + dy;
            } else if (resizeHandle === 'ne') {
              newY = resizeStart.imgY + dy;
              newWidth = resizeStart.imgWidth + dx;
              newHeight = resizeStart.imgHeight - dy;
            } else if (resizeHandle === 'nw') {
              newX = resizeStart.imgX + dx;
              newY = resizeStart.imgY + dy;
              newWidth = resizeStart.imgWidth - dx;
              newHeight = resizeStart.imgHeight - dy;
            }

            if (newWidth < 20) newWidth = 20;
            if (newHeight < 20) newHeight = 20;

            return { ...img, x: newX, y: newY, width: newWidth, height: newHeight };
          }
          return img;
        });
        setImages(updatedImages);
        return;
      } else if (dragOffset) {
        const updatedImages = images.map(img =>
          img.id === selectedImageId
            ? { ...img, x: x - dragOffset.x, y: y - dragOffset.y }
            : img
        );
        setImages(updatedImages);
        return;
      }
    }

    if (tool === 'select') {
      if (isDraggingSelection && selection && dragOffset && selectedContent) {
        const newX = x - dragOffset.x;
        const newY = y - dragOffset.y;
        setSelection({ ...selection, x: newX, y: newY });

        const canvas = canvasRef.current;
        if (historyStep >= 0 && history[historyStep]) {
          const img = new Image();
          img.onload = () => {
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.drawImage(img, 0, 0);

            context.putImageData(selectedContent, newX, newY);

            context.strokeStyle = '#0ea5e9';
            context.lineWidth = 2;
            context.setLineDash([5, 5]);
            context.strokeRect(newX, newY, selection.width, selection.height);
            context.setLineDash([]);
          };
          img.src = history[historyStep];
        }
      } else if (selectionStart) {
        setSelectionEnd({ x, y });
        const canvas = canvasRef.current;
        const width = x - selectionStart.x;
        const height = y - selectionStart.y;

        if (historyStep >= 0 && history[historyStep]) {
          const img = new Image();
          img.onload = () => {
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.drawImage(img, 0, 0);

            context.strokeStyle = '#0ea5e9';
            context.lineWidth = 2;
            context.setLineDash([5, 5]);
            context.strokeRect(selectionStart.x, selectionStart.y, width, height);
            context.setLineDash([]);
          };
          img.src = history[historyStep];
        }
      }
      return;
    }

    if (tool === 'pen') {
      context.globalCompositeOperation = 'source-over';
      context.strokeStyle = color;
      context.lineWidth = lineWidth;
      context.lineTo(x, y);
      context.stroke();
    } else if (tool === 'eraser') {
      context.globalCompositeOperation = 'destination-out';
      context.lineWidth = lineWidth * 3;
      context.lineTo(x, y);
      context.stroke();
    } else if (startPos) {
      const canvas = canvasRef.current;

      if (historyStep >= 0 && history[historyStep]) {
        const img = new Image();
        img.onload = () => {
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.drawImage(img, 0, 0);

          context.globalCompositeOperation = 'source-over';
          context.strokeStyle = color;
          context.fillStyle = color;
          context.lineWidth = lineWidth;

          if (tool === 'rectangle') {
            const width = x - startPos.x;
            const height = y - startPos.y;
            context.strokeRect(startPos.x, startPos.y, width, height);
          } else if (tool === 'circle') {
            const radius = Math.sqrt(Math.pow(x - startPos.x, 2) + Math.pow(y - startPos.y, 2));
            context.beginPath();
            context.arc(startPos.x, startPos.y, radius, 0, 2 * Math.PI);
            context.stroke();
          } else if (tool === 'line') {
            context.beginPath();
            context.moveTo(startPos.x, startPos.y);
            context.lineTo(x, y);
            context.stroke();
          }
        };
        img.src = history[historyStep];
      }
    }
  };

  const stopDrawing = () => {
    if (!context || !canvasRef.current) return;

    if (tool === 'move' && selectedImageId && isDrawing) {
      setImages(prev => prev.map(img => img));
      redrawCanvas();
      saveToHistory();
      saveCurrentPage();
    }

    if (isResizing) {
      setIsResizing(false);
      setResizeHandle(null);
      setResizeStart(null);
      saveToHistory();
      saveCurrentPage();
    }

    if (isRotating) {
      setIsRotating(false);
      setRotationStart(null);
      saveToHistory();
      saveCurrentPage();
    }

    if (tool === 'select' && isDrawing) {
      if (isDraggingSelection && selection && selectedContent) {
        const canvas = canvasRef.current;
        if (historyStep >= 0 && history[historyStep]) {
          const img = new Image();
          img.onload = () => {
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.drawImage(img, 0, 0);
            context.putImageData(selectedContent, selection.x, selection.y);
            saveToHistory();
            saveCurrentPage();
          };
          img.src = history[historyStep];
        }
        setIsDraggingSelection(false);
      } else if (selectionStart && selectionEnd && !isDraggingSelection) {
        const width = Math.abs(selectionEnd.x - selectionStart.x);
        const height = Math.abs(selectionEnd.y - selectionStart.y);
        const x = Math.min(selectionStart.x, selectionEnd.x);
        const y = Math.min(selectionStart.y, selectionEnd.y);

        if (width > 5 && height > 5) {
          const imageData = context.getImageData(x, y, width, height);
          setSelectedContent(imageData);
          setSelection({ x, y, width, height });

          if (historyStep >= 0 && history[historyStep]) {
            const img = new Image();
            img.onload = () => {
              context.clearRect(0, 0, canvas.width, canvas.height);
              context.drawImage(img, 0, 0);
              context.clearRect(x, y, width, height);

              context.strokeStyle = '#0ea5e9';
              context.lineWidth = 2;
              context.setLineDash([5, 5]);
              context.strokeRect(x, y, width, height);
              context.setLineDash([]);
              saveToHistory();
            };
            img.src = history[historyStep];
          }
        }
        setSelectionStart(null);
        setSelectionEnd(null);
      }
    }

    setIsDrawing(false);
    context.closePath();
    setStartPos(null);
    setDragOffset(null);

    if (tool !== 'select' || isDraggingSelection) {
      saveToHistory();
      saveCurrentPage();
    }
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

          const newImage: CanvasImage = {
            id: Math.random().toString(36).substring(2),
            x: 50,
            y: 50,
            width,
            height,
            rotation: 0,
            src: publicUrl,
            visible: true,
            locked: false,
            name: file.name.replace(/\.[^/.]+$/, ''),
          };

          setImages(prev => [...prev, newImage]);
          setHasDrawn(true);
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

  useEffect(() => {
    redrawCanvas();
  }, [images, selectedImageId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedImageId) {
        e.preventDefault();
        deleteSelectedImage();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedImageId]);

  const deleteSelectedImage = () => {
    setImages(prev => prev.filter(img => img.id !== selectedImageId));
    setSelectedImageId(null);
    setTimeout(() => {
      redrawCanvas();
      saveToHistory();
      saveCurrentPage();
    }, 0);
  };

  const toggleImageVisibility = (id: string) => {
    setImages(prev => prev.map(img =>
      img.id === id ? { ...img, visible: !img.visible } : img
    ));
  };

  const toggleImageLock = (id: string) => {
    setImages(prev => prev.map(img =>
      img.id === id ? { ...img, locked: !img.locked } : img
    ));
  };

  const deleteImage = (id: string) => {
    setImages(prev => prev.filter(img => img.id !== id));
    if (selectedImageId === id) {
      setSelectedImageId(null);
    }
    setTimeout(() => {
      redrawCanvas();
      saveToHistory();
      saveCurrentPage();
    }, 0);
  };

  const duplicateImage = (id: string) => {
    const img = images.find(i => i.id === id);
    if (img) {
      const newImage: CanvasImage = {
        ...img,
        id: Math.random().toString(36).substring(2),
        x: img.x + 20,
        y: img.y + 20,
        name: `${img.name} copy`
      };
      setImages(prev => [...prev, newImage]);
    }
  };

  const moveLayerUp = (id: string) => {
    const index = images.findIndex(img => img.id === id);
    if (index < images.length - 1) {
      const newImages = [...images];
      [newImages[index], newImages[index + 1]] = [newImages[index + 1], newImages[index]];
      setImages(newImages);
    }
  };

  const moveLayerDown = (id: string) => {
    const index = images.findIndex(img => img.id === id);
    if (index > 0) {
      const newImages = [...images];
      [newImages[index], newImages[index - 1]] = [newImages[index - 1], newImages[index]];
      setImages(newImages);
    }
  };

  const clearCanvas = () => {
    if (!context || !canvasRef.current) return;

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    setHasDrawn(false);
    setHistory([]);
    setHistoryStep(-1);
    saveToHistory();
    saveCurrentPage();
    setShowClearConfirm(false);
  };

  const increaseHeight = () => {
    saveCurrentPage();
    setCanvasHeight(prev => prev + 200);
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
        {hasDrawn && (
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
        Draw your website layout. Use shapes, lines, and colors to visualize your design.
      </p>

      <div className="flex gap-4">
        <div className="flex-1 space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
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

              <button
                type="button"
                onClick={() => setTool('fill')}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all shadow-sm ${
                  tool === 'fill'
                    ? 'bg-teal text-white ring-2 ring-teal/30 shadow-md'
                    : 'bg-white text-gray-700 hover:bg-gray-50 hover:shadow border border-gray-200'
                }`}
              >
                <Paintbrush className="w-4 h-4" />
                Fill
              </button>

              <button
                type="button"
                onClick={() => {
                  setTool('select');
                  setSelection(null);
                  setSelectedContent(null);
                  setSelectionStart(null);
                }}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all shadow-sm ${
                  tool === 'select'
                    ? 'bg-teal text-white ring-2 ring-teal/30 shadow-md'
                    : 'bg-white text-gray-700 hover:bg-gray-50 hover:shadow border border-gray-200'
                }`}
                title="Select and move drawn elements"
              >
                <MousePointer className="w-4 h-4" />
                Select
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

            <button
              type="button"
              onClick={() => setTool('move')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition-all shadow-sm ${
                tool === 'move'
                  ? 'bg-teal text-white ring-2 ring-teal/30 shadow-md'
                  : 'bg-white text-gray-700 hover:bg-gray-50 hover:shadow border border-gray-200'
              }`}
              title="Move and resize uploaded images"
            >
              <Move className="w-4 h-4" />
              Move/Resize
            </button>

            <label className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold bg-white text-gray-700 hover:bg-gray-50 hover:shadow transition-all shadow-sm border border-gray-200 cursor-pointer">
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Upload'}
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileUpload}
                className="hidden"
                disabled={uploading}
              />
            </label>
            </div>

            <div className="flex items-center gap-2">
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

            <button
              type="button"
              onClick={undo}
              disabled={historyStep <= 0}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold bg-white text-gray-700 hover:bg-gray-50 hover:shadow disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm border border-gray-200"
            >
              <Undo className="w-4 h-4" />
              Undo
            </button>

            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold bg-red-50 text-red-600 hover:bg-red-100 hover:shadow transition-all shadow-sm border border-red-200"
            >
              <Trash2 className="w-4 h-4" />
              Clear
            </button>
          </div>
          </div>

          {tool !== 'eraser' && tool !== 'move' && tool !== 'select' && (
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
            {selectedImageId && tool === 'move' && (() => {
              const selectedImg = images.find(img => img.id === selectedImageId);
              if (!selectedImg) return null;
              const canvas = canvasRef.current;
              if (!canvas) return null;
              const rect = canvas.getBoundingClientRect();
              const scaleX = rect.width / canvas.width;
              const scaleY = rect.height / canvas.height;
              const center = getImageCenter(selectedImg);
              return (
                <div
                  className="absolute bg-red-500 text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 shadow-lg hover:bg-red-600 transition-colors cursor-pointer"
                  style={{
                    left: `${center.x * scaleX}px`,
                    top: `${(center.y + selectedImg.height / 2) * scaleY + 40}px`,
                    transform: 'translateX(-50%)',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteSelectedImage();
                  }}
                >
                  <Trash2 className="w-3 h-3" />
                  Delete (Del)
                </div>
              );
            })()}
            {!hasDrawn && (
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
              <span className="font-semibold text-navy">Tips:</span> Draw boxes for sections, add labels for headers/navigation, indicate where images should go, mark button locations, and use shapes and colors to show different elements. Use the Move/Resize tool to reposition images by dragging them, rotate using the top handle (hold Shift for 11.25° increments), or resize by dragging corner handles. Press DEL or Backspace to delete selected images.
            </p>
          </div>
        </div>

        <div className="w-64 bg-gray-900 rounded-lg p-4 text-white">
          <h4 className="text-sm font-semibold mb-3 flex items-center justify-between">
            <span>Layers</span>
            <span className="text-xs text-gray-400">{images.length}</span>
          </h4>
          <div className="space-y-1 max-h-[600px] overflow-y-auto">
            {images.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-8">No layers yet</p>
            ) : (
              [...images].reverse().map((img, index) => (
                <div
                  key={img.id}
                  className={`group relative rounded p-2 cursor-pointer transition-colors ${
                    selectedImageId === img.id ? 'bg-blue-500' : 'bg-gray-800 hover:bg-gray-700'
                  }`}
                  onClick={() => {
                    setSelectedImageId(img.id);
                    setTool('move');
                  }}
                >
                  <div className="flex items-center gap-2">
                    <div className="w-12 h-12 bg-gray-700 rounded overflow-hidden flex-shrink-0">
                      <img
                        src={img.src}
                        alt={img.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{img.name}</p>
                      <p className="text-xs text-gray-400">
                        {Math.round(img.width)} × {Math.round(img.height)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleImageVisibility(img.id);
                        }}
                        className="p-1 hover:bg-gray-600 rounded"
                        title={img.visible ? 'Hide layer' : 'Show layer'}
                      >
                        {img.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleImageLock(img.id);
                        }}
                        className="p-1 hover:bg-gray-600 rounded"
                        title={img.locked ? 'Unlock layer' : 'Lock layer'}
                      >
                        {img.locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                      </button>
                      <div className="relative">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setLayerMenuId(layerMenuId === img.id ? null : img.id);
                          }}
                          className="p-1 hover:bg-gray-600 rounded"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {layerMenuId === img.id && (
                          <div className="absolute right-0 top-full mt-1 bg-gray-800 border border-gray-700 rounded shadow-lg z-50 min-w-[120px]">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                duplicateImage(img.id);
                                setLayerMenuId(null);
                              }}
                              className="w-full text-left px-3 py-2 text-xs hover:bg-gray-700 rounded-t"
                            >
                              Duplicate
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                moveLayerUp(img.id);
                                setLayerMenuId(null);
                              }}
                              className="w-full text-left px-3 py-2 text-xs hover:bg-gray-700"
                              disabled={index === 0}
                            >
                              Move Up
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                moveLayerDown(img.id);
                                setLayerMenuId(null);
                              }}
                              className="w-full text-left px-3 py-2 text-xs hover:bg-gray-700"
                              disabled={index === images.length - 1}
                            >
                              Move Down
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteImage(img.id);
                                setLayerMenuId(null);
                              }}
                              className="w-full text-left px-3 py-2 text-xs hover:bg-red-600 rounded-b text-red-400"
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
