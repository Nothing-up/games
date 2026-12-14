export const DEAL_SPECS = {
    minerals_equipment: {
        kind: 'minerals_equipment',
        label: 'Minerals-for-Equipment Accord',
        short: 'Equipment',
        mineralsCost: 4,
        budgetCost: 1.5,
        diplomacyCost: 2,
        grantsLinks: ['equipment'],
        usDependencyDrop: 4,
        budgetGain: 0,
        corpusGain: 0,
        consentGain: 0,
        summary: 'Trade lithium, rare earths & high-purity silica for lithography and precision fab tooling.',
    },
    minerals_fabs: {
        kind: 'minerals_fabs',
        label: 'Minerals-for-Fabs & HBM Pact',
        short: 'Fabs & HBM',
        mineralsCost: 4,
        budgetCost: 2.0,
        diplomacyCost: 2,
        grantsLinks: ['fabs'],
        usDependencyDrop: 5,
        budgetGain: 0,
        corpusGain: 0,
        consentGain: 0,
        summary: 'Secure dedicated wafer & HBM memory allocations outside US hyperscaler queues.',
    },
    packaging_subsea: {
        kind: 'packaging_subsea',
        label: 'Packaging & Subsea Diversity Pact',
        short: 'OSAT + Subsea',
        mineralsCost: 2,
        budgetCost: 1.5,
        diplomacyCost: 2,
        grantsLinks: ['packaging', 'subsea'],
        usDependencyDrop: 4,
        budgetGain: 0,
        corpusGain: 0,
        consentGain: 0,
        summary: 'Lock in OSAT chip packaging and redundant trans-Pacific / Indo-Pacific subsea cables.',
    },
    open_research: {
        kind: 'open_research',
        label: 'Open-Architecture Research Co-op',
        short: 'Open Research',
        mineralsCost: 1,
        budgetCost: 1.0,
        diplomacyCost: 1,
        grantsLinks: ['research'],
        usDependencyDrop: 4,
        budgetGain: 0,
        corpusGain: 6,
        consentGain: 3,
        summary: 'Co-develop auditable open-weight architectures, safety evals, and consented corpora.',
    },
    minerals_export: {
        kind: 'minerals_export',
        label: 'Critical Minerals Treasury Contract',
        short: 'Minerals Cash',
        mineralsCost: 3,
        budgetCost: 0,
        diplomacyCost: 0,
        grantsLinks: [],
        usDependencyDrop: 0,
        budgetGain: 4.5,
        corpusGain: 0,
        consentGain: 0,
        summary: 'Export processed critical minerals to fund domestic clean energy and sovereign clusters.',
    },
};
export const ENERGY_PROJECTS = [
    {
        id: 'pilbara_solar',
        name: 'Pilbara Solar + Grid Batteries',
        region: 'Western Australia',
        contractKind: 'ppa',
        cleanGw: 0.35,
        cleanPctGain: 9,
        coalRetiredPct: 8,
        stabilityGain: 6,
        budgetCost: 2.5,
        mineralsCost: 2,
        buildYears: 2,
        note: 'Shovel-ready utility solar + 4-hr LFP BESS Generation PPA (2–3 yr real Australian build).',
    },
    {
        id: 'sa_solar_battery',
        name: 'South Australia Firming & Storage',
        region: 'South Australia',
        contractKind: 'firming',
        cleanGw: 0.30,
        cleanPctGain: 8,
        coalRetiredPct: 7,
        stabilityGain: 10,
        budgetCost: 2.5,
        mineralsCost: 2,
        buildYears: 1,
        note: 'Grid-forming BESS at existing substation (1.5–2 yr fast firming).',
    },
    {
        id: 'bass_wind',
        name: 'Bass Strait & Gippsland Offshore Wind',
        region: 'Victoria',
        contractKind: 'ppa',
        cleanGw: 0.35,
        cleanPctGain: 9,
        coalRetiredPct: 8,
        stabilityGain: 5,
        budgetCost: 3.0,
        mineralsCost: 2,
        buildYears: 5,
        note: 'Offshore wind Generation PPA (5–7 yr real lead time — long-horizon 2031+ capacity).',
    },
    {
        id: 'snowy_hydro',
        name: 'Snowy Hydro Firming Contract',
        region: 'NSW / ACT',
        contractKind: 'firming',
        cleanGw: 0.30,
        cleanPctGain: 7,
        coalRetiredPct: 6,
        stabilityGain: 12,
        budgetCost: 3.0,
        mineralsCost: 1,
        buildYears: 1,
        note: '24/7 wholesale firming contract on Commonwealth-owned Snowy Hydro (1 yr contracting; new pumped hydro takes 6–8+ yrs).',
    },
    {
        id: 'tas_hydro',
        name: 'Tasmania Marinus + Hydro Firming',
        region: 'Tasmania',
        contractKind: 'firming',
        cleanGw: 0.25,
        cleanPctGain: 7,
        coalRetiredPct: 6,
        stabilityGain: 10,
        budgetCost: 2.5,
        mineralsCost: 1,
        buildYears: 3,
        note: 'Marinus Link Stage 1 + Tasmanian hydro firming (3–4 yr real build).',
    },
    {
        id: 'qld_renewables',
        name: 'Queensland Renewable Energy Zones',
        region: 'Queensland',
        contractKind: 'ppa',
        cleanGw: 0.35,
        cleanPctGain: 8,
        coalRetiredPct: 8,
        stabilityGain: 6,
        budgetCost: 3.0,
        mineralsCost: 2,
        buildYears: 3,
        note: 'REZ wind, solar & storage Generation PPA (3 yr build & connection).',
    },
    {
        id: 'hvdc_interconnect',
        name: 'National HVDC Grid Interconnects',
        region: 'NEM / WEM',
        contractKind: 'transmission',
        cleanGw: 0.15,
        cleanPctGain: 4,
        coalRetiredPct: 3,
        stabilityGain: 16,
        budgetCost: 2.0,
        mineralsCost: 2,
        buildYears: 3,
        note: 'High-voltage transmission unlocking stranded renewables (3–4 yr build).',
    },
];
export const DATACENTRE_SPECS = [
    {
        id: 'nci_canberra',
        name: 'NCI Canberra Sovereign Expansion',
        region: 'ACT',
        sovereignGw: 0.25,
        cleanGwRequired: 0.25,
        budgetCost: 3.0,
        mineralsCost: 2,
        buildYears: 1,
        requiredLinks: ['equipment', 'fabs'],
        usDependencyDrop: 12,
        note: 'Existing-hall fit-out (1 yr): scales NCI out of the 120-GPU crunch.',
    },
    {
        id: 'pawsey_wa',
        name: 'Pawsey WA Sovereign Supercluster',
        region: 'Western Australia',
        sovereignGw: 0.25,
        cleanGwRequired: 0.25,
        budgetCost: 3.0,
        mineralsCost: 2,
        buildYears: 1,
        requiredLinks: ['equipment', 'fabs', 'packaging'],
        usDependencyDrop: 12,
        note: 'Existing Perth facility expansion (1 yr) fed by WA clean firming.',
    },
    {
        id: 'melbourne_sovereign',
        name: 'Melbourne Civic & Research Cluster',
        region: 'Victoria',
        sovereignGw: 0.30,
        cleanGwRequired: 0.30,
        budgetCost: 3.5,
        mineralsCost: 2,
        buildYears: 1,
        requiredLinks: ['fabs', 'packaging'],
        usDependencyDrop: 14,
        note: 'Existing NEXTDC M3 / Firmus hall fit-out (1 yr) backed by superannuation capital.',
    },
    {
        id: 'sa_renewable_dc',
        name: 'Adelaide 100% Clean Sovereign DC',
        region: 'South Australia',
        sovereignGw: 0.30,
        cleanGwRequired: 0.30,
        budgetCost: 3.5,
        mineralsCost: 2,
        buildYears: 2,
        requiredLinks: ['equipment', 'packaging', 'subsea'],
        usDependencyDrop: 14,
        note: 'Greenfield clean-firmed sovereign DC (2 yr real build).',
    },
    {
        id: 'qld_sovereign_dc',
        name: 'Brisbane Indo-Pacific Sovereign Node',
        region: 'Queensland',
        sovereignGw: 0.30,
        cleanGwRequired: 0.30,
        budgetCost: 3.5,
        mineralsCost: 2,
        buildYears: 2,
        requiredLinks: ['fabs', 'subsea'],
        usDependencyDrop: 14,
        note: 'Greenfield northern sovereign hub (2 yr real build).',
    },
];
export const MODEL_RUNGS = [
    {
        id: 'rung1_ned_kelly',
        rung: 1,
        name: 'Rung 1 · Towing Tank & Verifiable Kernel',
        models: 'Ned Kelly 400k → 7m',
        sovereignGwRequired: 0.25,
        budgetCost: 1.0,
        corpusRequired: 8,
        consentRequired: 75,
        usDependencyDrop: 6,
        note: 'Auditable tool-calling, routing, and provenance verification kernel.',
    },
    {
        id: 'rung2_edith_cowan',
        rung: 2,
        name: 'Rung 2 · Civic & School Teacher',
        models: 'Edith Cowan 70m → 0.5B',
        sovereignGwRequired: 0.55,
        budgetCost: 1.5,
        corpusRequired: 12,
        consentRequired: 78,
        requiresPrior: 'rung1_ned_kelly',
        usDependencyDrop: 8,
        note: 'Sovereign education, AI safety literacy, and local browser/edge inference.',
    },
    {
        id: 'rung3_working_fleet',
        rung: 3,
        name: 'Rung 3 · National Working Fleet',
        models: 'Matilda / Ginan / Little Joey 7B',
        sovereignGwRequired: 0.90,
        budgetCost: 2.5,
        corpusRequired: 16,
        consentRequired: 80,
        requiresPrior: 'rung2_edith_cowan',
        usDependencyDrop: 12,
        note: 'Government, health, bushfire/climate, legal, and enterprise models running onshore.',
    },
    {
        id: 'rung4_first_nations',
        rung: 4,
        name: 'Rung 4 · Regional & First Nations Stewardship',
        models: 'AIATSIS / LDaCA / PARADISEC Community Fleet',
        sovereignGwRequired: 0.80,
        budgetCost: 1.5,
        corpusRequired: 12,
        consentRequired: 85,
        requiresPrior: 'rung2_edith_cowan',
        usDependencyDrop: 8,
        note: 'Community-governed Australian & Indo-Pacific language models built only where custodians say yes.',
    },
];
export const EXISTING_TREATIES = [
    {
        id: 'cptpp_ch14',
        name: 'CPTPP Chapter 14 · Electronic Commerce',
        short: 'CPTPP Ch.14',
        forum: 'CPTPP',
        partners: ['jp', 'sg', 'ca', 'cl', 'nz', 'gb', 'my', 'vn'],
        year: '2018 (2026 Review)',
        currentTerms: 'Bans local computing-facility requirements, favouring hyperscaler cloud centralisation.',
        renegotiatedTerms: 'Adds a Sovereign Compute & Provenance Carve-Out under the 2026 General Review (+packaging/subsea, -6% US dep, +4% consent).',
        budgetCost: 1.0,
        mineralsCost: 1,
        diplomacyCost: 2,
        grantsLinks: ['packaging', 'subsea'],
        usDependencyDrop: 6,
        consentGain: 4,
        corpusGain: 0,
        budgetGain: 0,
    },
    {
        id: 'rcep_ch12',
        name: 'RCEP Chapter 12 · Digital Trade & Supply',
        short: 'RCEP Ch.12',
        forum: 'RCEP',
        partners: ['jp', 'kr', 'sg', 'my', 'nz', 'id', 'vn'],
        year: '2022',
        currentTerms: 'Basic paperless trade with public-policy localisation room, no semiconductor allocation.',
        renegotiatedTerms: 'Upgrades into an Indo-Pacific HBM & Wafer Supply Corridor with Korea, Japan & ASEAN (+fabs, -5% US dep).',
        budgetCost: 1.5,
        mineralsCost: 3,
        diplomacyCost: 2,
        grantsLinks: ['fabs'],
        usDependencyDrop: 5,
        consentGain: 0,
        corpusGain: 0,
        budgetGain: 0,
    },
    {
        id: 'aukus_p2',
        name: 'AUKUS Pillar II · Advanced AI Capabilities',
        short: 'AUKUS Pillar II',
        forum: 'AUKUS',
        partners: ['us', 'gb'],
        year: '2021',
        currentTerms: 'Defence AI & export-control alignment tilted toward US proprietary cloud stacks.',
        renegotiatedTerms: 'Inserts Sovereign Compute & UK AISI Open-Eval Reciprocity clauses (+research, -7% US dep, +3% consent).',
        budgetCost: 1.0,
        mineralsCost: 1,
        diplomacyCost: 3,
        grantsLinks: ['research'],
        usDependencyDrop: 7,
        consentGain: 3,
        corpusGain: 4,
        budgetGain: 0,
    },
    {
        id: 'us_au_minerals',
        name: 'US–Australia Critical Minerals & Clean Energy Compact',
        short: 'US–AU Minerals',
        forum: 'Bilateral',
        partners: ['us'],
        year: '2023',
        currentTerms: 'Ships raw Australian lithium & rare earths for US IRA credits with no sovereign GPU quota.',
        renegotiatedTerms: 'Ties Pilbara minerals to onshore processing capital & non-exclusive fab rights (+A$3.5B, -6% US dep).',
        budgetCost: 0,
        mineralsCost: 3,
        diplomacyCost: 2,
        grantsLinks: [],
        usDependencyDrop: 6,
        consentGain: 0,
        corpusGain: 0,
        budgetGain: 3.5,
    },
    {
        id: 'sadea_sg',
        name: 'Singapore–Australia Digital Economy Agreement',
        short: 'SADEA',
        forum: 'Bilateral',
        partners: ['sg'],
        year: '2020',
        currentTerms: 'Cross-border digital trade & AI governance MOU without dedicated sovereign subsea or OSAT capacity.',
        renegotiatedTerms: 'Upgrades SADEA into a Perth–Singapore Sovereign Subsea & OSAT Hub (+packaging/subsea, +4 corpus, -4% US dep).',
        budgetCost: 1.0,
        mineralsCost: 2,
        diplomacyCost: 1,
        grantsLinks: ['packaging', 'subsea'],
        usDependencyDrop: 4,
        consentGain: 2,
        corpusGain: 4,
        budgetGain: 0,
    },
    {
        id: 'quad_tech',
        name: 'Quad Principles on Technology & Critical Minerals',
        short: 'Quad Tech Pact',
        forum: 'The Quad',
        partners: ['jp', 'in', 'us'],
        year: '2021',
        currentTerms: 'High-level human-rights tech principles without binding lithography or compute reciprocity.',
        renegotiatedTerms: 'Leverages Japan’s equipment & India’s open-model commons for sovereign tooling (+equipment, +research, -5% US dep).',
        budgetCost: 1.5,
        mineralsCost: 3,
        diplomacyCost: 2,
        grantsLinks: ['equipment', 'research'],
        usDependencyDrop: 5,
        consentGain: 2,
        corpusGain: 4,
        budgetGain: 0,
    },
    {
        id: 'apec_ai_2026',
        name: 'APEC AI Initiative (2026–2030 · Gyeongju / Shenzhen)',
        short: 'APEC AI 2026',
        forum: 'APEC',
        partners: ['jp', 'kr', 'sg', 'nz', 'ca', 'cl', 'vn'],
        year: '2026',
        currentTerms: 'Five-year regional AI framework emphasising openness and self-reliance, not yet operationalised.',
        renegotiatedTerms: 'Activates an Asia-Pacific Open-Weights & Consented Corpus Exchange (+research, +6 corpus, -5% US dep).',
        budgetCost: 1.0,
        mineralsCost: 1,
        diplomacyCost: 1,
        grantsLinks: ['research'],
        usDependencyDrop: 5,
        consentGain: 3,
        corpusGain: 6,
        budgetGain: 0,
    },
    {
        id: 'five_eyes_ai',
        name: 'Five Eyes Joint AI Security Guidance',
        short: 'Five Eyes AI',
        forum: 'Five Eyes',
        partners: ['us', 'gb', 'ca', 'nz'],
        year: '2024',
        currentTerms: 'Cyber guidance focused on deploying externally hosted US frontier models securely.',
        renegotiatedTerms: 'Adds Onshore Sovereign Auditability & Provenance standards for public-sector models (+6% consent, -4% US dep).',
        budgetCost: 0.5,
        mineralsCost: 0,
        diplomacyCost: 2,
        grantsLinks: [],
        usDependencyDrop: 4,
        consentGain: 6,
        corpusGain: 2,
        budgetGain: 0,
    },
];
export const TREATY_BY_ID = Object.fromEntries(EXISTING_TREATIES.map((t) => [t.id, t]));
export function canRenegotiateTreaty(au, id, deltas) {
    if (au.treatiesRenegotiated.includes(id))
        return 'Treaty already renegotiated onto sovereign terms.';
    const spec = TREATY_BY_ID[id];
    if (!spec)
        return 'Unknown treaty.';
    const budgetNeed = Math.max(0, Math.round((spec.budgetCost + (deltas?.budgetDelta ?? 0)) * 100) / 100);
    const mineralsNeed = Math.max(0, spec.mineralsCost + (deltas?.mineralsDelta ?? 0));
    const dipNeed = Math.max(0, spec.diplomacyCost + (deltas?.diplomacyDelta ?? 0));
    if (au.budgetB < budgetNeed)
        return `Need A$${budgetNeed}B (have A$${au.budgetB.toFixed(1)}B).`;
    if (au.minerals < mineralsNeed)
        return `Need ${mineralsNeed} minerals (have ${au.minerals}).`;
    if (au.diplomacy < dipNeed)
        return `Need ${dipNeed} diplomacy (have ${au.diplomacy}).`;
    return null;
}
export const ENERGY_BY_ID = Object.fromEntries(ENERGY_PROJECTS.map((p) => [p.id, p]));
export const DC_BY_ID = Object.fromEntries(DATACENTRE_SPECS.map((d) => [d.id, d]));
export const RUNG_BY_ID = Object.fromEntries(MODEL_RUNGS.map((r) => [r.id, r]));
/** Unallocated domestic firm clean power available for new sovereign DCs (GW). */
export function unallocatedCleanGw(au) {
    return Number((au.cleanCapacityGw - au.allocatedCleanGw).toFixed(3));
}
/** Effective Australian sovereign AI throughput (ExaFLOPs = Sovereign GW × TFLOP/s per W × 1000). */
export function sovereignExaflops(au) {
    return Math.round(au.sovereignGw * (au.tflopsPerW || 1) * 1000);
}
export function canSignDeal(au, country, deal) {
    if (!country || country.cc === 'au')
        return 'Select a partner nation outside Australia.';
    if (!country.availableDeals.includes(deal))
        return `${country.name} does not offer ${DEAL_SPECS[deal].label}.`;
    if (country.dealSigned === deal)
        return `Already signed ${DEAL_SPECS[deal].short} with ${country.name}.`;
    const spec = DEAL_SPECS[deal];
    const sharedTable = country.blocs.some((b) => ['APEC', 'Commonwealth', 'G20', 'CPTPP', 'RCEP', 'Five Eyes', 'AUKUS', 'The Quad'].includes(b));
    const dipCost = Math.max(0, spec.diplomacyCost - (sharedTable && spec.diplomacyCost > 1 ? 1 : 0));
    if (au.minerals < spec.mineralsCost)
        return `Need ${spec.mineralsCost} minerals (have ${au.minerals}).`;
    if (au.budgetB < spec.budgetCost)
        return `Need A$${spec.budgetCost}B (have A$${au.budgetB.toFixed(1)}B).`;
    if (au.diplomacy < dipCost)
        return `Need ${dipCost} diplomacy (have ${au.diplomacy}).`;
    return null;
}
export function canBuildEnergy(au, id) {
    if (au.energyBuilt.includes(id))
        return 'Project already online.';
    if (au.constructionQueue.some((q) => q.kind === 'energy' && q.id === id))
        return 'Already under construction.';
    const spec = ENERGY_BY_ID[id];
    if (!spec)
        return 'Unknown energy project.';
    if (au.budgetB < spec.budgetCost)
        return `Need A$${spec.budgetCost}B (have A$${au.budgetB.toFixed(1)}B).`;
    if (au.minerals < spec.mineralsCost)
        return `Need ${spec.mineralsCost} minerals (have ${au.minerals}).`;
    return null;
}
export function canBuildDataCentre(au, id) {
    if (au.datacentresBuilt.includes(id))
        return 'Data centre already online.';
    if (au.constructionQueue.some((q) => q.kind === 'datacentre' && q.id === id))
        return 'Already under construction.';
    const spec = DC_BY_ID[id];
    if (!spec)
        return 'Unknown data centre.';
    const freeClean = unallocatedCleanGw(au);
    if (freeClean + 1e-6 < spec.cleanGwRequired) {
        return `Energy-gated: need ${spec.cleanGwRequired.toFixed(2)} GW unallocated firm clean power (have ${freeClean.toFixed(2)} GW).`;
    }
    const missing = spec.requiredLinks.filter((link) => au.supplyLinks[link] <= 0);
    if (missing.length > 0) {
        return `Supply-gated: missing ${missing.join(', ')} deal(s) abroad.`;
    }
    if (au.budgetB < spec.budgetCost)
        return `Need A$${spec.budgetCost}B (have A$${au.budgetB.toFixed(1)}B).`;
    if (au.minerals < spec.mineralsCost)
        return `Need ${spec.mineralsCost} minerals (have ${au.minerals}).`;
    return null;
}
export function canTrainModel(au, id) {
    if (au.modelsTrained.includes(id))
        return 'Model rung already deployed.';
    const spec = RUNG_BY_ID[id];
    if (!spec)
        return 'Unknown model rung.';
    if (spec.requiresPrior && !au.modelsTrained.includes(spec.requiresPrior)) {
        return `Requires ${RUNG_BY_ID[spec.requiresPrior].name} first.`;
    }
    if (id === 'rung4_first_nations' && !au.custodianProtocolRatified) {
        return 'Requires ratifying the First Nations Custodian Protocol (AIATSIS/LDaCA) first.';
    }
    const efRequired = Math.round(spec.sovereignGwRequired * 1800);
    const currentEf = sovereignExaflops(au);
    if (au.sovereignGw + 1e-6 < spec.sovereignGwRequired && currentEf < efRequired) {
        return `Need ${spec.sovereignGwRequired.toFixed(2)} GW sovereign compute OR ${efRequired} EF via efficiency (have ${au.sovereignGw.toFixed(2)} GW · ${currentEf} EF).`;
    }
    if (au.corpus < spec.corpusRequired)
        return `Need ${spec.corpusRequired} consented corpus (have ${au.corpus}).`;
    if (au.consentIntegrity < spec.consentRequired) {
        return `Consent & provenance integrity too low (${au.consentIntegrity}% < ${spec.consentRequired}%).`;
    }
    if (au.budgetB < spec.budgetCost)
        return `Need A$${spec.budgetCost}B (have A$${au.budgetB.toFixed(1)}B).`;
    return null;
}
