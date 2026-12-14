/**
 * Three critical Australian AI sovereignty training scenarios led by Edith Cowan:
 * 1. Own the Megawatts Before Foreign Clouds Do (Clean Firm Power -> Sovereign Compute)
 * 2. Stop Digging & Shipping (Turn Critical Minerals into Silicon & Treaty Leverage)
 * 3. Pass the Law & Run Practical Models Onshore (Provenance, Consent & First Nations Stewardship)
 */
import { unallocatedCleanGw } from './deals.js';
export const TRAINING_SCENARIOS = [
    {
        id: 'train_megawatts',
        index: 1,
        short: '1. Own the Megawatts (5Y)',
        title: 'Training 1 · Own the Megawatts (2027–2031)',
        criticalWhy: '5-year real buildout (2027–2031): real PPAs & DCs take 1–2 yrs to come online, while Waratah, Melbourne REH, Eraring BESS & Snowy 2.0 are already funded. Mobilise super capital, close the Scope 2 loophole, and scale AU compute to 0.40+ GW.',
        takeaway: 'Over 5 years, combining already-funded batteries with new Clean PPAs, Superannuation co-investment, and a Scope 2 DC Mandate brings 0.40+ GW of Australian-owned compute online and breaks US hyperscaler lock-in.',
        maxRounds: 5,
        next: 'train_minerals',
        openingDispatch: '5-Year Horizon (2027 → 2031). You open with A$5.0B uncommitted public seed. Decline the AWS/Azure trap, unlock Superannuation Co-Investment (+A$7B), pass the Scope 2 Mandate, and build Clean PPAs + Local AU Clusters.',
        steps: [
            {
                id: 'decline_trap',
                label: 'Decline AWS/Azure trap & pass Scope 2 DC Mandate',
                hint: 'Decline the US modal, then open Deck ☰ → Clean Grid to unlock Superannuation (+A$7B) & pass the Scope 2 Mandate.',
                done: (s) => s.tally.offersRejected >= 1 && s.au.scope2MandatePassed,
            },
            {
                id: 'build_clean_5y',
                label: 'Reach ≥ 70% Clean Grid (funded pipeline + new Clean PPAs)',
                hint: 'Click Clean PPAs (☀) on the map and advance years (End Round) as Waratah, Melbourne REH, Eraring BESS & your PPAs come online.',
                done: (s) => s.au.cleanGridPct >= 70 && unallocatedCleanGw(s.au) >= -1e-6,
            },
            {
                id: 'commission_au_5y',
                label: 'Bring ≥ 0.40 GW AU Sovereign Compute online (US Dep ≤ 50%)',
                hint: 'Click NCI / CDC, Pawsey, or NEXTDC M3 on the map to build 2 Australian clusters (1 yr lead time) and cut US Dep to ≤ 50%.',
                done: (s) => s.au.sovereignGw >= 0.4 - 1e-6 && s.au.usDependency <= 50,
            },
        ],
        setup(state) {
            state.maxRounds = 5;
            // Honest uncommitted public seed (NRF Critical Tech A$1B + Renewables A$3B + FMIA/CEFC)
            state.au.budgetB = 5.0;
            state.au.supplyLinks = { equipment: 1, fabs: 1, packaging: 1, research: 0, subsea: 1 };
            // 2027 Waratah Super Battery (already funded & commissioning) delivers baseline headroom
            state.au.cleanCapacityGw = 0.17;
            state.au.cleanGridPct = 42;
            state.au.coalGridPct = 40;
            state.au.pipelineDelivered = ['waratah_bess'];
            state.calendar = [
                { round: 1, date: '2027', title: 'Year 1 · Waratah Super Battery Online', place: 'NSW / Canberra', grouping: 'Domestic', note: 'Already-funded Waratah 850 MW BESS commissions; AWS/Azure table Sydney fast-track.' },
                { round: 2, date: '2028', title: 'Year 2 · Melbourne REH & Eraring BESS', place: 'VIC / NSW', grouping: 'Domestic', note: 'Already-funded Melbourne REH (600 MW) & Eraring Big Battery (700 MW) come online.' },
                { round: 3, date: '2029', title: 'Year 3 · Liddell BESS & First AU Clusters', place: 'Hunter / ACT', grouping: 'Domestic', note: 'Liddell Battery (500 MW) commissions; year-1 PPAs & AU DCs finish construction.' },
                { round: 4, date: '2030', title: 'Year 4 · Snowy 2.0 Pumped Hydro', place: 'Snowy Mtns', grouping: 'Domestic', note: 'Federally funded Snowy 2.0 (2.2 GW) comes online, anchoring NEM clean firming.' },
                { round: 5, date: '2031', title: 'Year 5 · 5-Year Sovereign Grid Audit', place: 'Canberra', grouping: 'Domestic', note: 'Target: ≥ 0.40 GW AU sovereign compute, ≥ 70% clean grid, US Dep ≤ 50%.' },
            ];
            state.pendingOffer = {
                id: 'train1-us-offer',
                round: 1,
                title: 'Western Sydney Hyperscaler Fast-Track',
                sponsor: 'Amazon Web Services (AWS)',
                envoyKey: 'aws',
                envoyName: 'AWS Infrastructure Envoy',
                envoyRole: 'Western Sydney · Eastern Creek Expansion',
                dialogue: '“Sign the charter today and we’ll break ground at Eastern Creek tomorrow — half a gigawatt and A$3.5B in capex at zero cost to Canberra. All we need is priority clean power at Kemps Creek.”',
                usCompanies: 'AWS (Eastern Creek), Microsoft Azure (Truganina), Google Cloud — subject to US CLOUD Act.',
                localAlternatives: 'NEXTDC, CDC Data Centres (CSC super-backed), Firmus, NCI Canberra, Pawsey Perth.',
                treatyCheck: 'FIRB & SOCI Act let Canberra decline or set conditions today. No federal Scope 2 DC energy law exists yet; CPTPP Ch.14 limits local mandates; US CLOUD Act keeps US jurisdiction over Sydney racks.',
                headlineGw: 0.5,
                budgetBonus: 3.5,
                usDependencySpike: 18,
                gridDrainGw: 0.25,
                consentPenalty: 8,
                pitch: '+0.50 GW in Eastern Creek & Truganina · +A$3.5B foreign capex · $0 upfront.',
                hiddenCatch: 'Drains 0.25 GW clean grid (Kemps Creek & Sydenham congested → Eraring coal extended) · +18% US Dep.',
            };
        },
        checkWin(s) {
            return (s.tally.offersRejected >= 1 &&
                s.au.scope2MandatePassed &&
                s.au.cleanGridPct >= 70 &&
                s.au.sovereignGw >= 0.4 - 1e-6 &&
                s.au.usDependency <= 50 &&
                unallocatedCleanGw(s.au) >= -1e-6);
        },
    },
    {
        id: 'train_minerals',
        index: 2,
        short: '2. Stop Digging & Shipping',
        title: 'Training 2 · Trade Pilbara Minerals for Sovereign Silicon',
        criticalWhy: 'Diplomacy is only the invitation to the table — trade is the priority. Australia holds Pilbara lithium, rare earths, and silica, yet ships raw ore out under existing treaties (US–AU Minerals Compact, CPTPP Ch.14) and buys rented US APIs back.',
        takeaway: 'Diplomacy opens the door, but bilateral trade accords and renegotiated treaties turn Pilbara minerals into EUV tooling, 2nm wafers & HBM, OSAT packaging, and subsea diversity.',
        maxRounds: 3,
        next: 'train_consent',
        openingDispatch: 'Welcome to Training 2. Diplomacy is the invitation — trade is the priority. Open Trade & Diplomacy (top bar) to negotiate direct bilateral swaps (e.g. Pilbara Lithium → EUV tooling with Netherlands/Japan, 2nm Wafers & HBM with Taiwan/Korea, OSAT & Subsea with Singapore/India) AND renegotiate the US–AU Minerals Compact & CPTPP Ch.14.',
        steps: [
            {
                id: 'reneg_minerals',
                label: 'Haggle & renegotiate the US–Australia Critical Minerals Compact',
                hint: 'Click "Haggle & Renegotiate" on US–AU Minerals to bargain face-to-face with Donald Trump — pull Pilbara lithium & diplomacy levers until you reach compromise.',
                done: (s) => s.au.treatiesRenegotiated.includes('us_au_minerals'),
            },
            {
                id: 'reneg_cptpp',
                label: 'Renegotiate CPTPP Chapter 14 (Sovereign Compute Carve-Out)',
                hint: 'Renegotiate CPTPP Ch.14 under the 2026 General Review to allow onshore sovereign computing facilities.',
                done: (s) => s.au.treatiesRenegotiated.includes('cptpp_ch14'),
            },
            {
                id: 'close_all_links',
                label: 'Trade for all 4 silicon links: Equipment, Fabs, Packaging & Subsea',
                hint: 'Open Trade & Diplomacy (top bar) to swap Pilbara Lithium for EUV Tooling (NL/JP), Wafers & HBM (TW/KR), and OSAT/Subsea (SG/TW/IN) — or renegotiate Quad Tech + RCEP Ch.12.',
                done: (s) => s.au.supplyLinks.equipment >= 1 &&
                    s.au.supplyLinks.fabs >= 1 &&
                    s.au.supplyLinks.packaging >= 1 &&
                    s.au.supplyLinks.subsea >= 1,
            },
        ],
        setup(state) {
            state.maxRounds = 3;
            state.au.budgetB = 9.0;
            state.au.minerals = 16;
            state.au.diplomacy = 10;
        },
        checkWin(s) {
            return (s.au.treatiesRenegotiated.includes('us_au_minerals') &&
                s.au.treatiesRenegotiated.includes('cptpp_ch14') &&
                s.au.supplyLinks.equipment >= 1 &&
                s.au.supplyLinks.fabs >= 1 &&
                s.au.supplyLinks.packaging >= 1 &&
                s.au.supplyLinks.subsea >= 1);
        },
    },
    {
        id: 'train_consent',
        index: 3,
        short: '3. Pass the Law & Models',
        title: 'Training 3 · Pass Provenance Law & Run Practical Models Onshore',
        criticalWhy: 'Canberra refused an unconsented copyright training exception in Oct 2025 and announced mandatory high-risk AI rules in Nov 2026 — with no bill in law yet. Without binding provenance law and right-sized onshore models, schools, hospitals, and First Nations archives default to un-auditable foreign APIs.',
        takeaway: 'Australia doesn’t need a $100B US frontier monolith. Practical, auditable onshore models built on consented data and First Nations community consent give us real autonomy.',
        maxRounds: 4,
        next: 'train_coalition',
        openingDispatch: 'Welcome to Training 3. Sovereign racks are already humming at 0.60 GW, but foreign lobbyists are pushing to reverse our Oct 2025 copyright consent rule. Pass the Provenance Act, ratify the AIATSIS/LDaCA Custodian Protocol, gather consented corpus, and deploy Rungs 1 & 2 onshore.',
        steps: [
            {
                id: 'pass_act',
                label: 'Enact the High-Risk AI & Provenance Act',
                hint: 'Open the "Models" tab and pass the Provenance Act to codify Oct 2025 copyright consent (+8% consent integrity).',
                done: (s) => s.au.provenanceActPassed,
            },
            {
                id: 'ratify_custodian',
                label: 'Ratify the AIATSIS / LDaCA First Nations Custodian Protocol',
                hint: 'In the "Models" tab, ratify the Custodian Protocol so First Nations archives are governed strictly where communities say yes.',
                done: (s) => s.au.custodianProtocolRatified,
            },
            {
                id: 'train_rungs_1_2',
                label: 'Train Rung 1 (Ned Kelly) & Rung 2 (Edith Cowan) onshore',
                hint: 'Use a Consented Corpus Drive or Open Research Co-op if you need more corpus, then train Rung 1 and Rung 2.',
                done: (s) => s.au.modelsTrained.includes('rung1_ned_kelly') &&
                    s.au.modelsTrained.includes('rung2_edith_cowan') &&
                    s.au.consentIntegrity >= 85,
            },
        ],
        setup(state) {
            state.maxRounds = 4;
            state.au.sovereignGw = 0.6;
            state.au.cleanCapacityGw = 0.65;
            state.au.allocatedCleanGw = 0.6;
            state.au.cleanGridPct = 62;
            state.au.coalGridPct = 22;
            state.au.consentIntegrity = 76;
            state.au.corpus = 6;
            state.au.budgetB = 10.0;
            state.au.diplomacy = 6;
            state.au.usDependency = 52;
            state.au.supplyLinks = { equipment: 1, fabs: 1, packaging: 1, research: 0, subsea: 1 };
        },
        checkWin(s) {
            return (s.au.provenanceActPassed &&
                s.au.custodianProtocolRatified &&
                s.au.modelsTrained.includes('rung1_ned_kelly') &&
                s.au.modelsTrained.includes('rung2_edith_cowan') &&
                s.au.consentIntegrity >= 85);
        },
    },
    {
        id: 'train_coalition',
        index: 4,
        short: '4. Coalition of the Willing',
        title: 'Training 4 · Coalition of the Willing (1B Uni Startups)',
        criticalWhy: 'Australia can launch 100+ sovereign 1B language model startups without waiting for a $100B US monolith: recruit proven NRF co-investors, unlock 1:1 NRF matching, bring Australian-owned data centres on board for A$25k compute credit blocks (10% equity @ A$250k valuation), and partner with Australian universities + Nothing Up / Ends of Invention.',
        takeaway: 'A Coalition of the Willing turns A$25k of onshore Australian compute into a real 1B startup factory — and every email you send while playing helps recruit the real-world partners.',
        maxRounds: 4,
        next: 'campaign',
        openingDispatch: 'Welcome to Training 4 — Coalition of the Willing! Open "Coalition Room" (top bar) to recruit proven NRF co-investors, unlock 1:1 NRF matching, onboard Australian-owned data centres for A$25k compute credits, and sign Australian universities. While playing, you can also send real recruitment emails to every partner to help build the coalition in the real world.',
        steps: [
            {
                id: 'recruit_investors',
                label: 'Recruit ≥ 2 proven NRF Co-Investors (10% equity @ A$250k valuation)',
                hint: 'Open "Coalition Room" in the top bar → Co-Investors tab. Recruit ≥ 2 partners (e.g. Main Sequence, Blackbird, Hostplus) and optionally email them to build real-world momentum.',
                done: (s) => (s.au.coalition?.investorsRecruited.length ?? 0) >= 2,
            },
            {
                id: 'unlock_nrf_match',
                label: 'Unlock 1:1 NRF Matching for the University Startup Pool',
                hint: 'In Coalition Room → NRF Board tab, unlock 1:1 matching alongside your recruited co-investors (and optionally email NRFC).',
                done: (s) => Boolean(s.au.coalition?.nrfMatched),
            },
            {
                id: 'recruit_dcs',
                label: 'Onboard ≥ 2 Australian-Owned Data Centres (A$25k credit blocks)',
                hint: 'In Coalition Room → AU Data Centres tab, recruit ≥ 2 Australian-owned operators (NEXTDC, CDC, Firmus, NCI, Pawsey) to honour A$25k onshore compute credits.',
                done: (s) => (s.au.coalition?.datacentresRecruited.length ?? 0) >= 2,
            },
            {
                id: 'recruit_unis',
                label: 'Partner with ≥ 3 Australian Universities for Student 1B Startups',
                hint: 'In Coalition Room → AU Universities tab, recruit ≥ 3 universities (UTS, UNSW, UniMelb, ANU, UQ, Adelaide/AIML, etc.) and email their startup hubs.',
                done: (s) => (s.au.coalition?.universitiesRecruited.length ?? 0) >= 3,
            },
            {
                id: 'launch_cohort',
                label: 'Launch the Ends of Invention 1B Startup Cohort (charter, corpus, tools, safety)',
                hint: 'Once all 4 pillars are onboarded, click "Launch 1B Startup Cohort" inside Coalition Room!',
                done: (s) => Boolean(s.au.coalition?.cohortLaunched),
            },
        ],
        setup(state) {
            state.maxRounds = 4;
            state.au.sovereignGw = 0.45;
            state.au.cleanCapacityGw = 0.55;
            state.au.allocatedCleanGw = 0.45;
            state.au.cleanGridPct = 66;
            state.au.coalGridPct = 20;
            state.au.budgetB = 5.0;
            state.au.diplomacy = 8;
            state.au.usDependency = 58;
            state.au.consentIntegrity = 82;
            state.au.supplyLinks = { equipment: 1, fabs: 1, packaging: 1, research: 1, subsea: 1 };
            state.calendar = [
                { round: 1, date: 'Q1 2027', title: 'Coalition Kickoff · Co-Investors & NRF', place: 'Sydney / Canberra', grouping: 'Domestic', note: 'Recruit existing NRF co-investors to anchor the A$25k compute-for-equity pool.' },
                { round: 2, date: 'Q2 2027', title: 'Australian Data Centres Onboard', place: 'Melbourne / Perth / Hobart', grouping: 'Domestic', note: 'Lock in wholesale onshore compute credit blocks at Australian-owned data centres.' },
                { round: 3, date: 'Q3 2027', title: 'National University Roadshow', place: 'All AU States & Territories', grouping: 'Domestic', note: 'Partner with Australian university startup hubs for student 1B model founders.' },
                { round: 4, date: 'Q4 2027', title: 'Inaugural 1B Cohort Launch', place: 'Nothing Up · Ends of Invention', grouping: 'Domestic', note: 'Student teams train 1B models with custom charter, corpus, tool calling, harness & safety.' },
            ];
        },
        checkWin(s) {
            return ((s.au.coalition?.investorsRecruited.length ?? 0) >= 2 &&
                Boolean(s.au.coalition?.nrfMatched) &&
                (s.au.coalition?.datacentresRecruited.length ?? 0) >= 2 &&
                (s.au.coalition?.universitiesRecruited.length ?? 0) >= 3 &&
                Boolean(s.au.coalition?.cohortLaunched));
        },
    },
];
export function scenarioById(id) {
    if (id === 'campaign')
        return null;
    return TRAINING_SCENARIOS.find((s) => s.id === id) ?? null;
}
