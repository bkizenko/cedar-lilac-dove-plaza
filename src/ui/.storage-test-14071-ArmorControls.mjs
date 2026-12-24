import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Shield } from 'lucide-react';
import { personName } from '../game/people';
import { ARMOR_RULES } from '../game/armor';
import { useOwnerReadModels } from './useOwnerReadModels';
import { GameTooltip } from './.storage-test-14071-GameTooltip.mjs';
import { GameDisclosure } from './.storage-test-14071-GameDisclosure.mjs';
export function ArmorControls({ engine, people, run, button = 'rounded-md border border-bronze/40 px-2 py-1 text-xs disabled:opacity-50' }) {
    const g = engine.game, owned = people.filter(u => u.hp > 0 && u.team === 0 && !u.prisoner).slice(0, 128), queries = owned.map(u => ({ kind: 'armor-choice', unitId: u.id })), read = useOwnerReadModels(engine, queries);
    const rows = owned.map(u => ({ u, ...read({ kind: 'armor-choice', unitId: u.id }) }));
    const ready = rows.filter(r => r.model && !r.model.wornArmorId && !r.model.request);
    const waiting = rows.filter(r => r.model?.request);
    const details = rows.map(({ u, model, issue: readIssue }) => {
        const worn = model?.wornArmorId === undefined ? undefined : g.state.armor?.assets.find(a => a.id === model.wornArmorId), available = model?.availableArmorId === undefined ? undefined : g.state.armor?.assets.find(a => a.id === model.availableArmorId), issue = readIssue || model?.issue;
        return _jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx(GameTooltip, { title: `${personName(u)} · ${worn ? 'Padded armor' : 'No armor'}`, description: `Up to ${Math.round(ARMOR_RULES.protection * 100)}% combat protection, reduced by wear. ${Math.round((1 - ARMOR_RULES.movementMultiplier) * 100)}% slower on foot. Clothing remains separate.`, children: _jsxs("span", { className: "inline-flex items-center gap-1", children: [_jsx(Shield, { className: "size-3.5" }), owned.length > 1 && personName(u), worn ? `${Math.round(worn.condition * 100)}%` : 'No armor'] }) }), worn ? _jsxs(_Fragment, { children: [_jsx("progress", { "aria-label": "Armor condition", max: 1, value: worn.condition, className: "h-1.5 w-12 accent-bronze" }), _jsx("button", { className: button, onClick: () => run({ kind: 'unequip-armor', unitId: u.id }), children: "Put away" })] })
                    : model?.request ? _jsxs(_Fragment, { children: [_jsx("span", { role: "status", children: model.request }), _jsx("button", { className: button, onClick: () => run({ kind: 'request-armor', unitIds: [u.id], cancel: true }), children: "Cancel armor request" })] })
                        : available && !issue ? _jsxs("button", { className: button, onClick: () => run({ kind: 'equip-armor', unitId: u.id, armorId: available.id }), children: ["Equip \u00B7 ", Math.round(available.condition * 100), "%"] })
                            : model ? _jsx(GameTooltip, { title: "Get armor", description: `Collect existing armor when free, or request sewing at a finished clothing shelter. Costs ${ARMOR_RULES.cloth} cloth and ${ARMOR_RULES.cordage} cordage only if new armor is made.`, children: _jsx("button", { className: button, onClick: () => run({ kind: 'request-armor', unitIds: [u.id] }), children: "Get armor" }) }) : null] }, u.id);
    });
    if (!owned.length)
        return null;
    return _jsx("section", { "aria-label": "Armor", className: "space-y-1 text-xs", children: owned.length > 1 ? _jsxs(_Fragment, { children: [_jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsxs("span", { className: "inline-flex items-center gap-1", children: [_jsx(Shield, { className: "size-3.5" }), rows.filter(r => r.model?.wornArmorId !== undefined).length, "/", owned.length, " armored", waiting.length ? ` · ${waiting.length} requested` : ''] }), ready.length > 0 && _jsxs("button", { className: button, onClick: () => run({ kind: 'request-armor', unitIds: ready.map(r => r.u.id) }), children: ["Get armor for ", ready.length] }), waiting.length > 0 && _jsx("button", { className: button, onClick: () => run({ kind: 'request-armor', unitIds: waiting.map(r => r.u.id), cancel: true }), children: "Cancel requests" })] }), _jsx(GameDisclosure, { label: "Individual armor", children: details })] }) : details });
}
