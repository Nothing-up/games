/**
 * High-DPI A4 Commonwealth Sovereign Sufficiency Charter PNG generator
 * built on @thorp/games/engine/certificate.ts (`CERT_W`, `CERT_H`, `certificateFrame`).
 */
import { CERT_H, CERT_W, certificateFrame, certificateLine } from '../../engine/certificate.js';
import { TREATY_BY_ID } from '../sim/deals.js';
export function renderSovereignCharterPng(state, history) {
    if (typeof document === 'undefined')
        return null;
    const canvas = document.createElement('canvas');
    canvas.width = CERT_W;
    canvas.height = CERT_H;
    const ctx = canvas.getContext('2d');
    if (!ctx)
        return null;
    const win = state.outcome?.result === 'win';
    const accent = win ? '#b8861d' : '#9b3a3a';
    certificateFrame(ctx, CERT_W, CERT_H, win ? 'SOVEREIGN SUFFICIENCY CHARTER' : 'CANBERRA CAMPAIGN DISPATCH', accent);
    certificateLine(ctx, `Masaq’s Reach — Sovereign Australia · Seed #${state.seed} · Round ${state.outcome?.round ?? state.round}/${state.maxRounds}`, CERT_W / 2, 288, 34, '#5e4b2b');
    // 4-pillar summary boxes
    const pillars = [
        { label: 'Sovereign Compute', val: `${state.au.sovereignGw.toFixed(2)} GW`, col: '#0c5c82' },
        { label: 'Clean Grid Share', val: `${state.au.cleanGridPct}%`, col: '#166534' },
        { label: 'US Dependency', val: `${state.au.usDependency}%`, col: state.au.usDependency <= 20 ? '#166534' : '#991b1b' },
        { label: 'Consent Integrity', val: `${state.au.consentIntegrity}%`, col: '#854d0e' },
    ];
    const boxW = 340;
    const gap = 36;
    const startX = (CERT_W - (boxW * 4 + gap * 3)) / 2;
    const boxY = 345;
    for (let i = 0; i < pillars.length; i++) {
        const bx = startX + i * (boxW + gap);
        ctx.fillStyle = '#f5ecd4';
        ctx.strokeStyle = '#c8961e';
        ctx.lineWidth = 3;
        ctx.fillRect(bx, boxY, boxW, 138);
        ctx.strokeRect(bx, boxY, boxW, 138);
        certificateLine(ctx, pillars[i].label.toUpperCase(), bx + boxW / 2, boxY + 42, 22, '#6b5735');
        certificateLine(ctx, pillars[i].val, bx + boxW / 2, boxY + 94, 52, pillars[i].col);
    }
    // Trajectory sparkline box
    if (history.length >= 2) {
        const gx = 160;
        const gy = 528;
        const gw = CERT_W - 320;
        const gh = 310;
        ctx.fillStyle = '#101b29';
        ctx.strokeStyle = '#c8961e';
        ctx.lineWidth = 4;
        ctx.fillRect(gx, gy, gw, gh);
        ctx.strokeRect(gx, gy, gw, gh);
        const drawSeries = (vals, color) => {
            ctx.beginPath();
            ctx.strokeStyle = color;
            ctx.lineWidth = 5;
            for (let i = 0; i < vals.length; i++) {
                const px = gx + 48 + (i / (vals.length - 1)) * (gw - 96);
                const py = gy + gh - 38 - (Math.max(0, Math.min(100, vals[i])) / 100) * (gh - 76);
                if (i === 0)
                    ctx.moveTo(px, py);
                else
                    ctx.lineTo(px, py);
            }
            ctx.stroke();
        };
        const gwGoal = state.scenario === 'train_megawatts' ? 0.4 : 1.0;
        drawSeries(history.map((h) => h.consentIntegrity), '#f5c469');
        drawSeries(history.map((h) => h.cleanGridPct), '#4ade80');
        drawSeries(history.map((h) => h.usDependency), '#f87171');
        drawSeries(history.map((h) => Math.min(100, (h.sovereignGw / gwGoal) * 100)), '#38bdf8');
        ctx.textAlign = 'left';
        ctx.font = '700 22px ui-monospace, Menlo, monospace';
        ctx.fillStyle = '#d8ccb2';
        ctx.fillText('Blue: Sovereign GW  ·  Green: Clean Grid %  ·  Red: US Dep %  ·  Gold: Consent %', gx + 40, gy + 32);
    }
    // Treaties & closing citation
    const treaties = state.au.treatiesRenegotiated.map((id) => TREATY_BY_ID[id]?.short || id).join(' · ') || 'None renegotiated';
    certificateLine(ctx, `Deals Signed: ${state.tally.dealsSigned}  ·  Models Onshore: ${state.au.modelsTrained.length}/4  ·  Treaties: ${treaties}`, CERT_W / 2, 915, 28, '#3a2a10');
    certificateLine(ctx, state.outcome?.summary.slice(0, 118) || 'Sovereign Australia — Built on Clean Megawatts & Consented Intelligence.', CERT_W / 2, 982, 26, '#5e4b2b');
    certificateLine(ctx, 'Issued by Edith Cowan · Masaq’s Reach (nothingup.org/play/masaq-risk)', CERT_W / 2, 1085, 26, '#7c6438');
    try {
        return canvas.toDataURL('image/png');
    }
    catch {
        return null;
    }
}
