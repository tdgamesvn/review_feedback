import { memo } from 'react';

interface ColorPaletteProps {
    activeColor: string;
    onColorChange: (color: string) => void;
}

const COLORS = [
    { name: 'Red', hex: '#FF4444' },
    { name: 'Green', hex: '#22c55e' },
    { name: 'Blue', hex: '#3b82f6' },
    { name: 'Yellow', hex: '#f59e0b' },
    { name: 'Orange', hex: '#f97316' },
    { name: 'Purple', hex: '#a855f7' },
    { name: 'Cyan', hex: '#4ecdc4' },
    { name: 'White', hex: '#e2e8f0' },
];

function ColorPalette({ activeColor, onColorChange }: ColorPaletteProps) {
    return (
        <div className="ss-color-palette">
            {COLORS.map(c => (
                <button
                    key={c.hex}
                    className={`ss-color-dot ${activeColor === c.hex ? 'active' : ''}`}
                    style={{ background: c.hex }}
                    onClick={() => onColorChange(c.hex)}
                    title={c.name}
                />
            ))}
        </div>
    );
}

export default memo(ColorPalette);
export { COLORS };
