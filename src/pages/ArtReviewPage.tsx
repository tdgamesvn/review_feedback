import { useState, useRef, useCallback, useEffect } from 'react';
import { Upload, Eye, EyeOff, ChevronRight, Layers, MessageSquare, Pencil, Square, Circle, Type, ArrowUp, MapPin, MousePointer, ZoomIn, ZoomOut } from 'lucide-react';
import Psd from '@webtoon/psd';
import type { PSDLayerInfo, AnnotationToolType } from '../types/feedback';
import FeedbackPanel from '../components/feedback/FeedbackPanel';
import AnnotationOverlay, { type AnnotationItem } from '../components/viewer/AnnotationOverlay';

export default function ArtReviewPage() {
    const [psdFile, setPsdFile] = useState<Psd | null>(null);
    const [fileName, setFileName] = useState('');
    const [layers, setLayers] = useState<PSDLayerInfo[]>([]);
    const [layerVisibility, setLayerVisibility] = useState<Record<string, boolean>>({});
    const [loading, setLoading] = useState(false);
    const [activeTool, setActiveTool] = useState<AnnotationToolType>('select');
    const [showFeedback, setShowFeedback] = useState(true);
    const [showLayers, setShowLayers] = useState(true);
    const [zoom, setZoom] = useState(1);
    const [dragOver, setDragOver] = useState(false);
    const [annotations, setAnnotations] = useState<AnnotationItem[]>([]);
    const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileUpload = useCallback(async (file: File) => {
        if (!file.name.match(/\.(psd|psb)$/i)) {
            alert('Please upload a PSD or PSB file');
            return;
        }

        setLoading(true);
        setFileName(file.name);

        try {
            const buffer = await file.arrayBuffer();
            const psd = Psd.parse(buffer);
            setPsdFile(psd);
            setCanvasSize({ width: psd.width, height: psd.height });

            // Build layer tree
            const buildLayerTree = (children: Psd['children'], counter = { value: 0 }): PSDLayerInfo[] => {
                return children.map((child) => {
                    const id = `layer-${counter.value++}`;
                    const info: PSDLayerInfo = {
                        id,
                        name: child.name,
                        type: child.type === 'Group' ? 'group' : 'layer',
                        visible: !('isHidden' in child && child.isHidden),
                        opacity: ('opacity' in child ? (child.opacity as number) : 255) / 255,
                        compositeOrder: counter.value,
                    };
                    if ('children' in child && child.children) {
                        info.children = buildLayerTree(child.children as unknown as typeof psd.children, counter);
                    }
                    return info;
                });
            };

            const layerTree = buildLayerTree(psd.children);
            setLayers(layerTree);

            // Initialize visibility state
            const visibility: Record<string, boolean> = {};
            const setAllVisibility = (items: PSDLayerInfo[]) => {
                items.forEach(item => {
                    visibility[item.id] = item.visible;
                    if (item.children) setAllVisibility(item.children);
                });
            };
            setAllVisibility(layerTree);
            setLayerVisibility(visibility);

            // Render composite to canvas
            renderPSD(psd);
        } catch (err) {
            console.error('Failed to parse PSD:', err);
            alert('Failed to parse PSD file. Make sure it is a valid PSD/PSB file.');
        } finally {
            setLoading(false);
        }
    }, []);

    const renderPSD = useCallback((psd: Psd) => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        canvas.width = psd.width;
        canvas.height = psd.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const compositeData = psd.composite() as any;
        const pixelData = compositeData instanceof Uint8ClampedArray
            ? compositeData
            : new Uint8ClampedArray(compositeData);
        const imageData = new ImageData(
            pixelData,
            psd.width,
            psd.height
        );
        ctx.putImageData(imageData, 0, 0);
    }, []);

    useEffect(() => {
        if (psdFile) {
            renderPSD(psdFile);
        }
    }, [psdFile, renderPSD]);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files[0];
        if (file) handleFileUpload(file);
    }, [handleFileUpload]);

    const toggleLayerVisibility = (layerId: string) => {
        setLayerVisibility(prev => ({ ...prev, [layerId]: !prev[layerId] }));
    };

    const annotationTools: { tool: AnnotationToolType; icon: typeof MousePointer; label: string }[] = [
        { tool: 'select', icon: MousePointer, label: 'Select' },
        { tool: 'pen', icon: Pencil, label: 'Draw' },
        { tool: 'rectangle', icon: Square, label: 'Rectangle' },
        { tool: 'circle', icon: Circle, label: 'Circle' },
        { tool: 'arrow', icon: ArrowUp, label: 'Arrow' },
        { tool: 'text', icon: Type, label: 'Text' },
        { tool: 'pin', icon: MapPin, label: 'Pin' },
    ];

    // Render layer tree recursively
    const renderLayerItem = (layer: PSDLayerInfo, depth = 0) => {
        const isVisible = layerVisibility[layer.id] ?? layer.visible;
        return (
            <div key={layer.id}>
                <div
                    className={`layer-item ${!isVisible ? 'hidden-layer' : ''}`}
                    style={{ paddingLeft: `${depth * 16 + 8}px` }}
                >
                    <button
                        className="layer-visibility"
                        onClick={(e) => { e.stopPropagation(); toggleLayerVisibility(layer.id); }}
                        title={isVisible ? 'Hide layer' : 'Show layer'}
                    >
                        {isVisible ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    {layer.type === 'group' && (
                        <ChevronRight size={12} style={{ color: 'var(--color-text-muted)' }} />
                    )}
                    <span className="layer-name">{layer.name}</span>
                    <span className="layer-opacity">{Math.round((layer.opacity ?? 1) * 100)}%</span>
                </div>
                {layer.children && layer.children.map(child => renderLayerItem(child, depth + 1))}
            </div>
        );
    };

    if (!psdFile) {
        return (
            <div className="app-viewer" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div
                    className={`upload-zone ${dragOver ? 'drag-over' : ''}`}
                    style={{ maxWidth: 480 }}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                >
                    <Upload size={48} />
                    <p className="upload-text-primary">
                        {loading ? 'Parsing PSD...' : 'Drop PSD/PSB file here'}
                    </p>
                    <p>or click to browse</p>
                    <p style={{ fontSize: 'var(--text-xs)' }}>Supports .psd and .psb files up to 100MB</p>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".psd,.psb"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFileUpload(file);
                        }}
                    />
                    {loading && <div className="spinner" style={{ width: 32, height: 32 }} />}
                </div>
            </div>
        );
    }

    return (
        <>
            {/* Layer Panel (Left) */}
            {showLayers && (
                <div style={{
                    width: 240, minWidth: 240,
                    background: 'var(--color-bg-secondary)',
                    borderRight: '1px solid var(--color-border)',
                    display: 'flex', flexDirection: 'column', overflow: 'hidden'
                }}>
                    <div className="panel-header">
                        <h3 style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
                            <Layers size={16} /> Layers
                        </h3>
                        <span className="badge badge-accent" style={{ fontSize: 'var(--text-xs)' }}>
                            {fileName}
                        </span>
                    </div>
                    <div className="panel-body">
                        {layers.map(layer => renderLayerItem(layer))}
                    </div>
                </div>
            )}

            {/* Main Viewer */}
            <div className="app-viewer">
                {/* Toolbar */}
                <div className="toolbar">
                    <button
                        className={`btn btn-icon btn-ghost ${showLayers ? 'active' : ''}`}
                        onClick={() => setShowLayers(!showLayers)}
                        title="Toggle Layers"
                    >
                        <Layers size={16} />
                    </button>

                    <div className="toolbar-divider" />

                    {annotationTools.map(({ tool, icon: Icon, label }) => (
                        <button
                            key={tool}
                            className={`btn btn-icon btn-ghost ${activeTool === tool ? 'active' : ''}`}
                            onClick={() => setActiveTool(tool)}
                            title={label}
                        >
                            <Icon size={16} />
                        </button>
                    ))}

                    <div className="toolbar-divider" />

                    <button className="btn btn-icon btn-ghost" onClick={() => setZoom(z => Math.min(z + 0.25, 5))} title="Zoom In">
                        <ZoomIn size={16} />
                    </button>
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)', minWidth: 40, textAlign: 'center' }}>
                        {Math.round(zoom * 100)}%
                    </span>
                    <button className="btn btn-icon btn-ghost" onClick={() => setZoom(z => Math.max(z - 0.25, 0.1))} title="Zoom Out">
                        <ZoomOut size={16} />
                    </button>

                    <div style={{ flex: 1 }} />

                    <button
                        className={`btn btn-ghost btn-sm ${showFeedback ? 'active' : ''}`}
                        onClick={() => setShowFeedback(!showFeedback)}
                    >
                        <MessageSquare size={14} /> Feedback
                    </button>
                </div>

                {/* Canvas Area with Annotation Overlay */}
                <div style={{
                    flex: 1, overflow: 'auto', display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                    background: 'repeating-conic-gradient(var(--color-bg-elevated) 0% 25%, var(--color-bg-primary) 0% 50%) 50% / 20px 20px'
                }}>
                    <div style={{
                        position: 'relative',
                        transform: `scale(${zoom})`,
                        transformOrigin: 'center',
                        transition: 'transform 0.15s ease',
                    }}>
                        <canvas
                            ref={canvasRef}
                            style={{
                                display: 'block',
                                imageRendering: zoom > 2 ? 'pixelated' : 'auto',
                            }}
                        />

                        {/* Annotation overlay on top of PSD canvas */}
                        <AnnotationOverlay
                            width={canvasSize.width}
                            height={canvasSize.height}
                            activeTool={activeTool}
                            annotations={annotations}
                            onAnnotationsChange={setAnnotations}
                        />
                    </div>
                </div>
            </div>

            {/* Feedback Panel (Right) */}
            {showFeedback && (
                <FeedbackPanel
                    reviewType="art"
                    onClose={() => setShowFeedback(false)}
                />
            )}
        </>
    );
}
