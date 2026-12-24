import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { Handshake } from 'lucide-react';
import { FoldHandle, FoldMin, useFold } from 'data:text/javascript,export const FoldHandle=()=>null,FoldMin=()=>null,useFold=()=>({showPanel:true,cls:""});';
import { visitorPrice, visitorTradeCache, visitorTradeIssue, acceptVisitorTrade, declineVisitorVisit, visitorIntroduced } from '@/game/visitors';
export function traderCardMode(g, u, openId) {
    if (!u || !u.carryType)
        return 'hidden';
    if (openId !== u.id)
        return 'alert';
    return visitorIntroduced(g, u.team) ? 'choices' : 'introduction';
}
/** The one payment shown on the one-tap card: what the trader asked for if the village can pay it, else the cheapest valid payment. Real prices only. */
export function oneTapTradeOffer(g, u) {
    if (!u.carryType || u.visit?.phase !== 'waiting')
        return null;
    const goods = ['food', 'wood', 'stone', 'copper', 'iron'].filter(k => k !== u.carryType && (k !== 'iron' || g.tribe(0).age >= 2) && (k !== 'copper' || g.tribe(0).age >= 1));
    const valid = goods.map(k => ({ give: k, price: visitorPrice(g, u, k) })).filter((o) => typeof o.price === 'number' && o.price > 0 && !visitorTradeIssue(g, u, o.give));
    if (!valid.length)
        return null;
    const wanted = u.visit?.wanted ? valid.find(o => o.give === u.visit.wanted) : undefined;
    const pick = wanted ?? valid.sort((a, b) => a.price - b.price)[0];
    return { ...pick, wanted: !!wanted };
}
/** The trader waiting at the village whose card can be shown, if any (the map dock shows a Trader tab while there is one). */
export const waitingTrader = (g) => { const u = g.state.units.find(u => u.hp > 0 && u.visit?.phase === 'waiting' && u.visit.team === undefined && g.visibleAt(u.x, u.z)); return u?.carryType ? u : undefined; };
export function VisitingTrader({ engine, fold }) {
    return fold ? _jsx(HearthTrader, { engine: engine }) : _jsx(TraderCard, { engine: engine });
}
function HearthTrader({ engine }) {
    const f = useFold('trader');
    const g = engine.game, u = g.state.units.find(u => u.hp > 0 && u.visit?.phase === 'waiting' && u.visit.team === undefined && g.visibleAt(u.x, u.z));
    if (!u || !u.carryType)
        return null;
    if (!f.showPanel)
        return _jsx(FoldHandle, { f: f, icon: _jsx(Handshake, { size: 24 }), className: "at-trader" });
    return _jsxs("div", { className: 'hw-trader-wrap ' + f.cls, children: [_jsx(FoldMin, { f: f, className: "hw-trader-min" }), _jsx(TraderCard, { engine: engine })] });
}
function TraderCard({ engine }) {
    const [feedback, setFeedback] = useState(null), [openId, setOpenId] = useState(null);
    const g = engine.game, u = g.state.units.find(u => u.hp > 0 && u.visit?.phase === 'waiting' && u.visit.team === undefined && g.visibleAt(u.x, u.z));
    const mode = traderCardMode(g, u, openId);
    if (!u || mode === 'hidden')
        return null;
    const introduced = visitorIntroduced(g, u.team);
    // An introduced trader gets one folded card: what they carry, the payment they want, one-tap Accept or Decline.
    const offer = mode === 'alert' && introduced ? oneTapTradeOffer(g, u) : null;
    if (offer)
        return _jsxs("div", { className: "hud-panel pointer-events-auto absolute right-4 bottom-28 z-30 max-w-[min(20rem,calc(100vw-2rem))] rounded-xl p-3", role: "group", "aria-label": "Trader offer", children: [_jsxs("p", { children: [g.tribe(u.team).name, " trader \u00B7 quick trade"] }), _jsxs("p", { children: [_jsxs("strong", { children: ["Offers ", u.carry, " ", u.carryType] }), " \u00B7 wants ", _jsxs("strong", { children: [offer.price, " ", offer.give] }), offer.wanted ? '' : ' (their best price you can pay)'] }), feedback?.id === u.id && _jsx("p", { role: "status", className: "text-sm", children: feedback.reason }), _jsxs("div", { className: "mt-1 flex flex-wrap gap-1", children: [_jsx("button", { className: "min-h-11 min-w-11 rounded border px-3", onClick: () => { const result = acceptVisitorTrade(g, u.id, offer.give); setFeedback({ id: u.id, reason: result.reason }); if (!result.accepted)
                                g.banner(result.reason, 5); engine.pushHud(); }, children: "Accept" }), _jsx("button", { className: "min-h-11 min-w-11 rounded border px-3", onClick: () => { declineVisitorVisit(g, u.id); engine.pushHud(); }, title: "Return the goods and take your answer home; repeated unchanged offers stop.", children: "Decline" }), _jsx("button", { className: "min-h-11 min-w-11 px-2 underline", onClick: () => setOpenId(u.id), children: "Other payments" })] })] });
    // A small alert, never an automatic window: the card opens when the player asks.
    if (mode === 'alert')
        return _jsxs("button", { className: "hud-panel pointer-events-auto absolute right-4 bottom-28 z-30 rounded-xl px-3 py-2 min-h-11", onClick: () => setOpenId(u.id), children: [g.tribe(u.team).name, " trader at your village \u00B7 ", introduced ? 'quick trade' : 'first visit'] });
    if (mode === 'introduction')
        return _jsxs("div", { className: "hud-panel pointer-events-auto absolute right-4 bottom-28 z-30 max-w-xs rounded-xl p-3", children: [_jsxs("p", { children: [g.tribe(u.team).name, ": first visit from their trader, carrying ", u.carry, " ", u.carryType, "."] }), _jsx("p", { className: "text-sm", children: "Select the trader to meet them in person and hear the offer. Quick trades from this alert open after this first visit." }), _jsx("button", { className: "min-h-11 px-2", onClick: () => setOpenId(null), children: "Close" })] });
    const goods = ['food', 'wood', 'stone', 'copper', 'iron'];
    return _jsxs("div", { className: "hud-panel pointer-events-auto absolute right-4 bottom-28 z-30 max-w-xs rounded-xl p-3", children: [_jsxs("p", { children: [g.tribe(u.team).name, ": ", u.militia ? "armed visiting trader" : "visiting trader"] }), _jsxs("p", { children: ["Carrying ", u.carry, " ", u.carryType, ". Choose your payment:"] }), goods.filter(k => k !== u.carryType && (k !== 'iron' || g.tribe(0).age >= 2) && (k !== 'copper' || g.tribe(0).age >= 1)).map(k => {
                const price = visitorPrice(g, u, k), issue = visitorTradeIssue(g, u, k);
                return _jsxs("button", { className: "m-1 min-h-11 border rounded px-2", disabled: !!issue, title: issue || 'Purchased goods go into village stores', onClick: () => { const result = acceptVisitorTrade(g, u.id, k); setFeedback({ id: u.id, reason: result.reason }); if (!result.accepted)
                        g.banner(result.reason, 5); engine.pushHud(); }, children: ["Pay ", price, " ", k] }, k);
            }), _jsx("p", { className: "text-xs text-parchment-dim", children: visitorTradeCache(g, u) ? 'Purchases go into village stores.' : 'Meet this trader at a village cache to pay from stores.' }), feedback?.id === u.id && _jsx("p", { role: "status", className: "text-sm", children: feedback.reason }), _jsx("button", { className: "min-h-11 px-2", onClick: () => setOpenId(null), children: "Close" }), _jsx("button", { className: "min-h-11 px-2", onClick: () => { declineVisitorVisit(g, u.id); engine.pushHud(); }, title: "Return the goods and take your answer home; repeated unchanged offers stop.", children: "Decline visit" })] });
}
