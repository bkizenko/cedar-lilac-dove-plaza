import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { layout } from './hearth/hudLayout';
import { placeTip } from './tooltipPlace';
/** Brief game help on hover/focus, outside scrolling HUD panels. */
export function GameTooltip({ title, description, children }) {
    const id = useId(), [position, setPosition] = useState(null), anchorRect = useRef(null), tip = useRef(null);
    // UI5 / BT10-8: once the tip is on screen, measure it and re-place it so a tall tip is never clipped above or below the viewport.
    useLayoutEffect(() => { const el = tip.current, a = anchorRect.current; if (!position || !el || !a)
        return; const next = placeTip(a, el.getBoundingClientRect().height, { w: window.innerWidth, h: window.innerHeight }); if (next.top !== position.top || next.above !== position.above || next.left !== position.left)
        setPosition(next); });
    /** Hover tips follow the HUD "Tips" panel: minimised, no tooltip bubbles open (every control keeps its aria-label). */
    const show = (element) => { if (layout.isCollapsed('tips'))
        return; const r = element.getBoundingClientRect(); anchorRect.current = { left: r.left, top: r.top, bottom: r.bottom, width: r.width }; setPosition(placeTip(anchorRect.current, 0, { w: window.innerWidth, h: window.innerHeight })); };
    return _jsxs("span", { className: "game-tooltip-anchor", "data-tooltip-title": title, "data-tooltip-description": description, "aria-describedby": position ? id : undefined, onMouseEnter: e => show(e.currentTarget), onMouseLeave: () => setPosition(null), onFocusCapture: e => show(e.currentTarget), onBlurCapture: () => setPosition(null), onKeyDown: e => { if (e.key === 'Escape')
            setPosition(null); }, children: [children, position && typeof document !== 'undefined' && createPortal(_jsxs("div", { ref: tip, role: "tooltip", id: id, className: "game-tooltip", style: { left: position.left, top: position.top, transform: position.above ? 'translateY(-100%)' : undefined }, children: [_jsx("strong", { children: title }), description && _jsx("span", { children: description })] }), document.body)] });
}
